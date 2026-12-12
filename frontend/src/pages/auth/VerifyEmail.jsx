import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authService } from '../../services/authService';
import AuthShell, { AuthAlert } from '../../components/auth/AuthShell';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';

/**
 * /verify-email?token=...  -> confirms the address (link from the email)
 * /verify-email?email=...  -> lets the user request a new link
 */
export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState(token ? 'verifying' : 'idle'); // verifying | verified | failed | idle
  const [error, setError] = useState('');
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const attempted = useRef(false);

  useEffect(() => {
    // Tokens are single-use; StrictMode would otherwise send the request twice.
    if (!token || attempted.current) return;
    attempted.current = true;
    authService
      .verifyEmail(token)
      .then(() => setStatus('verified'))
      .catch((err) => {
        setError(err.message || 'This link is invalid or has expired.');
        setStatus('failed');
      });
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setResending(true);
    setError('');
    try {
      await authService.resendVerification(email);
      setResent(true);
    } catch (err) {
      setError(err.message || 'We could not send a new link. Please try again.');
    } finally {
      setResending(false);
    }
  };

  if (status === 'verifying') {
    return <AuthShell title="Confirming your email…" subtitle="This only takes a moment." />;
  }

  if (status === 'verified') {
    return (
      <AuthShell title="Email confirmed" subtitle="Thanks! Your account is ready to use.">
        <Button to="/login" size="lg" className="w-full">
          Sign in
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={status === 'failed' ? 'That link did not work' : 'Confirm your email'}
      subtitle={
        status === 'failed'
          ? 'Verification links expire after 48 hours and can only be used once. Enter your email to get a new one.'
          : 'Enter your email and we will send you a new confirmation link.'
      }
      footer={
        <Link to="/login" className="font-medium text-burgundy hover:underline">
          Back to sign in
        </Link>
      }
    >
      <AuthAlert>{error}</AuthAlert>
      {resent ? (
        <AuthAlert tone="success">If that account still needs confirming, a new link is on its way.</AuthAlert>
      ) : (
        <form onSubmit={handleResend} className="space-y-4" noValidate>
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            disabled={resending}
            className="py-2.5"
          />
          <Button type="submit" size="lg" className="w-full" loading={resending}>
            Send new link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
