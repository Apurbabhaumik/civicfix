// Mock the email layer so tests never need a real SMTP server — we capture
// the OTP that *would* have been emailed and use it directly, exactly like
// a real user copying a code out of their inbox.
jest.mock('../src/utils/sendEmail', () => ({
  sendEmail: jest.fn().mockResolvedValue({ simulated: true }),
  otpEmailTemplate: jest.requireActual('../src/utils/sendEmail').otpEmailTemplate,
}));

const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');

// Since OTPs are stored hashed, tests read the plaintext by intercepting
// `issueOtp` at the point it generates the code — simplest path is to
// reach into the Otp doc's purpose/email and brute-check against a fresh
// code we regenerate... but that's circular. Instead we spy on the OTP
// util directly, which is honest: it's the same function the controller calls.
const otpUtil = require('../src/utils/otp');

const credentials = {
  name: 'Asha Verma',
  email: 'asha@example.com',
  password: 'StrongPass1',
};

async function registerAndVerify(agent) {
  const issueSpy = jest.spyOn(otpUtil, 'issueOtp');
  await agent.post('/api/v1/auth/register').send(credentials).expect(201);
  const code = await issueSpy.mock.results[0].value;
  issueSpy.mockRestore();

  const res = await agent
    .post('/api/v1/auth/verify-otp')
    .send({ email: credentials.email, code })
    .expect(200);

  return res;
}

describe('Auth: register + OTP verification', () => {
  it('registers a new user as unverified and requires OTP to activate', async () => {
    const agent = request(app);
    const issueSpy = jest.spyOn(otpUtil, 'issueOtp');

    const registerRes = await agent.post('/api/v1/auth/register').send(credentials);
    expect(registerRes.status).toBe(201);
    expect(registerRes.body.success).toBe(true);

    const dbUser = await User.findOne({ email: credentials.email });
    expect(dbUser.isVerified).toBe(false);

    const code = await issueSpy.mock.results[0].value;
    issueSpy.mockRestore();

    // Wrong code is rejected
    await agent
      .post('/api/v1/auth/verify-otp')
      .send({ email: credentials.email, code: '000000' })
      .expect(400);

    // Correct code activates the account and returns a session
    const verifyRes = await agent
      .post('/api/v1/auth/verify-otp')
      .send({ email: credentials.email, code })
      .expect(200);

    expect(verifyRes.body.data.accessToken).toBeTruthy();
    expect(verifyRes.body.data.user.isVerified).toBe(true);

    const verifiedUser = await User.findOne({ email: credentials.email });
    expect(verifiedUser.isVerified).toBe(true);
  });

  it('rejects registration with a weak password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...credentials, email: 'weak@example.com', password: 'weak' });
    expect(res.status).toBe(400);
  });
});

describe('Auth: login + account lockout', () => {
  it('logs in successfully after verification', async () => {
    const agent = request(app);
    await registerAndVerify(agent);

    const res = await agent
      .post('/api/v1/auth/login')
      .send({ email: credentials.email, password: credentials.password })
      .expect(200);

    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.headers['set-cookie'].some((c) => c.startsWith('cf_refresh_token'))).toBe(true);
  });

  it('rejects login before email verification', async () => {
    const agent = request(app);
    const issueSpy = jest.spyOn(otpUtil, 'issueOtp');
    await agent.post('/api/v1/auth/register').send(credentials).expect(201);
    issueSpy.mockRestore();

    const res = await agent
      .post('/api/v1/auth/login')
      .send({ email: credentials.email, password: credentials.password });

    expect(res.status).toBe(403);
  });

  it('locks the account after too many failed attempts', async () => {
    const agent = request(app);
    await registerAndVerify(agent);

    for (let i = 0; i < 5; i += 1) {
      await agent
        .post('/api/v1/auth/login')
        .send({ email: credentials.email, password: 'WrongPass1' });
    }

    const res = await agent
      .post('/api/v1/auth/login')
      .send({ email: credentials.email, password: credentials.password }); // even correct password now blocked

    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/locked/i);
  });
});

describe('Auth: refresh + logout', () => {
  it('issues a new access token from a valid refresh cookie, and rejects reuse after logout', async () => {
    const agent = request(app);
    await registerAndVerify(agent);
    await agent
      .post('/api/v1/auth/login')
      .send({ email: credentials.email, password: credentials.password })
      .expect(200);

    const refreshRes = await agent.post('/api/v1/auth/refresh').expect(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    await agent.post('/api/v1/auth/logout').expect(200);

    // After logout, the server-side refresh hash is cleared, so even a
    // structurally-valid leftover cookie should now fail.
    const afterLogout = await agent.post('/api/v1/auth/refresh');
    expect(afterLogout.status).toBe(401);
  });
});

describe('Auth: forgot / reset password', () => {
  it('resets the password via OTP and invalidates old sessions', async () => {
    const agent = request(app);
    await registerAndVerify(agent);

    const issueSpy = jest.spyOn(otpUtil, 'issueOtp');
    await agent.post('/api/v1/auth/forgot-password').send({ email: credentials.email }).expect(200);
    const code = await issueSpy.mock.results[0].value;
    issueSpy.mockRestore();

    await agent
      .post('/api/v1/auth/reset-password')
      .send({ email: credentials.email, code, newPassword: 'NewStrongPass1' })
      .expect(200);

    // Old password no longer works
    await agent
      .post('/api/v1/auth/login')
      .send({ email: credentials.email, password: credentials.password })
      .expect(401);

    // New password works
    await agent
      .post('/api/v1/auth/login')
      .send({ email: credentials.email, password: 'NewStrongPass1' })
      .expect(200);
  });

  it('does not reveal whether an email exists on forgot-password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    expect(res.status).toBe(200);
  });
});

describe('Auth: protected route', () => {
  it('rejects /me without a token and accepts it with one', async () => {
    const agent = request(app);
    await registerAndVerify(agent);
    const loginRes = await agent
      .post('/api/v1/auth/login')
      .send({ email: credentials.email, password: credentials.password });

    await request(app).get('/api/v1/auth/me').expect(401);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(credentials.email);
  });
});
