import { Navigate, Outlet, useLocation } from 'react-router-dom';
import LoadingSkeleton from '../components/common/LoadingSkeleton.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function ProtectedRoute() {
  const { isAuthenticated, loading, user } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingSkeleton variant="page" />;
  if (user?.isBanned) return <Navigate to="/login" replace state={{ reason: 'banned' }} />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
