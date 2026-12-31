import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useDispatch } from "react-redux";
import CryptoJS from "crypto-js";
import { useLoginMutation, useStudentLoginMutation } from "../../../../redux/api/authApi";
import { setCredentials } from "../../../../redux/auth/authSlice";
import { initClientIp } from "../../../../utils/clientIpHelper";
import Loader from "../../../shared/loader/Loader";
import { toast } from "react-toastify";
import { Eye, EyeOff, Check, Fingerprint } from "lucide-react";
import SecurityHelmet from "../../../shared/SecurityHelmet";
import { resetStudentPortalTheme } from "../../../../utils/studentTheme";
import TwoFactorLoginStep from "../../../shared/twoFactor/TwoFactorLoginStep";
import TwoFactorSetupStep from "../../../shared/twoFactor/TwoFactorSetupStep";
import StudentSplashScreen from "../../../student-portal/splash/StudentSplashScreen";
import {
  getLocalWebPasskeyId,
  getUserPasskeys,
  hasLocalWebPasskey,
  loginWithWebPasskey,
  registerWebPasskey,
  supportsWebPasskey,
} from "../../../../services/passkeyApi";

import logo from "../../../../assets/images/logo-ssism.png";
import singajiBg from "../../../../assets/images/singaji_building.jpg";

const secretKey = "ITEG@123";
const encrypt = (data) => CryptoJS.AES.encrypt(data, secretKey).toString();

