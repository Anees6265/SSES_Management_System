import axios from "axios";
import CryptoJS from "crypto-js";
import { API_BASE_URL } from "../config/apiConfig";
import { triggerTwoFactorResetLogout } from "../utils/twoFactorResetEvent";

const twoFactorAxios = axios.create();
twoFactorAxios.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401 && err?.response?.data?.error === "TWO_FACTOR_RESET") {
      triggerTwoFactorResetLogout(err.response.data.message, false);
    }
    return Promise.reject(err);
  }
);

const SECRET_KEY = import.meta.env.VITE_APP_SECRET_KEY || "ITEG@123";

const decrypt = (encrypted) => {
  try {
    if (!encrypted || typeof encrypted !== "string") return null;
    if (encrypted.split(".").length === 3) return encrypted;
    const bytes = CryptoJS.AES.decrypt(encrypted, SECRET_KEY);
    return bytes.toString(CryptoJS.enc.Utf8) || encrypted;
  } catch {
    return encrypted || null;
  }
};

export const getActiveAuthToken = () => {
  const isStudentPortal =
    localStorage.getItem("role") === "student" ||
    (!localStorage.getItem("token") && !!localStorage.getItem("studentToken"));
  const raw = isStudentPortal
    ? localStorage.getItem("studentToken") || localStorage.getItem("token")
    : localStorage.getItem("token") || localStorage.getItem("studentToken");
  return decrypt(raw);
};

const authHeaders = (token) => ({
  Authorization: `Bearer ${token || getActiveAuthToken()}`,
  "Content-Type": "application/json",
});

export const getTwoFactorStatus = async () => {
  const res = await twoFactorAxios.get(`${API_BASE_URL}/2fa/status`, { headers: authHeaders() });
  return res.data;
};

export const setupTwoFactor = async (password) => {
  const res = await twoFactorAxios.post(`${API_BASE_URL}/2fa/setup`, { password }, { headers: authHeaders() });
  return res.data;
};

export const enableTwoFactor = async (code) => {
  const res = await twoFactorAxios.post(`${API_BASE_URL}/2fa/enable`, { code }, { headers: authHeaders() });
  return res.data;
};

export const regenerateBackupCodes = async (password, code) => {
  const res = await twoFactorAxios.post(`${API_BASE_URL}/2fa/backup-codes`, { password, code }, { headers: authHeaders() });
  return res.data;
};

export const loginWithTwoFactor = async (tempToken, body) => {
  const res = await axios.post(`${API_BASE_URL}/login/2fa`, body, { headers: authHeaders(tempToken) });
  return res.data;
};

export const startLoginTwoFactorSetup = async (setupToken) => {
  const res = await axios.post(`${API_BASE_URL}/login/2fa/setup`, {}, { headers: authHeaders(setupToken) });
  return res.data;
};

export const enableLoginTwoFactor = async (setupToken, code) => {
  const res = await axios.post(`${API_BASE_URL}/login/2fa/enable`, { code }, { headers: authHeaders(setupToken) });
  return res.data;
};

export const adminResetUserTwoFactor = async (userId) => {
  const res = await twoFactorAxios.post(`${API_BASE_URL}/2fa/admin/users/${userId}/reset`, {}, { headers: authHeaders() });
  return res.data;
};

export const adminResetStudentTwoFactor = async (studentId) => {
  const res = await twoFactorAxios.post(`${API_BASE_URL}/2fa/admin/students/${studentId}/reset`, {}, { headers: authHeaders() });
  return res.data;
};
