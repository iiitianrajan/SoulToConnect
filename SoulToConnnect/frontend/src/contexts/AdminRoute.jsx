import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from './AuthContext';

const AdminRoute = ({ children }) => {
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    if (!isAdmin) {
      toast.error('Administrator access is required.', {
        toastId: 'admin-access-error',
      });
    }
  }, [isAdmin]);

  if (!isAdmin) return <Navigate to="/" replace />;

  return children;
};

export default AdminRoute;
