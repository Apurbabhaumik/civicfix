import { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import FormField, { inputClasses } from '../components/FormField';
import OtpInput from '../components/OtpInput';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';

export default function ResetPassword() {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(location.state?.email || '');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      await resetPassword(email, code, newPassword);
      setSuccess(true);
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not reset password. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  if (success) {
    return (
      <AuthLayout eyebrow="Done" title="Password updated">
        <p className="text-sm text-ink-soft">Taking you to the login page…</p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Almost there"
      title="Set a new password"
      subtitle="Enter the code from your email and choose a new password."
      footer={
        <>
          <Link to="/forgot-password" className="font-medium text-teal hover:underline">Request a new code</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormField label="Email address">
          <input
            type="email"
            required
            className={inputClasses}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField label="6-digit code">
          <OtpInput value={code} onChange={setCode} />
        </FormField>

        <FormField label="New password">
          <input
            type="password"
            required
            autoComplete="new-password"
            className={inputClasses}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </FormField>

        {error && (
          <p role="alert" className="rounded-sm bg-brick-soft px-3.5 py-2.5 text-sm text-brick">
            {error}
          </p>
        )}

        <Button type="submit" isLoading={isLoading} disabled={code.length !== 6} className="w-full">
          Reset password
        </Button>
      </form>
    </AuthLayout>
  );
}
