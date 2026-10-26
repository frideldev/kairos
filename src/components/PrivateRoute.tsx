import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

interface PrivateRouteProps {
  children: React.ReactNode;
  requireProfile?: boolean;
}

const PrivateRoute = ({ children, requireProfile = true }: PrivateRouteProps) => {
  const { user, userProfile, loading, loadingProfile } = useAuth();
  const location = useLocation();

  // Show loading while checking auth state
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-soft">
        <div className="text-center">
          <div className="spinner w-12 h-12 border-4 border-primary-200 border-t-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600 font-medium">Cargando...</p>
        </div>
      </div>
    );
  }

  // Not authenticated - redirect to login
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Show loading while profile is being loaded (only if authenticated)
  if (loadingProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-soft">
        <div className="text-center">
          <div className="spinner w-12 h-12 border-4 border-primary-200 border-t-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600 font-medium">Cargando perfil...</p>
        </div>
      </div>
    );
  }

  // Authenticated but no profile and profile is required - redirect to complete profile
  if (requireProfile && !userProfile && location.pathname !== '/complete-profile') {
    return <Navigate to="/complete-profile" replace />;
  }

  // Has profile but trying to access complete-profile - redirect to dashboard
  if (!requireProfile && userProfile && location.pathname === '/complete-profile') {
    return <Navigate to="/dashboard" replace />;
  }

  // User has profile but is inactive (pending approval) - redirect to pending-approval
  if (userProfile && !userProfile.is_active && location.pathname !== '/pending-approval') {
    return <Navigate to="/pending-approval" replace />;
  }

  // User is approved but trying to access pending-approval - redirect to dashboard
  if (userProfile && userProfile.is_active && location.pathname === '/pending-approval') {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export default PrivateRoute;
