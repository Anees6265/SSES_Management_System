import axios from "axios";
import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { API_BASE_URL } from "../config/apiConfig";
import { getActiveAuthToken } from "./twoFactorApi";

export const HAS_PASSKEY_KEY = "hasWebPasskey";
export const PASSKEY_CRED_ID_KEY = "webPasskeyCredentialId";

const authHeaders = (explicitToken) => ({
  Authorization: `Bearer ${explicitToken || getActiveAuthToken()}`,
  "Content-Type": "application/json",
});

export const supportsWebPasskey = () => {
  try {
    return browserSupportsWebAuthn();
  } catch {
    return false;
  }
};

export const getLocalWebPasskeyId = () => localStorage.getItem(PASSKEY_CRED_ID_KEY) || "";

export const hasLocalWebPasskey = () =>
  localStorage.getItem(HAS_PASSKEY_KEY) === "1" && getLocalWebPasskeyId().length > 0;

export const markLocalWebPasskey = (enabled, credentialId = "") => {
  if (enabled) {
    localStorage.setItem(HAS_PASSKEY_KEY, "1");
    if (credentialId) {
      localStorage.setItem(PASSKEY_CRED_ID_KEY, credentialId);
    }
  } else {
    localStorage.removeItem(HAS_PASSKEY_KEY);
    localStorage.removeItem(PASSKEY_CRED_ID_KEY);
  }
};

const getReadableDeviceName = () => {
  const ua = navigator.userAgent || "";
  let browser = "Browser";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("Chrome/")) browser = "Chrome";
  else if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Safari/")) browser = "Safari";

  let os = "Device";
  if (ua.includes("Mac OS X")) os = "macOS";
  else if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Linux")) os = "Linux";

  return `${browser} on ${os}`;
};

export const registerWebPasskey = async (deviceName, explicitToken, reauth = null) => {
  const optRes = await axios.post(
    `${API_BASE_URL}/passkey/web/register/options`,
    reauth ? { password: reauth.password, ...(reauth.code ? { code: reauth.code } : {}) } : {},
    { headers: authHeaders(explicitToken) }
  );
  const credential = await startRegistration({ optionsJSON: optRes.data });
  const verifyRes = await axios.post(
    `${API_BASE_URL}/passkey/web/register/verify`,
    {
      response: credential,
      deviceName: deviceName || getReadableDeviceName(),
    },
    { headers: authHeaders(explicitToken) }
  );
  markLocalWebPasskey(true, verifyRes.data?.credentialId || credential?.id || "");
  return verifyRes.data;
};

export const loginWithWebPasskey = async (email) => {
  const credId = getLocalWebPasskeyId();
  let optRes;
  try {
    optRes = await axios.post(
      `${API_BASE_URL}/passkey/web/login/options`,
      {
        ...(credId ? { credentialId: credId } : {}),
        ...(email ? { email } : {}),
      },
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    if (err?.response?.data?.error === "PASSKEY_NOT_FOUND") {
      markLocalWebPasskey(false);
    }
    throw err;
  }

  const assertion = await startAuthentication({ optionsJSON: optRes.data });
  const verifyRes = await axios.post(
    `${API_BASE_URL}/passkey/web/login/verify`,
    { response: assertion },
    { headers: { "Content-Type": "application/json" } }
  );
  markLocalWebPasskey(true, assertion?.id || credId);
  return verifyRes.data;
};

export const getUserPasskeys = async (explicitToken) => {
  const res = await axios.get(`${API_BASE_URL}/passkey/list`, {
    headers: authHeaders(explicitToken),
  });
  return res.data?.passkeys || [];
};

export const revokeUserPasskey = async (id) => {
  const res = await axios.delete(`${API_BASE_URL}/passkey/${id}`, { headers: authHeaders() });
  return res.data;
};
