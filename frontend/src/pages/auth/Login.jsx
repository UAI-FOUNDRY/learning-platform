import React, { useState, useEffect, useId } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { authService } from '../../services/authService';
import { instructorLoginBlock } from '../../services/instructorRequestService';
import { clearTokens, storeTokens } from '../../services/api';
import { getDashboardRoute, normalizeRole } from '../../context/AuthContext';
import { AuthAlert } from '../../components/auth/AuthShell';
import Button from '../../components/common/Button';
import Icon from '../../components/common/Icon';

const ROLE_PREFIX = { learner: '/learner', instructor: '/instructor', super_admin: '/admin' };

const FOCUS_RING = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40';

const FEATURES = [
  {
    title: 'Automatic Redirection:',
    text: 'Direct access to your verified Learner, Professor, or Super Admin dashboard.',
  },
  {
    title: 'Academic Excellence:',
    text: 'Interactive video modules, coding sandbox, quizzes, and real-time grading.',
  },
  {
    title: 'Enterprise Security:',
    text: 'FastAPI token authentication and backend-enforced role governance.',
  },
];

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

/** Explains why an instructor applicant (pending or rejected request) cannot sign in yet. */
function ApplicantNotice({ block }) {
  if (!block) return null;
  if (block.code === 'instructor_request_pending') {
    return (
      <AuthAlert tone="info">
        <p className="font-semibold">Your instructor request is awaiting review</p>
        <p className="mt-1">
          {block.message ||
            'Your instructor access request is currently awaiting Super Admin approval. You will receive an email once a decision has been made.'}
        </p>
      </AuthAlert>
    );
  }
  return (
    <AuthAlert>
      <p className="font-semibold">Your instructor request was not approved</p>
      {block.rejection_reason && (
        <p className="mt-2 whitespace-pre-line rounded border border-red-200 bg-white/60 px-3 py-2">
          <span className="font-medium">Reason: </span>
          {block.rejection_reason}
        </p>
      )}
      <p className="mt-2">
        {block.can_reapply ? (
          <>
            You can address the points above and{' '}
            <Link to="/register?role=instructor" className="font-semibold underline">
              submit a new request
            </Link>
            .
          </>
        ) : (
          'If you have questions about this decision, please contact the platform administrator.'
        )}
      </p>
    </AuthAlert>
  );
}

function Logo() {
  return (
    <Link to="/" className={`flex w-fit items-center gap-2.5 rounded-xl ${FOCUS_RING}`} aria-label="LearnSpace home">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-amber-300"
        aria-hidden="true"
      >
        <Icon name="graduationCap" className="h-5 w-5" strokeWidth={1.8} />
      </span>
      <span className="font-serif text-2xl font-bold tracking-tight text-white" aria-hidden="true">
        LearnSpace
      </span>
    </Link>
  );
}

