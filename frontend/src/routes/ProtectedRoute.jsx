import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Wrap any route that needs auth: <ProtectedRoute roles={['admin']}><Page /></ProtectedRoute>
// Omit `roles` to allow any authenticated user regardless of role.
export default function ProtectedRoute({ children, roles }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <p className="font-sans text-sm text-slate">Checking your session…</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/forbidden" replace />;
  }

  return children;
}

// Maps a role to the dashboard route it should land on after login.
export function dashboardPathForRole(role) {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'department_staff':
      return '/department';
    default:
      return '/dashboard';
  }
}
