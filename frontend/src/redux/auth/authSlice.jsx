import { createSlice } from "@reduxjs/toolkit";
import CryptoJS from "crypto-js";

const secretKey = "ITEG@123";

// Decrypt function for local storage
const decrypt = (encrypted) => {
  try {
    if (!encrypted || typeof encrypted !== "string") return null;
    const bytes = CryptoJS.AES.decrypt(encrypted, secretKey);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);
    return decrypted || null;
  } catch (err) {
    console.error("Decryption failed:", err);
    return null;
  }
};

// Function to decode JWT payload
const jwtDecode = (token) => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload);
  } catch (e) {
    console.error("Invalid token:", e);
    return null;
  }
};

const isTokenExpired = (decoded) => {
  if (!decoded || typeof decoded !== "object") return true;
  if (typeof decoded.exp === "number" && decoded.exp * 1000 <= Date.now()) {
    return true;
  }
  return false;
};

const rawInitialToken = decrypt(localStorage.getItem("token"));
const decodedInitialUser = rawInitialToken ? jwtDecode(rawInitialToken) : null;
const initialUser = decodedInitialUser && !isTokenExpired(decodedInitialUser) ? decodedInitialUser : null;
const initialToken = initialUser ? rawInitialToken : null;

const initialState = {
  token: initialToken || null,
  user: initialUser,
  permissions: initialUser?.permissions || [],
  role: initialUser?.role || null,
  isAuthenticated: !!initialUser,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { token, user, role } = action.payload || {};
      const resolvedUser = user || (token ? jwtDecode(token) : null);
      state.token = token || null;
      state.user = resolvedUser;
      state.permissions = resolvedUser?.permissions || state.permissions || [];
      state.role = role || resolvedUser?.role || null;
      state.isAuthenticated = Boolean(resolvedUser || token);
      try {
        if (resolvedUser) {
          localStorage.setItem("user", JSON.stringify(resolvedUser));
        }
        if (typeof window !== "undefined" && window.sessionStorage) {
          sessionStorage.clear();
        }
      } catch (e) {
        console.warn("Error clearing sessionStorage on login:", e);
      }
    },
    setUser: (state, action) => {
      const nextUser = action.payload || null;
      if (!nextUser) return;
      state.user = { ...(state.user || {}), ...nextUser };
      if (nextUser.role) state.role = nextUser.role;
      if (Array.isArray(nextUser.permissions)) {
        state.permissions = nextUser.permissions;
      }
      try {
        localStorage.setItem("user", JSON.stringify(state.user));
        if (nextUser.role) localStorage.setItem("role", nextUser.role);
      } catch (e) {
        console.warn("Error syncing user to localStorage:", e);
      }
    },
    setRole: (state, action) => {
      state.role = action.payload;
    },
    setPermissions: (state, action) => {
      state.permissions = Array.isArray(action.payload) ? action.payload : [];
      if (state.user) {
        state.user = { ...state.user, permissions: state.permissions };
      }
    },
    logout: (state) => {
      state.token = null;
      state.user = null;
      state.permissions = [];
      state.role = null;
      state.isAuthenticated = false;
      try {
        localStorage.removeItem("token");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("role");
        localStorage.clear();
        if (typeof window !== "undefined" && window.sessionStorage) {
          sessionStorage.clear();
        }
      } catch (e) {
        console.warn("Error clearing storage on logout:", e);
      }
    },
  },
});

export const { setCredentials, setUser, setRole, setPermissions, logout } = authSlice.actions;

export default authSlice.reducer;

export const selectCurrentUser = (state) => state.auth.user;
export const selectUserPermissions = (state) => state.auth.permissions;
