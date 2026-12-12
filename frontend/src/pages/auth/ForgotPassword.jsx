import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { authService } from '../../services/authService';
import AuthShell, { AuthAlert } from '../../components/auth/AuthShell';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      await authService.forgotPassword(cleanEmail);
      setSentTo(cleanEmail);
    } catch (err) {
      setError(err.message || 'We could not send the email. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const footer = (
    <>
      Remembered it?{' '}
      <Link to="/login" className="font-medium text-burgundy hover:underline">
        Back to sign in
      </Link>
    </>
  );

  if (sentTo) {
    return (
      <AuthShell
        title="Check your email"
        subtitle={`If an account exists for ${sentTo}, you'll get a link to reset your password. The link expires in one hour.`}
        footer={footer}
      >
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => {
            setSentTo('');
            setEmail('');
          }}
        >
          Use a different email
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter the email you signed up with and we'll send you a reset link."
      footer={footer}
    >
      <AuthAlert>{error}</AuthAlert>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          disabled={loading}
          autoFocus
          className="py-2.5"
        />
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {loading ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>
    </AuthShell>
  );
}
