import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import OtpInput from '../components/OtpInput';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { dashboardPathForRole } from '../routes/ProtectedRoute';

const RESEND_COOLDOWN_SECONDS = 30;

export default function VerifyOtp() {
  const { verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email;

  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!email) {
      navigate('/register', { replace: true });
      return;
    }
    timerRef.current = setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [email, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const user = await verifyOtp(email, code);
      navigate(dashboardPathForRole(user.role), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResend() {
    setError('');
    try {
      await resendOtp(email, 'signup_verification');
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not resend code. Please try again shortly.');
    }
  }

  if (!email) return null;

  return (
    <AuthLayout
      eyebrow="One more step"
      title="Verify your email"
      subtitle={`Enter the 6-digit code we sent to ${email}.`}
      footer={
        <>
          Wrong email?{' '}
          <Link to="/register" className="font-medium text-teal hover:underline">Start over</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        <OtpInput value={code} onChange={setCode} />

        {error && (
          <p role="alert" className="rounded-sm bg-brick-soft px-3.5 py-2.5 text-sm text-brick">
            {error}
          </p>
        )}

        <Button type="submit" isLoading={isLoading} disabled={code.length !== 6} className="w-full">
          Verify &amp; continue
        </Button>

        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0}
          className="w-full text-center text-sm font-medium text-teal hover:underline disabled:cursor-not-allowed disabled:text-slate disabled:no-underline"
        >
          {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
        </button>
      </form>
    </AuthLayout>
  );
}
