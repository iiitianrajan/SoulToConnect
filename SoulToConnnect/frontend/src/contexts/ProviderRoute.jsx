import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from './AuthContext';

const PROVIDER_ROLES = ['pandit', 'astrologer', 'provider'];

const ProviderRoute = ({ children }) => {
  const { currentUser } = useAuth();
  const isVerifiedProvider =
    PROVIDER_ROLES.includes(currentUser?.role) &&
    currentUser?.providerVerificationStatus === 'approved';

  useEffect(() => {
    if (!isVerifiedProvider) {
      toast.error('A verified provider account is required.', {
        toastId: 'provider-access-error',
      });
    }
  }, [isVerifiedProvider]);

  if (!isVerifiedProvider) return <Navigate to="/" replace />;
  return children;
};

export default ProviderRoute;
