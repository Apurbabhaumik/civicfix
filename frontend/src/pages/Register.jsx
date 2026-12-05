import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import FormField, { inputClasses } from '../components/FormField';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';

const passwordRules = [
  { test: (p) => p.length >= 8, label: 'At least 8 characters' },
  { test: (p) => /[A-Z]/.test(p), label: 'One uppercase letter' },
  { test: (p) => /\d/.test(p), label: 'One number' },
];

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const { email } = await register(form.name, form.email, form.password);
      navigate('/verify-otp', { state: { email } });
    } catch (err) {
      const messages = err.response?.data?.errors?.length
        ? err.response.data.errors.join(' ')
        : err.response?.data?.message;
      setError(messages || 'Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Get started"
      title="Create your account"
      subtitle="We'll send a one-time code to your email to verify it's really you."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-teal hover:underline">Log in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormField label="Full name">
          <input
            required
            autoComplete="name"
            className={inputClasses}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        </FormField>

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
            autoComplete="new-password"
            className={inputClasses}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </FormField>

        <ul className="space-y-1 text-xs">
          {passwordRules.map((rule) => {
            const passed = rule.test(form.password);
            return (
              <li key={rule.label} className={passed ? 'text-teal' : 'text-slate'}>
                {passed ? '✓' : '·'} {rule.label}
              </li>
            );
          })}
        </ul>

        {error && (
          <p role="alert" className="rounded-sm bg-brick-soft px-3.5 py-2.5 text-sm text-brick">
            {error}
          </p>
        )}

        <Button type="submit" isLoading={isLoading} className="w-full">
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
