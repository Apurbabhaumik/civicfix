import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import FormField, { inputClasses } from '../components/FormField';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';

export default function ForgotPassword() {
  const { forgotPassword } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setIsLoading(true);
    try {
      await forgotPassword(email);
      setSent(true);
    } finally {
      setIsLoading(false);
    }
  }

  if (sent) {
    return (
      <AuthLayout eyebrow="Check your email" title="Reset code sent">
        <p className="text-sm text-ink-soft">
          If an account exists for <strong>{email}</strong>, a password reset
          code has been sent. It expires in 10 minutes.
        </p>
        <Button className="mt-6 w-full" onClick={() => navigate('/reset-password', { state: { email } })}>
          I have the code
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Trouble logging in"
      title="Reset your password"
      subtitle="Enter your email and we'll send you a one-time reset code."
      footer={
        <>
          Remembered it?{' '}
          <Link to="/login" className="font-medium text-teal hover:underline">Back to login</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormField label="Email address">
          <input
            type="email"
            required
            autoComplete="email"
            className={inputClasses}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>
        <Button type="submit" isLoading={isLoading} className="w-full">
          Send reset code
        </Button>
      </form>
    </AuthLayout>
  );
}
