const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });

  return transporter;
}

async function sendEmail({ to, subject, html, text }) {
  // In test/dev without SMTP configured, don't crash the request flow —
  // log instead, so you can still exercise the OTP flow locally without
  // a real mail provider. Swap this to always-throw once SMTP is set up
  // for your actual demo/viva.
  if (!env.smtp.user && env.nodeEnv !== 'production') {
    // eslint-disable-next-line no-console
    console.log(`\n[email:dev-mode] To: ${to}\nSubject: ${subject}\n${text || html}\n`);
    return { simulated: true };
  }

  const mailer = getTransporter();
  return mailer.sendMail({
    from: env.smtp.from,
    to,
    subject,
    html,
    text,
  });
}

function otpEmailTemplate(code, purpose) {
  const heading =
    purpose === 'signup_verification'
      ? 'Verify your CivicFix AI account'
      : 'Reset your CivicFix AI password';

  const text = `${heading}\n\nYour one-time code is: ${code}\nThis code expires in ${env.otp.expiresMin} minutes.\nIf you didn't request this, you can safely ignore this email.`;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
      <h2 style="color:#142433;">${heading}</h2>
      <p style="font-size:14px;color:#444;">Use the code below to continue. It expires in ${env.otp.expiresMin} minutes.</p>
      <div style="font-size:32px;font-weight:bold;letter-spacing:8px;background:#F7F5F0;padding:16px 24px;border-radius:8px;text-align:center;color:#142433;">
        ${code}
      </div>
      <p style="font-size:12px;color:#888;margin-top:24px;">If you didn't request this, you can safely ignore this email.</p>
    </div>
  `;

  return { text, html };
}

module.exports = { sendEmail, otpEmailTemplate };
