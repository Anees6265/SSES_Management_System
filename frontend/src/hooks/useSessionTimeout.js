import { useState, useEffect, useCallback, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { logout, setCredentials } from '../redux/auth/authSlice';
import CryptoJS from 'crypto-js';
import { jwtDecode } from 'jwt-decode';
import { toast } from 'react-toastify';
import { API_BASE_URL } from '../config/apiConfig';
import { clearAuthStoragePreservingTheme } from '../utils/studentTheme';
import {
  hasLocalWebPasskey,
  loginWithWebPasskey,
  supportsWebPasskey,
} from '../services/passkeyApi';

const secretKey = "ITEG@123";
const SYNC_CHANNEL = "sses_session_sync";
const SYNC_STORAGE_KEY = "sses_session_sync_event";

const decrypt = (text) => {
  if (!text) return null;
  if (typeof text === 'string' && text.split('.').length === 3) {
    return text;
  }
  try {
    const bytes = CryptoJS.AES.decrypt(text, secretKey);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);
    return decrypted || text;
  } catch {
    return text;
  }
};

const encrypt = (text) => CryptoJS.AES.encrypt(text, secretKey).toString();

const getCurrentStoredUserId = () => {
  try {
    const rawUser = localStorage.getItem('user') || localStorage.getItem('studentData');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      const id = parsed?.id || parsed?._id;
      if (id) return String(id);
    }
  } catch {
    // ignore JSON errors
  }
  try {
    const rawToken = localStorage.getItem('token') || localStorage.getItem('studentToken');
    const token = decrypt(rawToken);
    if (token) {
      const payload = jwtDecode(token);
      if (payload?.id) return String(payload.id);
    }
  } catch {
    // ignore decode errors
  }
  return null;
};

const extractAuthUserId = (data) => {
  const direct = data?.user?.id || data?.user?._id || data?.student?.id || data?.student?._id;
  if (direct) return String(direct);
  try {
    const tok = data?.studentToken || data?.token;
    if (tok) {
      const payload = jwtDecode(tok);
      if (payload?.id) return String(payload.id);
    }
  } catch {
    // ignore
  }
  return null;
};

const broadcastSessionEvent = (type, exp = null) => {
  const msg = { type, exp, ts: Date.now() };
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL);
      ch.postMessage(msg);
      ch.close();
    }
  } catch {
    // ignore
  }
  try {
    localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(msg));
  } catch {
    // ignore
  }
};

