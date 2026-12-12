import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getDashboardRoute, normalizeRole } from '../../context/AuthContext';

/** Only lets users with one of `allowedRoles` through; everyone else goes to sign-in or their own area. */
export default function RoleRoute({ allowedRoles = [], children }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-mocha-surface" role="status">
        <span className="h-7 w-7 animate-spin rounded-full border-2 border-burgundy border-r-transparent" />
        <span className="sr-only">Loading</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const role = normalizeRole(user.role);
  if (!allowedRoles.map(normalizeRole).includes(role)) {
    return <Navigate to={getDashboardRoute(role) || '/'} replace />;
  }

  return children || <Outlet />;
}
