import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getDashboardRoute } from '../../context/AuthContext';

export default function RoleRoute({ allowedRoles = [], children }) {
  const { user, isAuthenticated, isLoading, loading, normalizeRole } = useAuth();
  const location = useLocation();

  const isAuthLoading = isLoading !== undefined ? isLoading : loading;

  if (isAuthLoading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFFAF2]" data-testid="auth-loading-spinner">
        <div className="w-8 h-8 border-4 border-[#722F37] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const roleNormalizer = normalizeRole || ((r) => (r || '').trim().toLowerCase().replace(/[\s-]+/g, '_'));
  const userRole = roleNormalizer(user?.role);
  const normalizedAllowed = allowedRoles.map(r => roleNormalizer(r));

  if (!normalizedAllowed.includes(userRole)) {
    // If an authenticated user attempts to access another role's dashboard,
    // redirect them to their own authorized dashboard.
    const userDashboard = getDashboardRoute(userRole);
    if (userDashboard) {
      return <Navigate to={userDashboard} replace />;
    }
    return <Navigate to="/" replace />;
  }

  return children ? children : <Outlet />;
}

