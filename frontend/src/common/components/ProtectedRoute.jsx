import { Navigate } from 'react-router-dom';
import { useAuth } from '../../modules/auth/contexts/AuthContext';

export default function ProtectedRoute({ children, adminOnly = false }) {
    const { isAuthenticated, role } = useAuth();

    if (!isAuthenticated) return <Navigate to="/login" replace />;
    if (adminOnly && role !== 'admin') return <Navigate to="/chat" replace />;

    return children;
}
