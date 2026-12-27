import { Navigate, useLocation } from 'react-router-dom';
import { Skeleton } from './Skeleton';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, isBootstrapping } = useAuth();
  const location = useLocation();

  if (isBootstrapping) {
    return (
      <main className="mx-auto max-w-4xl p-6 space-y-4">
        <Skeleton variant="card" label="Checking authentication session" />
        <Skeleton variant="line" count={3} label="Loading workspace" />
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return children;
}
