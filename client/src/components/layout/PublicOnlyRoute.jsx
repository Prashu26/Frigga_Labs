import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { safeRedirect } from '../../lib/navigation.js';
import FullPageLoader from '../ui/FullPageLoader.jsx';

export default function PublicOnlyRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return <FullPageLoader label="Checking your session…" />;
  }

  if (status === 'authenticated') {
    return <Navigate to={safeRedirect(location.state?.from)} replace />;
  }

  return children;
}
