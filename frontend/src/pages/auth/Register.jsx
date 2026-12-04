import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authService } from '../../services/authService';

export default function Register({ defaultRole }) {
  const [searchParams, setSearchParams] = useSearchParams();

  // Determine initial role: prop, URL query param (?role=instructor | professor | learner), or default 'learner'
  const paramRole = searchParams.get('role');
  const initialRole = (() => {
    const raw = defaultRole || paramRole;
    if (raw === 'instructor' || raw === 'professor') return 'instructor';
    return 'learner';
  })();

  const [role, setRole] = useState(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Status and feedback states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successUser, setSuccessUser] = useState(null);

  useEffect(() => {
    if (paramRole === 'instructor' || paramRole === 'professor') {
      setRole('instructor');
    } else if (paramRole === 'learner') {
      setRole('learner');
    }
  }, [paramRole]);

  const handleRoleChange = (newRole) => {
    // Only allow learner or instructor (maps professor -> instructor)
    const safe = newRole === 'instructor' || newRole === 'professor' ? 'instructor' : 'learner';
    setRole(safe);
    setErrorMessage('');
    setSearchParams({ role: safe });
  };

  // Password strength helper
  const getPasswordStrength = (pwd) => {
    if (!pwd) return { score: 0, label: 'Empty', color: 'bg-stone-300' };
    if (pwd.length < 6) return { score: 1, label: 'Weak (min 6 chars)', color: 'bg-red-500' };
    if (pwd.length < 10) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
    return { score: 3, label: 'Strong', color: 'bg-emerald-600' };
  };

  const passwordStrength = getPasswordStrength(password);

  // Quick Sample Pre-fills for easy demonstration & testing
  const fillSampleLearner = () => {
    setRole('learner');
    setFullName('Sarah Chen');
    setEmail('sarah.chen@stanford.edu');
    setPassword('LearnerPass123!');
    setConfirmPassword('LearnerPass123!');
    setAgreeTerms(true);
    setErrorMessage('');
  };

  const fillSampleProfessor = () => {
    setRole('instructor');
    setFullName('Prof. Elena Rostova');
    setEmail('elena.rostova@learnspace.org');
    setPassword('FacultyPass2026!');
    setConfirmPassword('FacultyPass2026!');
    setAgreeTerms(true);
    setErrorMessage('');
  };

  // Email format validator
  const isValidEmail = (val) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage('');

    // Client-side validations
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    if (!cleanEmail) {
      setErrorMessage('Please enter your email address.');
      return;
    }

    if (!isValidEmail(cleanEmail)) {
      setErrorMessage('Please enter a valid email address format (e.g. name@example.com).');
      return;
    }

    if (!password) {
      setErrorMessage('Please create a password.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter your password.');
      return;
    }

    if (!agreeTerms) {
      setErrorMessage('Please accept the Terms of Service and Privacy Policy to proceed.');
      return;
    }

    // Role safety: strictly ensure public registration never creates super_admin
    const safeRole = role === 'instructor' ? 'instructor' : 'learner';

    try {
      setIsSubmitting(true);

      // Call the existing backend registration API
      const result = await authService.register({
        full_name: cleanName,
        email: cleanEmail,
        password: password,
        role: safeRole,
      });

      // The backend returns UserResponse: { id, email, full_name, role, status, ... }
      setSuccessUser(result || { full_name: cleanName, email: cleanEmail, role: safeRole });
    } catch (err) {
      // Handle network, database, duplicate email (409 Conflict), and other API errors
      if (err.isNetworkError || err.message === 'Failed to fetch') {
        setErrorMessage(
          'Unable to connect to the registration server. Please verify that the FastAPI backend is running on http://127.0.0.1:8000.'
        );
      } else if (
        err.status === 503 ||
        err.data?.error_type === 'database_unavailable' ||
        err.data?.error_type === 'database_error'
      ) {
        setErrorMessage(
          err.message || 'Registration service is unavailable because the database is not connected yet.'
        );
      } else if (err.status === 409 || err.message?.toLowerCase().includes('already exists')) {
        setErrorMessage('An account with this email address already exists. Please sign in or use a different email.');
      } else if (err.status === 422 || err.message?.toLowerCase().includes('password')) {
        setErrorMessage(err.message || 'Password must be at least 6 characters long.');
      } else {
        setErrorMessage(err.message || 'Registration failed. Please check your information and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // ==============================================================
  // SUCCESS CONFIRMATION SCREEN
  // ==============================================================
  if (successUser) {
    return (
      <div className="py-10 sm:py-16 px-4 sm:px-6 lg:px-8 w-full max-w-xl mx-auto flex items-center justify-center">
        <div className="w-full bg-[#FFFAF2] rounded-3xl border border-[#B7A89A]/60 shadow-warm-lg p-8 sm:p-10 text-center animate-auth-fade-in">
          {/* Success Checkmark Badge */}
          <div className="w-16 h-16 rounded-2xl bg-[#722F37] text-[#F2C078] border border-[#F2C078]/40 flex items-center justify-center mx-auto mb-5 shadow-warm-md">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          </div>

          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#3A271C] tracking-tight">
            Account Created Successfully!
          </h1>

          <p className="mt-3 text-sm text-[#4A2F33] leading-relaxed">
            Welcome to LearnSpace, <strong className="text-[#722F37]">{successUser.full_name}</strong>! Your account has been registered as an authorized{' '}
            <strong className="capitalize text-[#722F37]">{successUser.role === 'instructor' ? 'Professor / Instructor' : 'Learner'}</strong>.
          </p>

          <div className="mt-6 p-4 rounded-xl bg-[#FAF6EE] border border-[#B7A89A]/50 text-xs text-[#4A2F33] leading-relaxed text-left flex items-start gap-3">
            <span className="text-[#722F37] text-base font-bold shrink-0">ℹ</span>
            <div>
              <span className="font-semibold text-[#3A271C]">Next Step:</span> If email verification is enabled on your platform, a confirmation link has been sent to{' '}
              <span className="font-medium text-[#722F37]">{successUser.email}</span>. You can now proceed to sign in with your credentials.
            </div>
          </div>

          <div className="mt-8">
            <Link
              to="/login"
              className="inline-flex items-center justify-center w-full min-h-[48px] py-3.5 px-6 rounded-xl font-semibold text-sm text-white bg-[#722F37] hover:bg-[#5C242B] active:scale-[0.99] shadow-warm-md hover:shadow-warm-lg transition-all"
            >
              <span>Proceed to Sign In &rarr;</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ==============================================================
  // REGISTRATION FORM
  // ==============================================================
  return (
    <div className="py-8 sm:py-12 lg:py-16 px-4 sm:px-6 lg:px-8 w-full max-w-xl mx-auto flex items-center justify-center">
      <div className="w-full bg-[#FFFAF2] rounded-3xl border border-[#B7A89A]/60 shadow-warm-lg p-6 sm:p-10 animate-auth-fade-in">
        {/* Header */}
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2 group mb-3">
            <span className="w-9 h-9 rounded-xl bg-[#722F37] border border-[#F2C078]/30 flex items-center justify-center text-[#FFFAF2] shadow-xs group-hover:scale-105 transition-transform">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
              </svg>
            </span>
            <span className="font-serif font-bold text-2xl tracking-tight text-[#3A271C]">
              LearnSpace
            </span>
          </Link>

          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#3A271C] tracking-tight">
            Create Your Account
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#4A2F33] leading-relaxed">
            Join LearnSpace to browse courses, complete coding exercises, or teach your own curriculum.
          </p>
        </div>

        {/* Role Selector (Learner vs Professor/Instructor) */}
        <div className="mb-6">
          <label className="block text-xs font-semibold text-[#3A271C] uppercase tracking-wider mb-2">
            I am joining as:
          </label>
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Select role">
            {/* Learner Option */}
            <button
              type="button"
              role="radio"
              aria-checked={role === 'learner'}
              onClick={() => handleRoleChange('learner')}
              className={`p-3 rounded-2xl text-left border flex items-center gap-3 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#722F37] ${
                role === 'learner'
                  ? 'bg-[#FFF8EE] border-2 border-[#722F37] shadow-warm-sm'
                  : 'bg-white/70 border-[#B7A89A]/60 hover:border-[#722F37]/40 hover:bg-[#FFF8EE]/40'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  role === 'learner' ? 'bg-[#722F37] text-white' : 'bg-[#E8DCC6]/60 text-[#722F37]'
                }`}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                </svg>
              </span>
              <div>
                <div className={`text-xs font-bold ${role === 'learner' ? 'text-[#722F37]' : 'text-[#3A271C]'}`}>
                  Learner
                </div>
                <div className="text-[11px] text-[#4A2F33] leading-tight">Take courses &amp; exercises</div>
              </div>
            </button>

            {/* Professor / Instructor Option */}
            <button
              type="button"
              role="radio"
              aria-checked={role === 'instructor'}
              onClick={() => handleRoleChange('instructor')}
              className={`p-3 rounded-2xl text-left border flex items-center gap-3 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#722F37] ${
                role === 'instructor'
                  ? 'bg-[#FFF8EE] border-2 border-[#722F37] shadow-warm-sm'
                  : 'bg-white/70 border-[#B7A89A]/60 hover:border-[#722F37]/40 hover:bg-[#FFF8EE]/40'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  role === 'instructor' ? 'bg-[#722F37] text-white' : 'bg-[#E8DCC6]/60 text-[#722F37]'
                }`}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5M9 11.25l3-3m0 0l3 3m-3-3v7.5" />
                </svg>
              </span>
              <div>
                <div className={`text-xs font-bold ${role === 'instructor' ? 'text-[#722F37]' : 'text-[#3A271C]'}`}>
                  Professor
                </div>
                <div className="text-[11px] text-[#4A2F33] leading-tight">Create &amp; teach courses</div>
              </div>
            </button>
          </div>
        </div>

        {/* Quick Sample Demo Pre-fill Buttons */}
        <div className="mb-5 flex flex-wrap gap-2 justify-center">
          <button
            type="button"
            onClick={fillSampleLearner}
            className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#E8DCC6]/60 hover:bg-[#E8DCC6] text-[#3A271C] border border-[#B7A89A]/60 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <span>⚡ Sample Learner: Sarah Chen</span>
          </button>
          <button
            type="button"
            onClick={fillSampleProfessor}
            className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#E8DCC6]/60 hover:bg-[#E8DCC6] text-[#3A271C] border border-[#B7A89A]/60 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <span>⚡ Sample Professor: Elena Rostova</span>
          </button>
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

        {/* Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Full Name */}
          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold text-[#3A271C] uppercase tracking-wider mb-1.5">
              Full Name <span className="text-[#722F37]">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#B7A89A]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                </svg>
              </div>
              <input
                id="reg-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Doe or Dr. Jane Doe"
                autoComplete="name"
                required
                disabled={isSubmitting}
                className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border border-[#B7A89A]/80 bg-white text-[#3A271C] text-sm placeholder:text-[#B7A89A] focus:outline-none focus:ring-2 focus:ring-[#722F37]/25 focus:border-[#722F37] transition-all disabled:opacity-60"
              />
            </div>
          </div>

          {/* Email Address */}
          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-[#3A271C] uppercase tracking-wider mb-1.5">
              Email Address <span className="text-[#722F37]">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#B7A89A]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
                </svg>
              </div>
              <input
                id="reg-email"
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
              <label htmlFor="reg-password" className="block text-xs font-semibold text-[#3A271C] uppercase tracking-wider">
                Password <span className="text-[#722F37]">*</span>
              </label>
              {password && (
                <span className="text-[11px] font-medium text-[#4A2F33] flex items-center gap-1.5">
                  <span className={`inline-block w-2 h-2 rounded-full ${passwordStrength.color}`} />
                  {passwordStrength.label}
                </span>
              )}
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#B7A89A]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
              </div>
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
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

          {/* Confirm Password */}
          <div>
            <label htmlFor="reg-confirm-password" className="block text-xs font-semibold text-[#3A271C] uppercase tracking-wider mb-1.5">
              Confirm Password <span className="text-[#722F37]">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#B7A89A]">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
              </div>
              <input
                id="reg-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="new-password"
                required
                disabled={isSubmitting}
                className="w-full pl-10 pr-11 py-2.5 sm:py-3 rounded-xl border border-[#B7A89A]/80 bg-white text-[#3A271C] text-sm placeholder:text-[#B7A89A] focus:outline-none focus:ring-2 focus:ring-[#722F37]/25 focus:border-[#722F37] transition-all disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#B7A89A] hover:text-[#722F37] transition-colors cursor-pointer"
              >
                {showConfirmPassword ? (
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

          {/* Terms Agreement Checkbox */}
          <div className="flex items-start gap-2.5 pt-1">
            <input
              id="reg-terms"
              type="checkbox"
              checked={agreeTerms}
              onChange={(e) => setAgreeTerms(e.target.checked)}
              required
              className="mt-0.5 rounded text-[#722F37] focus:ring-[#722F37] border-[#B7A89A] cursor-pointer"
            />
            <label htmlFor="reg-terms" className="text-xs text-[#4A2F33] leading-snug select-none cursor-pointer">
              I agree to the LearnSpace <span className="font-semibold text-[#722F37]">Terms of Service</span>, <span className="font-semibold text-[#722F37]">Privacy Policy</span>, and Academic Code.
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
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <span>Create {role === 'instructor' ? 'Professor' : 'Learner'} Account</span>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                  </svg>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Footer Link to Login */}
        <div className="mt-6 pt-5 border-t border-[#B7A89A]/30 text-center text-xs text-[#4A2F33]">
          <span>Already have an account?</span>
          <Link
            to="/login"
            className="ml-1.5 font-bold text-[#722F37] hover:text-[#5C242B] hover:underline"
          >
            Sign In &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
