import React, { createContext, useState, useEffect, useCallback, useMemo } from 'react';
import { authService } from '../services/authService';
import { clearTokens, getAccessToken, storeTokens, SESSION_EXPIRED_EVENT } from '../services/api';

export const AuthContext = createContext(null);

export const DASHBOARD_ROUTES = {
  learner: '/learner/dashboard',
  instructor: '/instructor/dashboard',
  super_admin: '/admin/dashboard',
};

/** Normalizes role strings like 'Super Admin', 'superadmin', 'Professor' to backend roles. */
export function normalizeRole(role) {
  if (!role || typeof role !== 'string') return '';
  const cleaned = role
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (cleaned === 'superadmin' || cleaned === 'admin') return 'super_admin';
  if (cleaned === 'professor') return 'instructor';
  return cleaned;
}

export function getDashboardRoute(role) {
  return DASHBOARD_ROUTES[normalizeRole(role)] || null;
}

function withNormalizedRole(user) {
  return user ? { ...user, role: normalizeRole(user.role), rawRole: user.role } : null;
}

function readStoredUser() {
  try {
    if (!getAccessToken()) return null;
    const stored = localStorage.getItem('user');
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(readStoredUser);
  const [isLoading, setIsLoading] = useState(true);

  const setUser = useCallback((next) => {
    setUserState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      const normalized = withNormalizedRole(value);
      if (normalized) localStorage.setItem('user', JSON.stringify(normalized));
      else localStorage.removeItem('user');
      return normalized;
    });
  }, []);

  const resetSession = useCallback(() => {
    clearTokens();
    setUserState(null);
  }, []);

  // Validate the stored token against the backend once on load.
  const checkAuth = useCallback(async () => {
    if (!getAccessToken()) {
      setUserState(null);
      setIsLoading(false);
      return;
    }
    try {
      const currentUser = await authService.getCurrentUser();
      if (currentUser?.id) setUser(currentUser);
      else resetSession();
    } catch (err) {
      // Only drop the session for auth failures; keep it through a temporary network error.
      if (err?.status === 401 || err?.status === 403) resetSession();
    } finally {
      setIsLoading(false);
    }
  }, [resetSession, setUser]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    const onExpired = () => setUserState(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  /** Stores tokens and the user after a successful login. */
  const loginSession = useCallback(
    (userData, tokenData) => {
      if (tokenData && typeof tokenData === 'object') storeTokens(tokenData);
      else if (typeof tokenData === 'string') storeTokens({ access_token: tokenData });
      if (userData) setUser(userData);
    },
    [setUser]
  );

  const logoutSession = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // The local session is cleared regardless.
    } finally {
      resetSession();
    }
  }, [resetSession]);

  const value = useMemo(
    () => ({
      user,
      setUser,
      isAuthenticated: Boolean(user),
      isLoading,
      loading: isLoading,
      checkAuth,
      loginSession,
      loginUser: loginSession,
      login: loginSession,
      logoutSession,
      logout: logoutSession,
      normalizeRole,
      dashboardRoutes: DASHBOARD_ROUTES,
      getDashboardRoute,
    }),
    [user, setUser, isLoading, checkAuth, loginSession, logoutSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
