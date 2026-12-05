import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import FormField, { inputClasses } from '../components/FormField';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { dashboardPathForRole } from '../routes/ProtectedRoute';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const user = await login(form.email, form.password);
      const redirectTo = location.state?.from?.pathname || dashboardPathForRole(user.role);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const message = err.response?.data?.message || 'Something went wrong. Please try again.';
      setError(message);
      // A 403 on an unverified account means the user needs to finish OTP verification.
      if (err.response?.status === 403 && /verify/i.test(message)) {
        navigate('/verify-otp', { state: { email: form.email } });
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Log in to your account"
      subtitle="Citizens, department staff, and admins all log in here."
      footer={
        <>
          Don't have an account?{' '}
          <Link to="/register" className="font-medium text-teal hover:underline">Report an issue instead</Link>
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
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </FormField>

        <FormField label="Password">
          <input
            type="password"
            required
            autoComplete="current-password"
            className={inputClasses}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </FormField>

        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm font-medium text-teal hover:underline">
            Forgot password?
          </Link>
        </div>

        {error && (
          <p role="alert" className="rounded-sm bg-brick-soft px-3.5 py-2.5 text-sm text-brick">
            {error}
          </p>
        )}

        <Button type="submit" isLoading={isLoading} className="w-full">
          Log in
        </Button>
      </form>
    </AuthLayout>
  );
}
