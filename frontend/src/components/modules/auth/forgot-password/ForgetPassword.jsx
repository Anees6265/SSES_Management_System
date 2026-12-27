import { useState } from "react";
import { Link } from "react-router-dom";
import { useForgetPasswordMutation } from "../../../../redux/api/authApi";
import logo from "../../../../assets/images/logo-ssism.png";
import bg from "../../../../assets/images/forgetBg.png";
import { FiMail, FiArrowLeft, FiCheckCircle } from "react-icons/fi";
import { toast } from "react-toastify";

export default function ForgetPassword() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [forgetPassword, { isLoading, isSuccess, isError, error }] = useForgetPasswordMutation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      toast.error("Please enter your registered email address.");
      return;
    }

    try {
      const res = await forgetPassword({ email: cleanEmail }).unwrap();
      toast.success(res?.message || "Password reset link sent to your email!");
      setSubmitted(true);
    } catch (err) {
      console.error("Forgot password error:", err);
      toast.error(err?.data?.message || err?.message || "Failed to send reset link.");
    }
  };

  return (
    <div
      style={{
        colorScheme: "only light",
        backgroundImage: `url(${bg})`,
        backgroundPosition: "center",
        backgroundSize: "cover",
      }}
      className="min-h-[100dvh] w-full relative flex flex-col justify-center items-center overflow-hidden p-4 sm:p-6 bg-[#f8fafc] font-sans"
    >
      {/* Subtle light abstract circles & soft glows behind the card */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 20% 20%, rgba(251, 146, 60, 0.12) 0%, transparent 45%), radial-gradient(circle at 82% 78%, rgba(245, 158, 11, 0.12) 0%, transparent 45%), radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.55) 0%, transparent 70%)",
          }}
        />
        {/* Soft white/frosted concentric circles */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] sm:w-[680px] sm:h-[680px] rounded-full border border-white/80 bg-white/25 shadow-[inset_0_0_60px_rgba(255,255,255,0.65)]" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[760px] h-[760px] sm:w-[920px] sm:h-[920px] rounded-full border border-orange-200/35 bg-white/10" />
        {/* Floating soft orbs */}
        <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-orange-200/30 blur-3xl" />
        <div className="absolute -bottom-28 -right-24 w-96 h-96 rounded-full bg-amber-200/30 blur-3xl" />
        <div className="absolute top-20 right-[14%] w-24 h-24 rounded-full bg-white/70 border border-orange-100/70 shadow-sm" />
        <div className="absolute bottom-24 left-[12%] w-16 h-16 rounded-full bg-white/65 border border-orange-100/60 shadow-sm" />
      </div>

      {/* Centered Card */}
      <div className="relative z-10 bg-white/95 backdrop-blur-md p-7 sm:p-10 rounded-3xl shadow-[0_18px_50px_rgba(15,23,42,0.08)] w-full max-w-[400px] border border-gray-100/90 overflow-hidden">
        {/* Top Accent Strip */}
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#E67E22] via-amber-400 to-[#D35400]" />

        <div className={`flex flex-col items-center pt-1 ${submitted && isSuccess ? "mb-4" : "mb-6"}`}>
          <img src={logo} alt="SSISM Logo" className={`${submitted && isSuccess ? "h-12 sm:h-14 mb-2" : "h-14 sm:h-16 mb-3"} w-auto object-contain`} />
          {!(submitted && isSuccess) && (
            <>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
                Forgot Password
              </h2>
              <p className="text-xs text-slate-500 text-center mt-1.5 leading-relaxed max-w-xs">
                Enter your registered institutional email to receive a password reset link
              </p>
            </>
          )}
        </div>

        {submitted && isSuccess ? (
          <div className="space-y-4 text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="w-11 h-11 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto border border-emerald-200 shadow-2xs">
              <FiCheckCircle size={22} />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-slate-800">
                Email Sent Successfully!
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                We have sent a password reset link to:
                <br />
                <span className="font-semibold text-slate-900 bg-orange-50 px-2.5 py-1 rounded-lg text-xs border border-orange-200/80 inline-block mt-1.5 break-all">
                  {email}
                </span>
              </p>
              <p className="text-[11px] text-slate-400 pt-1 leading-relaxed max-w-[290px] mx-auto">
                Check your inbox (or spam folder) and click <strong>Reset Password</strong>. The link is valid for 15 minutes.
              </p>
            </div>

            <div className="pt-1 flex flex-col gap-2">
              <Link
                to="/login"
                className="w-full bg-gradient-to-r from-[#E67E22] to-[#D35400] hover:from-[#D35400] hover:to-[#BA4A00] text-white py-2.5 rounded-xl text-xs font-bold transition shadow-sm hover:shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <FiArrowLeft size={14} /> Back to Login
              </Link>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="text-xs font-semibold text-slate-500 hover:text-[#E67E22] transition cursor-pointer pt-1"
              >
                Didn&apos;t receive email? Try another email
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <input
                type="email"
                id="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="peer h-12 w-full border border-slate-300 rounded-xl px-4 py-2 text-sm text-slate-800 bg-white focus:outline-none focus:border-[#E67E22] focus:ring-2 focus:ring-orange-500/20 transition-all duration-200"
                placeholder=" "
              />
              <label
                htmlFor="email"
                className={`absolute left-3.5 bg-white px-1.5 transition-all duration-200 pointer-events-none ${
                  email
                    ? "text-[11px] -top-2.5 text-[#E67E22] font-bold"
                    : "text-sm text-slate-400 top-3 peer-focus:text-[11px] peer-focus:-top-2.5 peer-focus:text-[#E67E22] peer-focus:font-bold"
                }`}
              >
                Email Address
              </label>
            </div>

            {isError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs text-center font-medium">
                {error?.data?.message || error?.message || "Failed to send reset email. Please try again."}
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-[#E67E22] to-[#D35400] hover:from-[#D35400] hover:to-[#BA4A00] active:scale-[0.99] text-white py-3 rounded-xl font-bold text-sm transition shadow-sm hover:shadow-md cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Sending Email...</span>
                </>
              ) : (
                <>
                  <FiMail size={16} />
                  <span>Get Reset Link</span>
                </>
              )}
            </button>

            <div className="text-center pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#E67E22] transition"
              >
                <FiArrowLeft size={14} /> Back to Login
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
