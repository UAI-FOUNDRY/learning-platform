import { apiClient } from './api';

export const authService = {
  /**
   * Authenticates user with email and password.
   * Endpoint: POST /api/v1/auth/login
   */
  login: (credentials) => apiClient('/auth/login', { body: credentials }),

  /**
   * Registers a new user account (learner or instructor).
   * Endpoint: POST /api/v1/auth/register
   */
  register: (data) => apiClient('/auth/register', { body: data }),
  /**
   * Logs out user.
   * Endpoint: POST /api/v1/auth/logout
   */
  logout: () => {
    const refreshToken = localStorage.getItem('refresh_token') || localStorage.getItem('refreshToken');
    return apiClient('/auth/logout', {
      method: 'POST',
      body: refreshToken ? { refresh_token: refreshToken } : undefined,
    });
  },

  /**
   * Retrieves authenticated user's profile.
   * Endpoint: GET /api/v1/users/me (fallback: GET /api/v1/auth/me)
   */
  getCurrentUser: async () => {
    try {
      return await apiClient('/users/me');
    } catch (err) {
      if (err?.status === 404 || err?.response?.status === 404) {
        return await apiClient('/auth/me');
      }
      throw err;
    }
  },
};
