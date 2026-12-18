import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { authService } from '../../services/authService';
import AuthShell, { AuthAlert } from '../../components/auth/AuthShell';
import PasswordInput from '../../components/auth/PasswordInput';
import Button from '../../components/common/Button';

const MIN_PASSWORD = 8;

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < MIN_PASSWORD) {
      setError(`Use at least ${MIN_PASSWORD} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await authService.resetPassword(token, password);
      setSuccess(true);
    } catch (err) {
      setError(err.message || 'This link is invalid or has expired. Request a new one.');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <AuthShell title="Link not valid" subtitle="This reset link is missing its token. Request a new one to continue.">
        <Button to="/forgot-password" size="lg" className="w-full">
          Request a new link
        </Button>
      </AuthShell>
    );
  }

  if (success) {
    return (
      <AuthShell
        title="Password updated"
        subtitle="You can now sign in with your new password. Other devices have been signed out."
      >
        <Button to="/login" size="lg" className="w-full">
          Sign in
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Pick something you haven't used here before."
      footer={
        <Link to="/forgot-password" className="font-medium text-burgundy hover:underline">
          Request a new link
        </Link>
      }
    >
      <AuthAlert>{error}</AuthAlert>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <PasswordInput
          label="New password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          hint={`At least ${MIN_PASSWORD} characters.`}
          disabled={loading}
          autoFocus
        />
        <PasswordInput
          label="Confirm new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
          disabled={loading}
        />
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          {loading ? 'Saving…' : 'Update password'}
        </Button>
      </form>
    </AuthShell>
  );
}
