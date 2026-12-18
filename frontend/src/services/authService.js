import { apiClient, getRefreshToken } from './api';

export const authService = {
  /** POST /auth/login -> { access_token, refresh_token, ... } */
  login: (credentials) => apiClient('/auth/login', { body: credentials }),

  /** POST /auth/register -> user profile (a verification email is sent) */
  register: (data) => apiClient('/auth/register', { body: data }),

  /** POST /auth/forgot-password (always succeeds, so emails cannot be probed) */
  forgotPassword: (email) => apiClient('/auth/forgot-password', { body: { email: email.trim().toLowerCase() } }),

  /** POST /auth/reset-password */
  resetPassword: (token, newPassword) =>
    apiClient('/auth/reset-password', { body: { token, new_password: newPassword } }),

  /** POST /auth/verify-email */
  verifyEmail: (token) => apiClient('/auth/verify-email', { body: { token } }),

  /** POST /auth/resend-verification */
  resendVerification: (email) =>
    apiClient('/auth/resend-verification', { body: { email: email.trim().toLowerCase() } }),

  /** POST /auth/change-password */
  changePassword: (currentPassword, newPassword) =>
    apiClient('/auth/change-password', {
      body: { current_password: currentPassword, new_password: newPassword },
    }),

  /** POST /auth/logout (revokes the refresh token) */
  logout: () => {
    const refreshToken = getRefreshToken();
    return apiClient('/auth/logout', {
      method: 'POST',
      body: refreshToken ? { refresh_token: refreshToken } : {},
    });
  },

  /** GET /users/me */
  getCurrentUser: () => apiClient('/users/me'),
};
