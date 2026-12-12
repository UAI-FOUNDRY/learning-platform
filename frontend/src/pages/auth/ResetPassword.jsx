
import React, { useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { apiClient } from '../../services/api';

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

    if (!token) {
      setError('Reset link is missing or invalid. Please request a new link.');
      return;
    }

    if (!password || !confirmPassword) {
      setError('Please fill in both password fields.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    try {
      setLoading(true);

      await apiClient('/auth/reset-password', {
        method: 'POST',
        body: {
          token,
          new_password: password,
        },
      });

      setSuccess(true);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(
        err?.message ||
          'Unable to reset password. Your link may have expired.'
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-3 rounded-xl border border-[#d6c4b1] ' +
    'bg-white text-[#44252a] placeholder:text-[#ad9b8d] ' +
    'outline-none transition focus:border-[#78313d] ' +
    'focus:ring-2 focus:ring-[#78313d]/15 disabled:opacity-60';

  const buttonClass =
    'w-full rounded-xl bg-[#78313d] px-5 py-3.5 ' +
    'font-semibold text-white shadow-md transition ' +
    'hover:bg-[#622630] hover:shadow-lg ' +
    'disabled:cursor-not-allowed disabled:opacity-60';

  return (
    <div className="w-full min-h-[470px] bg-[#e9ddc7] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#d8c8b5] bg-[#fffaf2] shadow-xl">

        {/* Heading */}
        <div className="px-7 pt-8 pb-5 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#78313d]/10 text-[#78313d]">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="23"
              height="23"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>

          <h2 className="font-serif text-3xl font-bold text-[#44252a]">
            {success ? 'Password Updated' : 'Set New Password'}
          </h2>

          <p className="mt-2 text-sm leading-6 text-[#765c59]">
            {success
              ? 'Your account password has been changed successfully.'
              : 'Create a new password to securely access your workspace.'}
          </p>
        </div>

        <div className="px-7 pb-8">
          {success ? (
            <div className="space-y-5">
              <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-center text-sm text-green-800">
                Your password has been updated. You can now sign in using
                your new password.
              </div>

              <Link
                to="/login"
                className={`${buttonClass} block text-center`}
              >
                Continue to Sign In
              </Link>
            </div>
          ) : (
            <>
              {error && (
                <div
                  role="alert"
                  className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              {!token && (
                <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  Your reset link does not contain a valid token. Please
                  request a new password reset link.
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="new-password"
                    className="mb-2 block text-sm font-semibold text-[#44252a]"
                  >
                    New Password <span className="text-[#78313d]">*</span>
                  </label>

                  <input
                    id="new-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter new password"
                    autoComplete="new-password"
                    disabled={loading || !token}
                    className={inputClass}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="confirm-password"
                    className="mb-2 block text-sm font-semibold text-[#44252a]"
                  >
                    Confirm Password <span className="text-[#78313d]">*</span>
                  </label>

                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm your new password"
                    autoComplete="new-password"
                    disabled={loading || !token}
                    className={inputClass}
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !token}
                  className={buttonClass}
                >
                  {loading ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>

              <div className="mt-6 border-t border-[#e8dccc] pt-5 text-center">
                <p className="text-sm text-[#765c59]">
                  Remember your password?{' '}
                  <Link
                    to="/login"
                    className="font-semibold text-[#78313d] hover:underline"
                  >
                    Sign In
                  </Link>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