const jwtDecodeSafe = (token) => {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

const STAFF_ROLES = [
  "superadmin",
  "admin",
  "faculty",
  "hod",
  "placement_officer",
  "coordinator",
  "cordinator",
];

const LoginPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === "undefined") return false;
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    const hasAuth =
      Boolean(localStorage.getItem("token")) ||
      Boolean(localStorage.getItem("studentToken") && localStorage.getItem("role") === "student");
    return isMobile && !hasAuth;
  });

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loginNotice, setLoginNotice] = useState("");
  const [fieldErrors, setFieldErrors] = useState({ email: "", password: "" });

  const webAuthnSupported = supportsWebPasskey();
  const [hasPasskey, setHasPasskey] = useState(webAuthnSupported && hasLocalWebPasskey());
  const [tempToken, setTempToken] = useState(null);
  const [setupToken, setSetupToken] = useState(null);
  const [pendingPasskeyOffer, setPendingPasskeyOffer] = useState(null);
  const [passkeyLoading, setPasskeyLoading] = useState(false);

  const [login, { isLoading: isAdminLoading }] = useLoginMutation();
  const [studentLogin, { isLoading: isStudentLoading }] = useStudentLoginMutation();

  const isLoading = isAdminLoading || isStudentLoading || passkeyLoading;

  useEffect(() => {
    resetStudentPortalTheme();
    initClientIp();
    const token = localStorage.getItem("token");
    const studentToken = localStorage.getItem("studentToken");
    const role = localStorage.getItem("role");

    if (studentToken && role === "student") {
      navigate("/student-portal/dashboard", { replace: true });
    } else if (token) {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  const completeLogin = useCallback(
    async (response, fallbackEmail = "") => {
      localStorage.removeItem("token");
      localStorage.removeItem("refreshToken");
      localStorage.removeItem("studentToken");
      localStorage.removeItem("studentRefreshToken");
      localStorage.removeItem("user");
      localStorage.removeItem("studentData");
      localStorage.removeItem("role");
      localStorage.removeItem("positionRole");

      const isStudentResponse = Boolean(response.isStudent || response.role === "student");
      const userRole = (response.role || response.user?.role || (isStudentResponse ? "student" : ""))
        .toLowerCase()
        .trim()
        .replace(/[\s-]+/g, "_");
      const isStaff = STAFF_ROLES.includes(userRole);

      try {
        sessionStorage.clear();
      } catch {
        // ignore storage errors
      }

      if (isStaff && !isStudentResponse) {
        const decoded = response.token ? jwtDecodeSafe(response.token) : null;
        const userData = {
          ...(decoded || {}),
          ...response.user,
          department: ["superadmin", "admin"].includes(response.user?.role?.toLowerCase())
            ? "SSISM"
            : response.user?.department,
        };
        localStorage.setItem("token", encrypt(response.token));
        if (response.refreshToken) {
          localStorage.setItem("refreshToken", encrypt(response.refreshToken));
        }
        localStorage.setItem("user", JSON.stringify(userData));
        localStorage.setItem("role", userData.role);
        localStorage.setItem("positionRole", userData.positionRole || userData.position || "admin");

        dispatch(setCredentials({ token: response.token, user: userData, role: userData.role }));
        toast.success("Login successful!");
        navigate("/", { replace: true });
      } else {
        const studentObj = response.student ||
          response.user || {
            email: fallbackEmail,
            role: "student",
            firstName: "Student",
          };
        const studentToken = response.studentToken || response.token;
        const studentRefreshToken = response.studentRefreshToken || response.refreshToken;

        localStorage.setItem("studentToken", encrypt(studentToken));
        if (studentRefreshToken) {
          localStorage.setItem("studentRefreshToken", encrypt(studentRefreshToken));
        }
        localStorage.setItem("studentData", JSON.stringify(studentObj));
        localStorage.setItem("user", JSON.stringify(studentObj));
        localStorage.setItem("role", "student");

        toast.success(`Welcome, ${studentObj.firstName || studentObj.name || "Student"}!`);
        navigate("/student-portal/dashboard", { replace: true });
      }
    },
    [dispatch, navigate]
  );

  const completeOrOfferPasskey = useCallback(
    async (data, fallbackEmail = "") => {
      if (webAuthnSupported) {
        const explicitToken = data?.studentToken || data?.token;
        const localCredId = getLocalWebPasskeyId();
        let needsOffer = !hasLocalWebPasskey();

        if (explicitToken) {
          try {
            const passkeys = await getUserPasskeys(explicitToken);
            const webPasskeys = passkeys.filter((p) => p.platform === "web");
            const hasMatchingLocal =
              Boolean(localCredId) &&
              webPasskeys.some((p) => p.credentialId === localCredId);
            needsOffer = webPasskeys.length === 0 || !hasMatchingLocal;
          } catch {
            needsOffer = !hasLocalWebPasskey();
          }
        }

        if (needsOffer) {
          setTempToken(null);
          setSetupToken(null);
          setPendingPasskeyOffer({ loginData: data, email: fallbackEmail });
          return;
        }
      }
      await completeLogin(data, fallbackEmail);
    },
    [completeLogin, webAuthnSupported]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoginNotice("");
    setFieldErrors({ email: "", password: "" });

    const rawEmail = (formData.email || "").trim();
    const inputEmail = rawEmail.toLowerCase();
    const inputPassword = formData.password || "";

    const nextErrors = { email: "", password: "" };
    if (!rawEmail) nextErrors.email = "Please Enter Email";
    if (!inputPassword.trim()) nextErrors.password = "Please Enter Password";
    if (nextErrors.email || nextErrors.password) {
      setFieldErrors(nextErrors);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inputEmail)) {
      setFieldErrors({ email: "Invalid Email Format*", password: "" });
      return;
    }

    if (!/^[a-zA-Z0-9._%+-]+@ssism\.org$/i.test(inputEmail)) {
      setLoginError("Please enter your official @ssism.org email address.");
      return;
    }

    try {
      let response;
      try {
        response = await login({ email: inputEmail, password: inputPassword }).unwrap();
      } catch (err) {
        if (err?.status === 429) throw err;
        try {
          response = await studentLogin({
            email: inputEmail,
            prkey: inputEmail,
            password: inputPassword,
          }).unwrap();
        } catch (studentErr) {
          if (studentErr?.status === 429) throw studentErr;
          throw err?.data?.message ? err : studentErr;
        }
      }

      if (response?.twoFactorRequired && response?.tempToken) {
        setFormData((prev) => ({ ...prev, password: "" }));
        setTempToken(response.tempToken);
        return;
      }

      if (response?.twoFactorSetupRequired && response?.setupToken) {
        setFormData((prev) => ({ ...prev, password: "" }));
        setSetupToken(response.setupToken);
        return;
      }

      setFormData((prev) => ({ ...prev, password: "" }));
      await completeOrOfferPasskey(response, inputEmail);
    } catch (error) {
      setLoginError(error?.data?.message || error?.message || "Invalid email or password.");
    }
  };

  const handlePasskeyLogin = async () => {
    if (passkeyLoading) return;
    setPasskeyLoading(true);
    setLoginError("");
    setLoginNotice("");
    try {
      const data = await loginWithWebPasskey(formData.email.trim().toLowerCase() || undefined);
      setPasskeyLoading(false);
      if (data?.twoFactorSetupRequired && data?.setupToken) {
        setSetupToken(data.setupToken);
        return;
      }
      await completeLogin(data, formData.email.trim().toLowerCase());
    } catch (err) {
      setPasskeyLoading(false);
      setHasPasskey(webAuthnSupported && hasLocalWebPasskey());
      const msg =
        err?.response?.data?.message ||
        (err?.name === "NotAllowedError"
          ? "Passkey prompt was cancelled or timed out."
          : "Passkey login failed. Please sign in with Email & Password.");
      setLoginNotice(msg);
    }
  };

  const handleEnablePasskeyNow = async () => {
    if (!pendingPasskeyOffer || passkeyLoading) return;
    setPasskeyLoading(true);
    const { loginData, email } = pendingPasskeyOffer;
    const explicitToken = loginData.studentToken || loginData.token;
    try {
      await registerWebPasskey(undefined, explicitToken);
      setHasPasskey(true);
      toast.success("Passkey enabled for this device!");
    } catch (err) {
      const msg =
        err?.name === "InvalidStateError"
          ? "This device already has a passkey for your account."
          : err?.response?.data?.message ||
            "Could not register passkey right now. You can add it later in Settings.";
      toast.warn(msg);
    } finally {
      setPasskeyLoading(false);
      setPendingPasskeyOffer(null);
      await completeLogin(loginData, email);
    }
  };

  const handleSkipPasskeyOffer = async () => {
    if (!pendingPasskeyOffer || passkeyLoading) return;
    const { loginData, email } = pendingPasskeyOffer;
    setPendingPasskeyOffer(null);
    await completeLogin(loginData, email);
  };

  const renderCardBody = () => {
    if (tempToken) {
      return (
        <TwoFactorLoginStep
          tempToken={tempToken}
          onAuthenticated={(data) => completeOrOfferPasskey(data, formData.email.trim().toLowerCase())}
          onBack={(message) => {
            setTempToken(null);
            setLoginNotice(message || "");
          }}
        />
      );
    }

    if (pendingPasskeyOffer) {
      return (
        <div className="text-center space-y-3.5 py-2">
          <div className="w-14 h-14 rounded-2xl bg-orange-50 text-[#E67E22] flex items-center justify-center mx-auto">
            <Fingerprint size={32} />
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-slate-800">Enable Passkey?</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Next time your session expires, sign in directly with Touch ID, Face ID, or device PIN.
            </p>
          </div>
          <button
            type="button"
            disabled={isLoading}
            onClick={handleEnablePasskeyNow}
            className="w-full bg-[#E67E22] hover:bg-[#D35400] text-white font-semibold py-2.5 px-4 rounded-lg shadow-sm transition duration-200 text-sm disabled:opacity-60 cursor-pointer"
          >
            {passkeyLoading ? "Enabling..." : "Enable Passkey"}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={handleSkipPasskeyOffer}
            className="text-xs font-semibold text-slate-500 hover:text-slate-700 transition cursor-pointer"
          >
            Skip for now
          </button>
        </div>
      );
    }

    return (
      <>
        {setupToken && (
          <TwoFactorSetupStep
            setupToken={setupToken}
            onAuthenticated={(data) => completeOrOfferPasskey(data, formData.email.trim().toLowerCase())}
            onBack={() => setSetupToken(null)}
          />
        )}

        <h2 className="text-xl sm:text-2xl font-bold text-slate-800 text-center mb-4">Login</h2>

        {loginNotice && (
          <div className="mb-3.5 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium text-center">
            {loginNotice}
          </div>
        )}

        {loginError && (
          <div className="mb-3.5 p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium text-center">
            {loginError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5 text-left">
          <div>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => {
                setFormData((prev) => ({ ...prev, email: e.target.value }));
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: "" }));
              }}
              placeholder="name@ssism.org"
              disabled={isLoading || !!setupToken}
              autoComplete="email"
              className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition"
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={formData.password}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, password: e.target.value }));
                  if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: "" }));
                }}
                placeholder="Password"
                disabled={isLoading || !!setupToken}
                autoComplete="current-password"
                className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 pr-10 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs font-medium text-red-600">{fieldErrors.password}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading || !!setupToken}
            className="w-full bg-[#E67E22] hover:bg-[#D35400] text-white font-semibold py-2.5 px-4 rounded-lg shadow-sm hover:shadow transition duration-200 text-sm tracking-wide mt-2 disabled:opacity-60 cursor-pointer"
          >
            {isAdminLoading || isStudentLoading ? "Signing in..." : "Sign In"}
          </button>

          {hasPasskey ? (
            <button
              type="button"
              disabled={isLoading || !!setupToken}
              onClick={handlePasskeyLogin}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[#E67E22] text-[#E67E22] hover:bg-orange-50 font-semibold text-sm transition cursor-pointer disabled:opacity-60"
            >
              <Fingerprint size={17} />
              <span>{passkeyLoading ? "Verifying..." : "Sign in with Passkey"}</span>
            </button>
          ) : webAuthnSupported ? (
            <button
              type="button"
              disabled={isLoading || !!setupToken}
              onClick={() => {
                if (formData.email.trim() && formData.password) {
                  handleSubmit({ preventDefault: () => {} });
                } else {
                  setLoginNotice("Enter your Email & Password above and submit to add a Passkey on this device.");
                }
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[#E67E22] text-[#E67E22] hover:bg-orange-50 font-semibold text-sm transition cursor-pointer disabled:opacity-60"
            >
              <Fingerprint size={17} />
              <span>Add Passkey</span>
            </button>
          ) : null}
        </form>

        <div className="flex items-center justify-end mt-4 text-xs font-medium">
          <Link to="/forget-password" className="text-[#E67E22] hover:text-[#D35400] transition">
            Forgot password
          </Link>
        </div>
      </>
    );
  };

  return (
    <div
      style={{ colorScheme: "only light" }}
      className="min-h-[100dvh] w-full relative flex flex-col justify-between overflow-x-hidden font-sans bg-white text-slate-900 selection:bg-orange-500 selection:text-white"
    >
      <SecurityHelmet title="Login" />
      {showSplash && <StudentSplashScreen onFinish={() => setShowSplash(false)} />}
      {isLoading && <Loader />}

      {/* ── Background ── */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div
          className="absolute inset-x-0 bottom-0 h-[75%] sm:h-[80%] lg:h-[82%] bg-no-repeat bg-cover"
          style={{
            backgroundImage: `url(${singajiBg})`,
            backgroundPosition: "center 38%",
            backgroundSize: "cover",
            opacity: 0.88,
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, #FFFFFF 0%, #FFFFFF 26%, rgba(255, 255, 255, 0.86) 42%, rgba(255, 255, 255, 0.40) 58%, rgba(255, 255, 255, 0.10) 76%, transparent 100%)",
          }}
        />
      </div>

      {/* ── Top Header ── */}
      <header className="relative z-10 w-full px-6 sm:px-12 lg:px-16 py-3.5 sm:py-4 flex items-center justify-between bg-white/95 backdrop-blur-sm border-b border-gray-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Sant Singaji Logo" className="h-10 w-10 sm:h-11 sm:w-11 object-contain" />
          <div className="flex flex-col">
            <span className="text-xs sm:text-[13px] font-black text-slate-800 tracking-wider uppercase leading-tight">
              SANT SINGAJI
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold text-slate-500 tracking-widest uppercase leading-tight">
              EDUCATIONAL SOCIETY
            </span>
          </div>
        </div>
      </header>

      {/* ── Main Hero Section ── */}
      <main className="relative z-10 flex-1 flex flex-col lg:flex-row items-center justify-center lg:justify-between px-4 sm:px-8 lg:px-20 py-4 sm:py-6 lg:py-8 gap-8 lg:gap-12 w-full">
        <div className="hidden lg:flex flex-col max-w-xl text-left">
          <p className="text-[#E67E22] font-bold text-sm sm:text-base tracking-wide uppercase mb-1">
            Empowering Rural Youth
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-tight drop-shadow-xs">
            SANT SINGAJI EDUCATIONAL SOCIETY
          </h1>

          <div className="mt-5 p-5 sm:p-6 rounded-2xl bg-white/85 backdrop-blur-md border border-white/90 shadow-[0_4px_24px_rgba(0,0,0,0.05)] max-w-lg space-y-4">
            <p className="text-slate-800 text-sm sm:text-[15px] leading-relaxed font-medium">
              A comprehensive digital institutional portal to streamline academic progress, student records,
              curriculum syllabus, and placement analytics for faculty and students.
            </p>

            <div className="pt-3.5 border-t border-slate-200/70 grid grid-cols-2 gap-x-5 gap-y-2.5 text-xs font-semibold text-slate-700 select-none cursor-default">
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                  <Check size={11} strokeWidth={3} />
                </span>
                <span>Academic Portal</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                  <Check size={11} strokeWidth={3} />
                </span>
                <span>Curriculum & Tasks</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                  <Check size={11} strokeWidth={3} />
                </span>
                <span>Placement Cell</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                  <Check size={11} strokeWidth={3} />
                </span>
                <span>Attendance Insights</span>
              </div>
            </div>
          </div>
        </div>

        <div className="w-full max-w-[360px] sm:max-w-[380px] bg-white rounded-2xl shadow-[0_10px_40px_rgba(0,0,0,0.12)] border border-gray-100 p-5 sm:p-7 md:p-8 my-auto">
          <div className="flex justify-center mb-3">
            <img src={logo} alt="SSISM Logo" className="h-12 w-12 sm:h-14 sm:w-14 object-contain" />
          </div>
          {renderCardBody()}
        </div>
      </main>
    </div>
  );
};

export default LoginPage;
