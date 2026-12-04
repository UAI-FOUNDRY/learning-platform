import React, { createContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';
import { isDevPreviewAllowed, DEV_PREVIEW_SUPER_ADMIN_USER } from '../config/devPreview';

export const AuthContext = createContext(null);

export const DASHBOARD_ROUTES = {
  learner: '/learner/dashboard',
  instructor: '/instructor/dashboard',
  super_admin: '/admin/dashboard',
};

/**
 * Normalizes user role string into standard lowercase snake_case.
 * Handles 'Super Admin', 'super_admin', 'superadmin', 'admin', 'Instructor', 'Professor', 'Learner', etc.
 */
export function normalizeRole(role) {
  if (!role || typeof role !== 'string') return '';
  const cleaned = role.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (cleaned === 'superadmin' || cleaned === 'admin') {
    return 'super_admin';
  }
  if (cleaned === 'professor') {
    return 'instructor';
  }
  return cleaned;
}

/**
 * Returns the authoritative dashboard destination for a user role.
 * Centralized mapping for learner, instructor, and super_admin.
 */
export function getDashboardRoute(role) {
  const normalized = normalizeRole(role);
  return DASHBOARD_ROUTES[normalized] || null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const token = localStorage.getItem('access_token') || localStorage.getItem('token');
      if (!token) return null;
      const stored = localStorage.getItem('user');
      const parsed = stored ? JSON.parse(stored) : null;
      if (parsed?.isDevPreview) return null;
      return parsed;
    } catch {
      return null;
    }
  });

  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return Boolean(localStorage.getItem('access_token') || localStorage.getItem('token'));
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isDevPreview, setIsDevPreview] = useState(false);

  // Initialize and validate authentication state on mount
  const checkAuth = useCallback(async () => {
    const token = localStorage.getItem('access_token') || localStorage.getItem('token');

    // 1. If a token exists, always attempt real backend validation first
    if (token) {
      try {
        const currentUser = await authService.getCurrentUser();

        if (currentUser && typeof currentUser === 'object' && (currentUser.id || currentUser.email)) {
          const normalizedRole = normalizeRole(currentUser.role);
          const fullUser = {
            ...currentUser,
            role: normalizedRole,
            rawRole: currentUser.role,
          };
          setUser(fullUser);
          localStorage.setItem('user', JSON.stringify(fullUser));
          setIsAuthenticated(true);
          setIsDevPreview(false);
          setIsLoading(false);
          return;
        } else {
          // Unexpected or malformed response: invalidate session
          localStorage.removeItem('access_token');
          localStorage.removeItem('token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
        }
      } catch (err) {
        // Explicit 401/403: remove invalid credentials
        if (err?.status === 401 || err?.status === 403 || err?.response?.status === 401 || err?.response?.status === 403) {
          localStorage.removeItem('access_token');
          localStorage.removeItem('token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
        }
      }
    }

    // 2. Development-only preview is strictly opt-in and NEVER entered automatically on startup
    // Requires import.meta.env.DEV === true, isDevPreviewAllowed(), AND explicit session activation
    if (import.meta.env.DEV && isDevPreviewAllowed()) {
      const isExplicitlyActive = sessionStorage.getItem('learnspace_dev_preview_active') === 'true';
      if (isExplicitlyActive) {
        setUser(DEV_PREVIEW_SUPER_ADMIN_USER);
        setIsAuthenticated(true);
        setIsDevPreview(true);
        setIsLoading(false);
        return;
      }
    }

    // 3. Default unauthenticated state for signed-out users
    setUser(null);
    setIsAuthenticated(false);
    setIsDevPreview(false);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Handle successful login session setup (supports both teammate object signature and user flat args)
  const loginSession = useCallback((userData, tokenDataOrToken, maybeRefreshToken) => {
    let accessToken = null;
    let refreshToken = null;

    if (typeof tokenDataOrToken === 'string') {
      accessToken = tokenDataOrToken;
      refreshToken = maybeRefreshToken || null;
    } else if (tokenDataOrToken && typeof tokenDataOrToken === 'object') {
      accessToken = tokenDataOrToken.access_token || tokenDataOrToken.token;
      refreshToken = tokenDataOrToken.refresh_token || tokenDataOrToken.refreshToken;
    }

    if (accessToken) {
      localStorage.setItem('access_token', accessToken);
      localStorage.setItem('token', accessToken);
    }
    if (refreshToken) {
      localStorage.setItem('refresh_token', refreshToken);
      localStorage.setItem('refreshToken', refreshToken);
    }

    if (userData) {
      const normalizedRole = normalizeRole(userData.role);
      const fullUser = {
        ...userData,
        role: normalizedRole,
        rawRole: userData.role,
      };
      setUser(fullUser);
      localStorage.setItem('user', JSON.stringify(fullUser));
      setIsAuthenticated(true);
      setIsDevPreview(false);
    }
  }, []);

  // Development preview controls (strictly no-op in production)
  const exitDevPreview = useCallback(() => {
    if (import.meta.env.DEV) {
      sessionStorage.removeItem('learnspace_dev_preview_active');
      sessionStorage.setItem('learnspace_dismiss_dev_preview', 'true');
      setUser(null);
      setIsAuthenticated(false);
      setIsDevPreview(false);
    }
  }, []);

  const enterDevPreview = useCallback(() => {
    if (import.meta.env.DEV && isDevPreviewAllowed()) {
      sessionStorage.setItem('learnspace_dev_preview_active', 'true');
      sessionStorage.removeItem('learnspace_dismiss_dev_preview');
      setUser(DEV_PREVIEW_SUPER_ADMIN_USER);
      setIsAuthenticated(true);
      setIsDevPreview(true);
    }
  }, []);

  // Handle explicit logout session cleanup
  const logoutSession = useCallback(async () => {
    try {
      await authService.logout().catch(() => {});
    } finally {
      localStorage.removeItem('access_token');
      localStorage.removeItem('token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      if (import.meta.env.DEV) {
        sessionStorage.removeItem('learnspace_dev_preview_active');
        sessionStorage.setItem('learnspace_dismiss_dev_preview', 'true');
      }
      setUser(null);
      setIsAuthenticated(false);
      setIsDevPreview(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        isAuthenticated,
        setIsAuthenticated,
        isLoading,
        loading: isLoading,
        isDevPreview,
        exitDevPreview,
        enterDevPreview,
        checkAuth,
        loginSession,
        loginUser: loginSession,
        login: loginSession,
        logoutSession,
        logout: logoutSession,
        normalizeRole,
        dashboardRoutes: DASHBOARD_ROUTES,
        getDashboardRoute,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
