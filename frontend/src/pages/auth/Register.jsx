import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authService } from '../../services/authService';
import { instructorRequestService } from '../../services/instructorRequestService';
import AuthShell, { AuthAlert } from '../../components/auth/AuthShell';
import PasswordInput from '../../components/auth/PasswordInput';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import Icon from '../../components/common/Icon';

const MIN_PASSWORD = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_EXPERIENCE = 20;
const MAX_EXPERIENCE = 3000;

export const INSTRUCTOR_APPROVAL_NOTICE =
  'Instructor access requires approval from a Super Admin. You will receive an email once your request has been reviewed.';

function isValidUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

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

function instructorRequestErrorMessage(err) {
  if (err.isNetworkError) return 'We could not reach the server. Check your connection and try again.';
  if (err.status === 409) return err.message || 'This email already has an account or a request awaiting review.';
  if (err.status === 429) return err.message || 'Too many requests from your network. Please try again in an hour.';
  return err.message || 'We could not submit your request. Please try again.';
}

export default function Register({ defaultRole }) {
  const [searchParams] = useSearchParams();
  const requested = defaultRole || searchParams.get('role');
  const [role, setRole] = useState(requested === 'instructor' || requested === 'professor' ? 'instructor' : 'learner');

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirm: '',
    qualification: '',
    experience: '',
    portfolioUrl: '',
  });
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [errors, setErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdEmail, setCreatedEmail] = useState('');
  const [requestedEmail, setRequestedEmail] = useState('');
  const [requestMessage, setRequestMessage] = useState('');
  const isInstructor = role === 'instructor';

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
    if (isInstructor) {
      if (form.fullName.trim().length === 1) next.fullName = 'Enter your full name.';
      if (form.qualification.trim().length < 2)
        next.qualification = 'Enter your qualification or professional headline.';
      const exp = form.experience.trim().length;
      if (exp < MIN_EXPERIENCE) next.experience = `Tell us a little more (at least ${MIN_EXPERIENCE} characters).`;
      else if (exp > MAX_EXPERIENCE) next.experience = `Keep it under ${MAX_EXPERIENCE} characters.`;
      if (form.portfolioUrl.trim() && !isValidUrl(form.portfolioUrl.trim())) {
        next.portfolioUrl = 'Enter a full link starting with https://';
      }
    }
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
    if (isInstructor) {
      // Creates an access REQUEST only: no account and no tokens until a Super Admin approves.
      try {
        const email = form.email.trim().toLowerCase();
        const result = await instructorRequestService.submit({
          full_name: form.fullName.trim(),
          email,
          password: form.password,
          confirm_password: form.confirm,
          qualification: form.qualification.trim(),
          teaching_experience: form.experience.trim(),
          portfolio_url: form.portfolioUrl.trim() || null,
        });
        setRequestMessage(result?.message || '');
        setRequestedEmail(email);
      } catch (err) {
        setErrorMessage(instructorRequestErrorMessage(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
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

  if (requestedEmail) {
    return (
      <AuthShell title="Request submitted" subtitle={`Thanks for applying to teach. We'll write to ${requestedEmail}.`}>
        <div className="space-y-4">
          <AuthAlert tone="success">
            {requestMessage ||
              'Request received. A Super Admin will review it, and you will be emailed at this address once a decision is made.'}
          </AuthAlert>
          <div className="rounded-lg border border-mocha-border bg-mocha-surface px-4 py-3 text-sm text-brown-soft">
            <p className="font-medium">What happens next</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-brown-muted">
              <li>A Super Admin reviews your qualifications and experience.</li>
              <li>You get an email when a decision has been made.</li>
              <li>If approved, sign in with the email and password you just used.</li>
            </ul>
          </div>
          <Button to="/login" size="lg" className="w-full">
            Go to sign in
          </Button>
          <Button to="/" variant="ghost" className="w-full">
            Back to home
          </Button>
        </div>
      </AuthShell>
    );
  }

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
      title={isInstructor ? 'Request instructor access' : 'Create your account'}
      subtitle={isInstructor ? 'Tell us about your teaching background.' : 'It takes less than a minute.'}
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

        {isInstructor && (
          <>
            <Input
              label="Qualification / professional headline"
              value={form.qualification}
              onChange={update('qualification')}
              placeholder="e.g. MSc Computer Science · Senior Data Engineer"
              maxLength={200}
              error={errors.qualification}
              disabled={isSubmitting}
              className="py-2.5"
            />
            <div className="flex w-full flex-col gap-1.5">
              <label htmlFor="teaching-experience" className="text-sm font-medium text-brown-soft">
                Teaching experience
              </label>
              <textarea
                id="teaching-experience"
                rows={4}
                value={form.experience}
                onChange={update('experience')}
                placeholder="Where and what have you taught? Courses, workshops, mentoring, audience size…"
                maxLength={MAX_EXPERIENCE}
                aria-invalid={Boolean(errors.experience)}
                disabled={isSubmitting}
                className={`w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-brown-soft placeholder:text-cosmic-dark transition-colors focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20 disabled:opacity-60 ${
                  errors.experience ? 'border-red-400' : 'border-mocha-border'
                }`}
              />
              {errors.experience ? (
                <span className="text-xs text-red-700">{errors.experience}</span>
              ) : (
                <span className="text-xs text-brown-muted">
                  At least {MIN_EXPERIENCE} characters · {form.experience.trim().length}/{MAX_EXPERIENCE}
                </span>
              )}
            </div>
            <Input
              label="Portfolio / LinkedIn URL (optional)"
              type="url"
              value={form.portfolioUrl}
              onChange={update('portfolioUrl')}
              placeholder="https://www.linkedin.com/in/your-name"
              autoComplete="url"
              error={errors.portfolioUrl}
              disabled={isSubmitting}
              className="py-2.5"
            />
            <div
              role="note"
              className="flex gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900"
            >
              <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{INSTRUCTOR_APPROVAL_NOTICE}</p>
            </div>
          </>
        )}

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
          {isInstructor
            ? isSubmitting
              ? 'Submitting request…'
              : 'Request Instructor Access'
            : isSubmitting
              ? 'Creating account…'
              : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  );
}
