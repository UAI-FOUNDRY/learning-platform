import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authService } from '../../services/authService';
import AuthShell, { AuthAlert } from '../../components/auth/AuthShell';
import PasswordInput from '../../components/auth/PasswordInput';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';

const MIN_PASSWORD = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ROLES = [
  { value: 'learner', label: 'Learner', description: 'Take courses and earn certificates' },
  { value: 'instructor', label: 'Instructor', description: 'Create and publish courses' },
];

function registerErrorMessage(err) {
  if (err.isNetworkError) return 'We could not reach the server. Check your connection and try again.';
  if (err.status === 409 || /already/i.test(err.message || '')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  return err.message || 'We could not create your account. Please try again.';
}

export default function Register({ defaultRole }) {
  const [searchParams] = useSearchParams();
  const requested = defaultRole || searchParams.get('role');
  const [role, setRole] = useState(requested === 'instructor' || requested === 'professor' ? 'instructor' : 'learner');

  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' });
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [errors, setErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdEmail, setCreatedEmail] = useState('');

  const update = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.fullName.trim()) next.fullName = 'Enter your name.';
    if (!EMAIL_PATTERN.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (form.password.length < MIN_PASSWORD) next.password = `Use at least ${MIN_PASSWORD} characters.`;
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');
    if (!validate()) return;
    if (!agreeTerms) {
      setErrorMessage('Please accept the terms to continue.');
      return;
    }

    setIsSubmitting(true);
    try {
      const email = form.email.trim().toLowerCase();
      await authService.register({
        full_name: form.fullName.trim(),
        email,
        password: form.password,
        role: role === 'instructor' ? 'instructor' : 'learner',
      });
      setCreatedEmail(email);
    } catch (err) {
      setErrorMessage(registerErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (createdEmail) {
    return (
      <AuthShell
        title="Check your inbox"
        subtitle={`We sent a confirmation link to ${createdEmail}. Open it to verify your email, then sign in.`}
      >
        <div className="space-y-3">
          <Button to="/login" size="lg" className="w-full">
            Go to sign in
          </Button>
          <p className="text-center text-xs text-brown-muted">
            Didn&apos;t get it? Check your spam folder, or{' '}
            <Link
              to={`/verify-email?email=${encodeURIComponent(createdEmail)}`}
              className="font-medium text-burgundy hover:underline"
            >
              send a new link
            </Link>
            .
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-burgundy hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <AuthAlert>{errorMessage}</AuthAlert>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-brown-soft">I want to</legend>
          <div className="grid grid-cols-2 gap-2">
            {ROLES.map((option) => (
              <label
                key={option.value}
                className={`cursor-pointer rounded-lg border px-3 py-2.5 transition-colors ${
                  role === option.value
                    ? 'border-burgundy bg-burgundy/5'
                    : 'border-mocha-border bg-white hover:border-cosmic-dark'
                }`}
              >
                <input
                  type="radio"
                  name="role"
                  value={option.value}
                  checked={role === option.value}
                  onChange={() => setRole(option.value)}
                  className="sr-only"
                />
                <span className="block text-sm font-medium text-brown-soft">{option.label}</span>
                <span className="block text-xs text-brown-muted">{option.description}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Input
          label="Full name"
          value={form.fullName}
          onChange={update('fullName')}
          autoComplete="name"
          error={errors.fullName}
          disabled={isSubmitting}
          className="py-2.5"
        />
        <Input
          label="Email"
          type="email"
          value={form.email}
          onChange={update('email')}
          placeholder="you@example.com"
          autoComplete="email"
          error={errors.email}
          disabled={isSubmitting}
          className="py-2.5"
        />
        <PasswordInput
          value={form.password}
          onChange={update('password')}
          autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD} characters.`}
          error={errors.password}
          disabled={isSubmitting}
        />
        <PasswordInput
          label="Confirm password"
          value={form.confirm}
          onChange={update('confirm')}
          autoComplete="new-password"
          error={errors.confirm}
          disabled={isSubmitting}
        />

        <label className="flex items-start gap-2 text-sm text-brown-muted select-none">
          <input
            type="checkbox"
            checked={agreeTerms}
            onChange={(e) => setAgreeTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-mocha-border text-burgundy focus:ring-burgundy/30"
          />
          <span>I agree to the Terms of Service and Privacy Policy.</span>
        </label>

        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  );
}
