/* eslint-disable react/prop-types */
import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { usePermissions } from '../../../hooks/usePermissions';

const normalizeRole = (role) => {
    const cleaned = String(role || '').toLowerCase().trim().replace(/[\s-]+/g, '_');
    return cleaned === 'cordinator' ? 'coordinator' : cleaned;
};

const ProtectedRoute = ({ children, allowedRoles = [], requiredPermission = null }) => {
    const authRole = useSelector((state) => state.auth?.role || state.auth?.user?.role);
    const userRole = normalizeRole(authRole || localStorage.getItem('role'));
    const normalizedAllowed = allowedRoles.map(normalizeRole);
    const { hasPermission } = usePermissions();
    
    // If no role is found, redirect to login
    if (!userRole) {
        return <Navigate to="/login" replace />;
    }
    
    // If specific roles are required and user doesn't have permission
    if (normalizedAllowed.length > 0 && !normalizedAllowed.includes(userRole)) {
        return <Navigate to="/unauthorized" replace />;
    }

    if (
        requiredPermission?.feature &&
        userRole !== 'superadmin' &&
        !hasPermission(requiredPermission.feature, requiredPermission.access || 'read')
    ) {
        return <Navigate to="/unauthorized" replace />;
    }
    
    return children;
};

export default ProtectedRoute;