/** Maroon welcome panel. Desktop only; phones get the form alone. */
function BrandPanel() {
  return (
    <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-burgundy via-burgundy-dark to-brown-soft px-9 py-8 text-white lg:flex lg:w-[44%]">
      {/* Decorative circles */}
      <span
        className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/[0.06]"
        aria-hidden="true"
      />
      <span
        className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-white/[0.05]"
        aria-hidden="true"
      />

      <div className="relative">
        <Logo />
        <p className="mt-5 flex w-fit rounded-full border border-amber-300/40 bg-burgundy-light/60 px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-amber-300">
          Institutional Gate
        </p>
        <p className="mt-4 font-serif text-[2rem] font-bold leading-[1.15] tracking-tight">Sign In to Your Workspace</p>
        <p className="mt-3 text-[0.95rem] leading-relaxed text-white/80">
          One unified portal for Learners, Professors, and Administrators. Sign in with your credentials to access your
          personalized learning environment.
        </p>
        <ul className="mt-6 space-y-3">
          {FEATURES.map((f) => (
            <li key={f.title} className="flex gap-2.5 text-sm leading-snug text-white/85">
              <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" strokeWidth={2.2} />
              <span>
                <strong className="font-semibold text-white">{f.title}</strong> {f.text}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative mt-7 flex items-center justify-between gap-4 border-t border-white/15 pt-4 text-xs text-white/65">
        <span>LearnSpace Platform v2.0</span>
        <span>FastAPI • React • RBAC</span>
      </div>
    </aside>
  );
}

function FieldLabel({ htmlFor, children, action }) {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-3">
      <label htmlFor={htmlFor} className="text-xs font-semibold uppercase tracking-[0.06em] text-brown-soft">
        {children}{' '}
        <span className="text-brown-soft" aria-hidden="true">
          *
        </span>
      </label>
      {action}
    </div>
  );
}

const INPUT_CLASS =
  'h-12 w-full rounded-lg border border-mocha-border bg-brown-cream pl-11 text-[0.95rem] text-brown-soft placeholder:text-cosmic-dark transition-colors focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20 disabled:opacity-60';

export default function Login({ defaultRole }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isLoading, loginSession } = useAuth();
  const emailId = useId();
  const passwordId = useId();

  const [email, setEmail] = useState(() => localStorage.getItem('remember_email') || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem('remember_email')));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [applicantBlock, setApplicantBlock] = useState(null);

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
    setApplicantBlock(null);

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
      const block = instructorLoginBlock(err);
      if (block) setApplicantBlock(block);
      else setErrorMessage(loginErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const isInstructor = defaultRole === 'instructor';

  return (
    <div className="flex min-h-[calc(100vh-65px)] items-center justify-center px-4 py-8 supports-[height:100dvh]:min-h-[calc(100dvh-65px)] sm:px-6">
      <div className="flex w-full max-w-[960px] overflow-hidden rounded-3xl border border-mocha-border bg-mocha-card shadow-warm-lg">
        <BrandPanel />

        <section className="flex flex-1 flex-col justify-center px-6 py-8 sm:px-10" aria-labelledby="login-heading">
          <div className="mx-auto w-full max-w-md">
            <h1
              id="login-heading"
              className="font-serif text-[2rem] font-bold leading-tight tracking-tight text-brown-soft"
            >
              {isInstructor ? 'Instructor Sign In' : 'Welcome Back'}
            </h1>
            <p className="mt-2 text-[0.95rem] leading-relaxed text-brown-muted">
              {isInstructor
                ? 'Sign in with your email and password to manage your courses.'
                : 'Sign in with your email and password to access your authorized dashboard.'}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <AuthAlert>{errorMessage}</AuthAlert>
              <ApplicantNotice block={applicantBlock} />

              <div>
                <FieldLabel htmlFor={emailId}>Email Address</FieldLabel>
                <div className="relative">
                  <Icon
                    name="mail"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-cosmic-dark"
                  />
                  <input
                    id={emailId}
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    autoComplete="email"
                    disabled={isSubmitting}
                    autoFocus={!email}
                    aria-required="true"
                    className={`${INPUT_CLASS} pr-4`}
                  />
                </div>
              </div>

              <div>
                <FieldLabel
                  htmlFor={passwordId}
                  action={
                    <Link
                      to="/forgot-password"
                      className={`rounded-sm text-sm font-medium text-brown-muted hover:text-burgundy hover:underline ${FOCUS_RING}`}
                    >
                      Forgot Password?
                    </Link>
                  }
                >
                  Password
                </FieldLabel>
                <div className="relative">
                  <Icon
                    name="lock"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-cosmic-dark"
                  />
                  <input
                    id={passwordId}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    disabled={isSubmitting}
                    autoFocus={Boolean(email)}
                    aria-required="true"
                    className={`${INPUT_CLASS} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className={`absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-cosmic-dark hover:text-burgundy ${FOCUS_RING}`}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    <Icon name={showPassword ? 'eyeOff' : 'eye'} className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <label className="flex w-fit cursor-pointer select-none items-center gap-2.5 text-sm text-brown-soft">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-mocha-border text-burgundy focus:ring-burgundy/30"
                />
                Remember my email
              </label>

              <Button
                type="submit"
                size="lg"
                loading={isSubmitting}
                className="h-12 w-full rounded-lg text-[0.95rem] font-semibold shadow-[0_8px_20px_-10px_rgba(114,47,55,0.55)]"
              >
                {isSubmitting ? (
                  'Signing in…'
                ) : (
                  <>
                    Sign In <Icon name="arrowRight" className="h-[18px] w-[18px]" strokeWidth={2} />
                  </>
                )}
              </Button>
            </form>

            <div className="mt-6 border-t border-mocha-border pt-5 text-center text-sm text-brown-muted">
              Don&apos;t have an account yet?{' '}
              <Link
                to={isInstructor ? '/register?role=instructor' : '/register'}
                className={`rounded-sm font-semibold text-burgundy hover:underline ${FOCUS_RING}`}
              >
                Create an Account <span aria-hidden="true">→</span>
              </Link>
            </div>

            <p className="mt-5 text-center text-xs text-brown-muted">
              Protected by LearnSpace Security • Session verification powered by FastAPI &amp; JWT
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