export const useSessionTimeout = () => {
  const [showModal, setShowModal] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  const [isExtending, setIsExtending] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [hasPasskey, setHasPasskey] = useState(
    () => supportsWebPasskey() && hasLocalWebPasskey()
  );
  const dispatch = useDispatch();

  const handledWarningExpRef = useRef(null);
  const isExtendingRef = useRef(false);

  const applyFreshTokens = useCallback(
    (freshToken, freshRefreshToken, isStudent) => {
      if (isStudent) {
        localStorage.setItem('studentToken', encrypt(freshToken));
        if (freshRefreshToken) localStorage.setItem('studentRefreshToken', encrypt(freshRefreshToken));
      } else {
        localStorage.setItem('token', encrypt(freshToken));
        if (freshRefreshToken) localStorage.setItem('refreshToken', encrypt(freshRefreshToken));
        try {
          dispatch(setCredentials({ token: freshToken, user: jwtDecode(freshToken) }));
        } catch {
          // ignore
        }
      }

      let exp = null;
      try {
        const newPayload = jwtDecode(freshToken);
        exp = newPayload?.exp || null;
        handledWarningExpRef.current = null;
      } catch {
        // ignore
      }

      setShowModal(false);
      setIsExpired(false);
      setErrorMessage('');
      broadcastSessionEvent('SESSION_EXTENDED', exp);
    },
    [dispatch]
  );

  const handleLogout = useCallback(() => {
    broadcastSessionEvent('SESSION_LOGOUT');
    dispatch(logout());
    clearAuthStoragePreservingTheme();
    setShowModal(false);
    setIsExpired(false);
    setErrorMessage('');
    window.location.href = '/login';
  }, [dispatch]);

  const handleBackToWork = useCallback(() => {
    const rawToken = localStorage.getItem('token') || localStorage.getItem('studentToken');
    const token = decrypt(rawToken);
    if (token) {
      try {
        const payload = jwtDecode(token);
        if (payload?.exp) handledWarningExpRef.current = payload.exp;
      } catch {
        // ignore
      }
    }
    setErrorMessage('');
    setShowModal(false);
  }, []);

  const handleContinueWithPasskey = useCallback(async () => {
    if (isExtendingRef.current) return;
    isExtendingRef.current = true;
    setIsExtending(true);
    setErrorMessage('');

    try {
      const currentUserId = getCurrentStoredUserId();
      const data = await loginWithWebPasskey();
      const returnedUserId = extractAuthUserId(data);

      // Prevent switching accounts silently inside an active session
      if (currentUserId && returnedUserId && currentUserId !== returnedUserId) {
        setErrorMessage('That passkey belongs to another account. Please log in again.');
        return;
      }

      const isStudent = Boolean(data?.isStudent || data?.role === 'student' || localStorage.getItem('studentToken'));
      const freshToken = isStudent ? data.studentToken || data.token : data.token;
      const freshRefreshToken = isStudent ? data.studentRefreshToken || data.refreshToken : data.refreshToken;

      if (!freshToken) {
        setErrorMessage('Could not continue your session. Please log in again.');
        return;
      }

      applyFreshTokens(freshToken, freshRefreshToken, isStudent);
      toast.success('Session continued!');
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        (err?.name === 'NotAllowedError'
          ? 'Passkey prompt was cancelled or timed out.'
          : 'Passkey verification failed. Please log in again.');
      setErrorMessage(msg);
      setHasPasskey(supportsWebPasskey() && hasLocalWebPasskey());
    } finally {
      setIsExtending(false);
      isExtendingRef.current = false;
    }
  }, [applyFreshTokens]);

  const handleContinueSession = useCallback(async () => {
    if (isExtendingRef.current) return;
    isExtendingRef.current = true;
    setIsExtending(true);
    setErrorMessage('');

    try {
      const rawToken = localStorage.getItem('token') || localStorage.getItem('studentToken');
      const rawRefreshToken = localStorage.getItem('refreshToken') || localStorage.getItem('studentRefreshToken');
      const isStudent = Boolean(localStorage.getItem('studentToken'));

      const token = decrypt(rawToken);
      const refreshToken = decrypt(rawRefreshToken);

      if (!token) {
        setIsExpired(true);
        setShowModal(true);
        return;
      }

      let freshToken = null;
      let freshRefreshToken = null;

      try {
        const response = await fetch(`${API_BASE_URL}/user/extend-session`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ token, refreshToken }),
        });

        if (response.ok) {
          const data = await response.json();
          freshToken = data.token || data.accessToken;
          freshRefreshToken = data.refreshToken;
        }
      } catch (e) {
        console.warn('Primary extend-session failed, trying fallback:', e.message);
      }

      if (!freshToken && refreshToken) {
        try {
          const refreshResp = await fetch(`${API_BASE_URL}/user/refresh_token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
          });
          if (refreshResp.ok) {
            const rData = await refreshResp.json();
            freshToken = rData.token || rData.accessToken;
            freshRefreshToken = rData.refreshToken;
          }
        } catch (e) {
          console.warn('Fallback refresh_token failed:', e.message);
        }
      }

      if (freshToken) {
        applyFreshTokens(freshToken, freshRefreshToken, isStudent);
        toast.success('Session successfully extended!');
      } else {
        setIsExpired(true);
        setShowModal(true);
        setErrorMessage('Could not extend your session. Please log in again.');
      }
    } catch (err) {
      console.warn('Session extend error:', err.message);
      setIsExpired(true);
      setShowModal(true);
    } finally {
      setIsExtending(false);
      isExtendingRef.current = false;
    }
  }, [applyFreshTokens]);

  useEffect(() => {
    const checkTokenExpiry = () => {
      if (isExtendingRef.current) return;

      setHasPasskey(supportsWebPasskey() && hasLocalWebPasskey());

      const rawToken = localStorage.getItem('token') || localStorage.getItem('studentToken');
      if (!rawToken) return;

      try {
        const decryptedToken = decrypt(rawToken);
        if (!decryptedToken || decryptedToken.split('.').length !== 3) return;

        const payload = jwtDecode(decryptedToken);
        if (!payload || !payload.exp) return;

        const currentTime = Math.floor(Date.now() / 1000);
        const timeUntilExpiry = payload.exp - currentTime;

        if (timeUntilExpiry <= 0) {
          setIsExpired(true);
          setShowModal(true);
          return;
        }

        if (timeUntilExpiry <= 120 && timeUntilExpiry > 0) {
          if (handledWarningExpRef.current !== payload.exp) {
            setIsExpired(false);
            setShowModal(true);
          }
        } else {
          // Token is fresh (e.g. extended in another tab)
          setIsExpired(false);
          setShowModal(false);
          setErrorMessage('');
        }
      } catch (error) {
        console.warn('Session check skipped:', error.message);
      }
    };

    checkTokenExpiry();
    const interval = setInterval(checkTokenExpiry, 10000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkTokenExpiry();
      }
    };

    const handleSyncEvent = (msg) => {
      if (!msg || !msg.type) return;
      if (msg.type === 'SESSION_EXTENDED') {
        handledWarningExpRef.current = null;
        setShowModal(false);
        setIsExpired(false);
        setErrorMessage('');
        // Sync Redux token for staff tabs
        const rawStaff = localStorage.getItem('token');
        const staffToken = decrypt(rawStaff);
        if (staffToken) {
          try {
            dispatch(setCredentials({ token: staffToken, user: jwtDecode(staffToken) }));
          } catch {
            // ignore
          }
        }
      } else if (msg.type === 'SESSION_LOGOUT') {
        setShowModal(false);
        setIsExpired(false);
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    };

    let channel = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(SYNC_CHANNEL);
        channel.onmessage = (ev) => handleSyncEvent(ev.data);
      }
    } catch {
      // ignore
    }

    const handleStorage = (ev) => {
      if (ev.key === SYNC_STORAGE_KEY && ev.newValue) {
        try {
          handleSyncEvent(JSON.parse(ev.newValue));
        } catch {
          // ignore
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', checkTokenExpiry);
    window.addEventListener('storage', handleStorage);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', checkTokenExpiry);
      window.removeEventListener('storage', handleStorage);
      if (channel) {
        try {
          channel.close();
        } catch {
          // ignore
        }
      }
    };
  }, [dispatch]);

  return {
    showModal,
    isExpired,
    hasPasskey,
    isExtending,
    errorMessage,
    handleContinueWithPasskey,
    handleContinueSession,
    handleBackToWork,
    handleLogout,
  };
};
