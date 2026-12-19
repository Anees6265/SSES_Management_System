import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useGetCurrentUserQuery } from '../redux/api/authApi';
import { setPermissions, setUser } from '../redux/auth/authSlice';

const PermissionContext = createContext();

const PERMISSION_SYNC_INTERVAL_MS = 10000;
const MIN_REFETCH_GAP_MS = 1500;
const PERMISSION_SYNC_CHANNEL = 'sses_permission_sync';
const PERMISSION_SYNC_STORAGE_KEY = 'sses_permission_sync_tick';

const PERMISSION_ALIASES = {
  Page_PlacementDashboard: ['Page_Placement'],
  Page_PlacementDrives: ['Page_Placement'],
  Page_ResumeSharing: ['Page_Placement'],
  Page_PlacementRecords: ['Page_Placement'],
  Page_PlacementCandidates: ['Page_Placement'],
  Page_Students: ['Page_Admission'],
  Page_Admission: ['Page_Students'],
  Page_Levels: ['Page_LevelWiseManagement'],
  Page_LevelWiseManagement: ['Page_Levels'],
  Page_CurriculumManagement: ['Page_Syllabus'],
  Page_Syllabus: ['Page_CurriculumManagement'],
  Page_DummyStudents: ['Page_StudentPermission'],
  Page_StudentPermission: ['Page_DummyStudents'],
};

const normalizeRole = (role) => {
  const cleaned = String(role || '').toLowerCase().trim().replace(/[\s-]+/g, '_');
  return cleaned === 'cordinator' ? 'coordinator' : cleaned;
};

const buildUserSyncSignature = (userObj) => {
  if (!userObj) return '';
  const sortedPerms = Array.isArray(userObj.permissions)
    ? [...userObj.permissions]
        .filter((p) => p && p.feature)
        .map((p) => ({
          feature: p.feature,
          access: Array.isArray(p.access) ? [...p.access].sort() : [],
        }))
        .sort((a, b) => a.feature.localeCompare(b.feature))
    : [];

  return JSON.stringify({
    id: String(userObj._id || userObj.id || ''),
    role: normalizeRole(userObj.role),
    isActive: userObj.isActive !== false,
    department: userObj.department || '',
    departmentId: String(userObj.departmentId?._id || userObj.departmentId || ''),
    permissions: sortedPerms,
  });
};

export const usePermissions = () => {
  const context = useContext(PermissionContext);
  if (!context) {
    throw new Error('usePermissions must be used within a PermissionProvider');
  }
  return context;
};

export const PermissionProvider = ({ children }) => {
  const dispatch = useDispatch();
  const { user, permissions: storePermissions, token, isAuthenticated } = useSelector(
    (state) => state.auth
  );
  const [userPermissions, setUserPermissions] = useState(() => storePermissions || []);
  const lastSignatureRef = useRef('');
  const lastRefetchAtRef = useRef(0);

  const hasAuthSession = Boolean(user?.id || user?._id || token || isAuthenticated);

  const { data: currentUserData, refetch } = useGetCurrentUserQuery(undefined, {
    skip: !hasAuthSession,
    pollingInterval: hasAuthSession ? PERMISSION_SYNC_INTERVAL_MS : 0,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });

  const triggerSyncRefetch = useCallback(
    (force = false) => {
      if (!hasAuthSession || typeof refetch !== 'function') return;
      const now = Date.now();
      if (!force && now - lastRefetchAtRef.current < MIN_REFETCH_GAP_MS) return;
      lastRefetchAtRef.current = now;
      refetch();
    },
    [hasAuthSession, refetch]
  );

  // Sync Redux + local context state whenever server /user/me reflects any change
  useEffect(() => {
    const serverUser = currentUserData?.user;
    if (!serverUser) return;

    const nextSignature = buildUserSyncSignature(serverUser);
    if (nextSignature === lastSignatureRef.current) return;
    lastSignatureRef.current = nextSignature;

    const nextPerms = Array.isArray(serverUser.permissions) ? serverUser.permissions : [];
    setUserPermissions(nextPerms);
    dispatch(setUser(serverUser));
    dispatch(setPermissions(nextPerms));
  }, [currentUserData, dispatch]);

  // Refetch live permissions immediately on tab switch, window focus, cross-tab updates, or 403 responses
  useEffect(() => {
    if (!hasAuthSession || typeof window === 'undefined') return;

    const handleFocus = () => triggerSyncRefetch(false);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerSyncRefetch(false);
      }
    };
    const handlePermissionsDirty = () => triggerSyncRefetch(true);
    const handleStorage = (event) => {
      if (event.key === PERMISSION_SYNC_STORAGE_KEY) {
        triggerSyncRefetch(true);
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('sses:permissions-dirty', handlePermissionsDirty);
    window.addEventListener('storage', handleStorage);

    let channel = null;
    if (typeof window.BroadcastChannel === 'function') {
      try {
        channel = new window.BroadcastChannel(PERMISSION_SYNC_CHANNEL);
        channel.onmessage = () => triggerSyncRefetch(true);
      } catch (_) {}
    }

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('sses:permissions-dirty', handlePermissionsDirty);
      window.removeEventListener('storage', handleStorage);
      if (channel) {
        try {
          channel.close();
        } catch (_) {}
      }
    };
  }, [hasAuthSession, triggerSyncRefetch]);

  const effectiveRole = normalizeRole(user?.role || localStorage.getItem('role'));
  const activePerms = Array.isArray(storePermissions) ? storePermissions : userPermissions;

  const hasPermission = (feature, access = 'read') => {
    if (effectiveRole === 'superadmin') return true;

    if (['hod', 'faculty', 'placement_officer', 'coordinator'].includes(effectiveRole)) {
      if (['Page_UserManagement', 'Tab_Users', 'Tab_RolesAndPermissions'].includes(feature) && access === 'read') {
        return true;
      }
      if (feature === 'Button_ManagePermissions') {
        return ['read', 'update'].includes(access);
      }
    }

    if (!activePerms || activePerms.length === 0) {
      return false;
    }

    const permission = activePerms.find((p) => p && p.feature === feature);
    if (permission && Array.isArray(permission.access) && permission.access.includes(access)) {
      return true;
    }

    const aliases = PERMISSION_ALIASES[feature];
    if (aliases) {
      for (const alias of aliases) {
        const aliasPerm = activePerms.find((p) => p && p.feature === alias);
        if (aliasPerm && Array.isArray(aliasPerm.access) && aliasPerm.access.includes(access)) {
          return true;
        }
      }
    }

    return false;
  };

  const hasAnyPermission = (features, access = 'read') => {
    return features.some((feature) => hasPermission(feature, access));
  };

  const getUserRole = () => {
    return user?.role || 'guest';
  };

  const value = {
    userPermissions: activePerms,
    hasPermission,
    hasAnyPermission,
    getUserRole,
    refreshPermissions: () => triggerSyncRefetch(true),
    isLoading: !currentUserData && hasAuthSession,
  };

  return (
    <PermissionContext.Provider value={value}>
      {children}
    </PermissionContext.Provider>
  );
};

export default PermissionContext;
