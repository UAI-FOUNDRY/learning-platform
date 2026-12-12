import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { authService } from '../../services/authService';
import { clearTokens, storeTokens } from '../../services/api';
import { getDashboardRoute, normalizeRole } from '../../context/AuthContext';
import AuthShell, { AuthAlert } from '../../components/auth/AuthShell';
import PasswordInput from '../../components/auth/PasswordInput';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';

const ROLE_PREFIX = { learner: '/learner', instructor: '/instructor', super_admin: '/admin' };

/** Send the user back to the page they asked for, if their role is allowed there. */
function pickDestination(role, from) {
  const dashboard = getDashboardRoute(role);
  const path = from?.pathname;
  if (!path) return dashboard;
  const isRoleArea = Object.values(ROLE_PREFIX).some((prefix) => path.startsWith(prefix));
  if (!isRoleArea || path.startsWith(ROLE_PREFIX[role])) {
    return `${path}${from.search || ''}`;
  }
  return dashboard;
}

function loginErrorMessage(err) {
  if (err.isNetworkError) return 'We could not reach the server. Check your connection and try again.';
  if (err.status === 401) return 'That email and password do not match.';
  if (err.status === 429) return err.message || 'Too many attempts. Please wait a few minutes and try again.';
  return err.message || 'Something went wrong. Please try again.';
}

export default function Login({ defaultRole }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isLoading, loginSession } = useAuth();

  const [email, setEmail] = useState(() => localStorage.getItem('remember_email') || '');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem('remember_email')));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Already signed in: go straight to the right place.
  useEffect(() => {
    if (!isLoading && user) {
      const target = pickDestination(normalizeRole(user.role), location.state?.from);
      if (target) navigate(target, { replace: true });
    }
  }, [isLoading, user, navigate, location.state]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMessage('Enter your email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const tokenData = await authService.login({ email: cleanEmail, password });
      storeTokens(tokenData);

      const currentUser = await authService.getCurrentUser();
      const role = normalizeRole(currentUser?.role);
      if (!getDashboardRoute(role)) {
        clearTokens();
        setErrorMessage('Your account does not have access to any area of the platform. Contact an administrator.');
        return;
      }

      if (rememberMe) localStorage.setItem('remember_email', cleanEmail);
      else localStorage.removeItem('remember_email');

      loginSession(currentUser, tokenData);
      navigate(pickDestination(role, location.state?.from), { replace: true });
    } catch (err) {
      clearTokens();
      setErrorMessage(loginErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const isInstructor = defaultRole === 'instructor';

  return (
    <AuthShell
      title={isInstructor ? 'Instructor sign in' : 'Welcome back'}
      subtitle={isInstructor ? 'Sign in to manage your courses.' : 'Sign in to pick up where you left off.'}
      footer={
        <>
          New to LearnSpace?{' '}
          <Link
            to={isInstructor ? '/register?role=instructor' : '/register'}
            className="font-medium text-burgundy hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <AuthAlert>{errorMessage}</AuthAlert>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          disabled={isSubmitting}
          autoFocus={!email}
          className="py-2.5"
        />

        <PasswordInput
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          disabled={isSubmitting}
          autoFocus={Boolean(email)}
          labelAction={
            <Link to="/forgot-password" className="text-xs font-medium text-burgundy hover:underline">
              Forgot password?
            </Link>
          }
        />

        <label className="flex items-center gap-2 text-sm text-brown-muted select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-mocha-border text-burgundy focus:ring-burgundy/30"
          />
          Remember my email
        </label>

        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  );
}
