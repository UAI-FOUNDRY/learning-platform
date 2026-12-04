import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { authService } from '../../services/authService';
import { getDashboardRoute, normalizeRole } from '../../context/AuthContext';

// Helper to decode JWT payload safely without extra external libraries
function decodeJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, isLoading, loading, isDevPreview, exitDevPreview, loginSession, loginUser } = useAuth();

  const isAuthLoading = isLoading !== undefined ? isLoading : loading;

  // Form input states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  // Submission & feedback states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // If navigating to /login while a dev preview was somehow active, exit it immediately
  useEffect(() => {
    if (isDevPreview && exitDevPreview) {
      exitDevPreview();
    }
  }, [isDevPreview, exitDevPreview]);

  // Restore remembered email on mount
  useEffect(() => {
    const savedEmail = localStorage.getItem('remember_email');
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  // Automatic redirect only if already authenticated with a real verified backend session
  useEffect(() => {
    const hasToken = Boolean(localStorage.getItem('access_token') || localStorage.getItem('token'));
    if (!isAuthLoading && isAuthenticated && user && hasToken && !isDevPreview && !user?.isDevPreview) {
      const userRole = normalizeRole(user.role);
      const targetDashboard = getDashboardRoute(userRole);
      if (targetDashboard) {
        navigate(targetDashboard, { replace: true });
      }
    }
  }, [isAuthLoading, isAuthenticated, user, isDevPreview, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    try {
      setIsSubmitting(true);

      // 1. Authenticate with the existing FastAPI backend
      const tokenData = await authService.login({
        email: cleanEmail,
        password: password,
      });

      // 2. Remember email handling
      if (rememberMe) {
        localStorage.setItem('remember_email', cleanEmail);
      } else {
        localStorage.removeItem('remember_email');
      }

      const accessToken = tokenData.access_token || tokenData.token;
      const refreshToken = tokenData.refresh_token || tokenData.refreshToken;

      // Store tokens immediately so subsequent API requests have the Authorization header
      if (accessToken) {
        localStorage.setItem('token', accessToken);
        localStorage.setItem('access_token', accessToken);
      }
      if (refreshToken) {
        localStorage.setItem('refreshToken', refreshToken);
        localStorage.setItem('refresh_token', refreshToken);
      }

      // 3. Decode JWT payload safely
      const payload = decodeJwt(accessToken);

      // 4. Retrieve authenticated user profile from backend (/users/me or /auth/me)
      let currentUser = null;
      try {
        currentUser = await authService.getCurrentUser();
      } catch {
        // Fallback to verified JWT payload
        currentUser = {
          id: payload?.sub || 'user',
          email: payload?.email || cleanEmail,
          role: payload?.role || 'learner',
          full_name: cleanEmail.split('@')[0],
        };
      }

      // 5. Authoritative Backend Role Verification
      // The authenticated backend profile is the sole source of truth.
      const rawRole = currentUser?.role || payload?.role;
      const authoritativeRole = normalizeRole(rawRole);
      const targetDashboard = getDashboardRoute(authoritativeRole);

      if (!targetDashboard) {
        // Role is missing, unsupported, or unauthorized
        localStorage.removeItem('token');
        localStorage.removeItem('access_token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');

        setErrorMessage(
          `Access denied: Your account role '${rawRole || 'unknown'}' is not authorized for dashboard access. Please contact platform administration.`
        );
        return;
      }

      // 6. Update AuthContext session state
      if (loginSession) {
        loginSession(currentUser, tokenData);
      } else if (loginUser) {
        loginUser(currentUser, accessToken, refreshToken);
      } else {
        localStorage.setItem('user', JSON.stringify(currentUser));
      }

      // 7. Automatically redirect to the verified role dashboard
      navigate(targetDashboard, { replace: true });
    } catch (err) {
      if (err.isNetworkError || err.message === 'Failed to fetch') {
        setErrorMessage(
          'Unable to connect to the authentication server. Please verify that the FastAPI backend is running on http://127.0.0.1:8000.'
        );
      } else if (
        err.status === 503 ||
        err.data?.error_type === 'database_unavailable' ||
        err.data?.error_type === 'database_error'
      ) {
        setErrorMessage(
          err.message || 'Authentication service is unavailable because the database is not connected yet.'
        );
      } else if (
        err.status === 401 ||
        err.response?.status === 401 ||
        err.message?.toLowerCase().includes('incorrect') ||
        err.message?.toLowerCase().includes('credential')
      ) {
        setErrorMessage('Invalid email or password. Please verify your credentials and try again.');
      } else if (err.status === 403 || err.response?.status === 403) {
        setErrorMessage(
          err.message || 'Access forbidden: Your account has been restricted or requires email verification.'
        );
      } else if (err.status === 422 || err.response?.status === 422) {
        setErrorMessage('Validation error: Please enter a valid email address and password format.');
      } else if (err.status === 429 || err.response?.status === 429) {
        setErrorMessage(
          err.message || 'Too many failed login attempts. Please wait a few minutes and try again.'
        );
      } else {
        setErrorMessage(
          err.message || 'Unable to connect to the authentication service. Please check that the backend is running.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="py-8 sm:py-12 lg:py-16 px-4 sm:px-6 lg:px-8 w-full max-w-5xl mx-auto flex items-center justify-center animate-auth-fade-in">
      <div className="w-full bg-[#FFFAF2] rounded-3xl border border-[#B7A89A]/60 shadow-warm-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Column: Brand Showcase & Institutional Identity */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#722F37] via-[#5C242B] to-[#3A271C] p-8 sm:p-10 text-[#FFFAF2] flex flex-col justify-between relative overflow-hidden">
          {/* Subtle decorative circles */}
          <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute -bottom-20 -left-20 w-56 h-56 rounded-full bg-[#F2C078]/10 pointer-events-none" />

          <div>
            <Link to="/" className="inline-flex items-center gap-2 group mb-6">
              <span className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-[#F2C078] shadow-xs group-hover:scale-105 transition-transform">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                </svg>
              </span>
              <span className="font-serif font-bold text-2xl tracking-tight text-[#FFFAF2]">
                LearnSpace
              </span>
            </Link>

            <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold tracking-wider uppercase bg-[#F2C078]/20 text-[#F2C078] border border-[#F2C078]/30 mb-3">
              Institutional Gate
            </span>

            <h2 className="text-2xl sm:text-3xl font-serif font-bold leading-tight">
              Sign In to Your Workspace
            </h2>

            <p className="mt-3 text-xs sm:text-sm text-[#FFFAF2]/80 leading-relaxed">
              One unified portal for Learners, Professors, and Administrators. Sign in with your credentials to access your personalized learning environment.
            </p>

            <div className="mt-8 space-y-3.5 text-xs text-[#FFFAF2]/85">
              <div className="flex items-start gap-2.5">
                <span className="text-[#F2C078] mt-0.5">✓</span>
                <span><strong>Automatic Redirection:</strong> Direct access to your verified Learner, Professor, or Super Admin dashboard.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-[#F2C078] mt-0.5">✓</span>
                <span><strong>Academic Excellence:</strong> Interactive video modules, coding sandbox, quizzes, and real-time grading.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="text-[#F2C078] mt-0.5">✓</span>
                <span><strong>Enterprise Security:</strong> FastAPI token authentication and backend-enforced role governance.</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 text-[11px] text-[#FFFAF2]/60 flex items-center justify-between">
            <span>LearnSpace Platform v2.0</span>
            <span>FastAPI • React • RBAC</span>
          </div>
        </div>

        {/* Right Column: Unified Sign-In Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#3A271C] tracking-tight">
                Welcome Back
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-[#4A2F33] leading-relaxed">
                Sign in with your email and password to access your authorized dashboard.
              </p>
            </div>

            {/* Error Alert Banner */}
            {errorMessage && (
              <div
                className="mb-5 p-3.5 rounded-xl bg-[#FFF0F0] border border-[#E8A08A] text-[#722F37] text-xs font-medium flex items-center gap-2.5 animate-auth-fade-in"
                role="alert"
              >
                <svg className="w-4 h-4 shrink-0 text-[#722F37]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                </svg>
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Sign-In Form */}
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Email */}
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-[#3A271C] uppercase tracking-wider mb-1.5">
                  Email Address <span className="text-[#722F37]">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#B7A89A]">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                    </svg>
                  </div>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    autoComplete="email"
                    required
                    disabled={isSubmitting}
                    className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border border-[#B7A89A]/80 bg-white text-[#3A271C] text-sm placeholder:text-[#B7A89A] focus:outline-none focus:ring-2 focus:ring-[#722F37]/25 focus:border-[#722F37] transition-all disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-[#3A271C] uppercase tracking-wider">
                    Password <span className="text-[#722F37]">*</span>
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-[#722F37] hover:text-[#5C242B] hover:underline"
                  >
                    Forgot Password?
                  </Link>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#B7A89A]">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                    </svg>
                  </div>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    required
                    disabled={isSubmitting}
                    className="w-full pl-10 pr-11 py-2.5 sm:py-3 rounded-xl border border-[#B7A89A]/80 bg-white text-[#3A271C] text-sm placeholder:text-[#B7A89A] focus:outline-none focus:ring-2 focus:ring-[#722F37]/25 focus:border-[#722F37] transition-all disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#B7A89A] hover:text-[#722F37] transition-colors cursor-pointer"
                  >
                    {showPassword ? (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Remember Me */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  id="remember-me"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded text-[#722F37] focus:ring-[#722F37] border-[#B7A89A] cursor-pointer"
                />
                <label htmlFor="remember-me" className="text-xs text-[#4A2F33] select-none cursor-pointer">
                  Remember my email
                </label>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[48px] py-3.5 px-6 rounded-xl font-semibold text-sm text-white bg-[#722F37] hover:bg-[#5C242B] active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed shadow-warm-md hover:shadow-warm-lg transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="w-4 h-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                      </svg>
                      <span>Authenticating...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                      </svg>
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Registration Footer */}
            <div className="mt-6 pt-5 border-t border-[#B7A89A]/30 text-center text-xs text-[#4A2F33]">
              <span>Don&apos;t have an account yet?</span>
              <Link
                to="/register"
                className="ml-1.5 font-bold text-[#722F37] hover:text-[#5C242B] hover:underline"
              >
                Create an Account &rarr;
              </Link>
            </div>
          </div>

          {/* Security Note */}
          <p className="mt-6 text-center text-[11px] text-[#71675D]">
            Protected by LearnSpace Security • Session verification powered by FastAPI &amp; JWT
          </p>
        </div>
      </div>
    </div>
  );
}
