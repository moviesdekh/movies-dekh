
"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    window.location.href = "/admin/manage";
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setMessage("Pehle apna email address likho.");
      return;
    }

    setLoading(true);
    setMessage("");

    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: "https://moviesdekh.com/admin/reset-password",
      }
    );

    setLoading(false);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Password reset link email par bhej diya gaya hai. Apna inbox check karo.");
    }
  }

  return (
    <main className="admin-login min-h-screen relative flex items-center justify-center overflow-hidden px-5 py-12">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="ambient ambient-three" />
      <div className="login-grid" />

      <div className="relative z-10 w-full max-w-[440px] animate-card">
        <div className="text-center mb-9">
          <div className="logo-mark mx-auto mb-5">
            <span className="logo-play">▶</span>
          </div>

          <h1 className="movie-logo text-[35px] sm:text-[42px] leading-tight tracking-wide">
            <span className="text-red-600">MOVIES</span>{" "}
            <span className="text-white">DEKH</span>
          </h1>

          <p className="text-[10px] sm:text-xs tracking-[5px] text-zinc-500 mt-3 uppercase">
            Administrator Portal
          </p>
        </div>

        <div className="login-card rounded-3xl p-7 sm:p-9">
          <div className="flex items-center gap-3 mb-8">
            <div className="h-11 w-11 rounded-xl bg-red-600/10 border border-red-500/20 flex items-center justify-center">
              <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5 text-red-500" stroke="currentColor" strokeWidth="1.7">
                <path d="M12 3 4 6v5c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-3Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <div>
              <h2 className="text-white text-xl font-semibold">Welcome Back</h2>
              <p className="text-zinc-500 text-xs mt-1">Sign in to manage your platform</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-zinc-300 text-xs font-medium mb-2">
                EMAIL ADDRESS
              </label>
              <div className="field-wrap">
                <svg viewBox="0 0 24 24" fill="none" className="field-icon" stroke="currentColor" strokeWidth="1.7">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter admin email"
                  autoComplete="username"
                  required
                  className="login-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-zinc-300 text-xs font-medium mb-2">
                PASSWORD
              </label>
              <div className="field-wrap">
                <svg viewBox="0 0 24 24" fill="none" className="field-icon" stroke="currentColor" strokeWidth="1.7">
                  <rect x="4" y="10" width="16" height="11" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                </svg>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  className="login-input password-input"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="password-toggle"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="w-5 h-5">
                      <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                      <path d="M9.9 5.2A11 11 0 0 1 12 5c5 0 9 5 9 7s-4 7-9 7a9 9 0 0 1-5.2-1.7" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="w-5 h-5">
                      <path d="M3 12s3.3-7 9-7 9 7 9 7-3.3 7-9 7-9-7-9-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={loading}
                className="forgot-link"
              >
                Forgot Password?
                <span> ↗</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="login-button w-full flex items-center justify-center gap-3"
            >
              {loading ? (
                <>
                  <span className="login-spinner" />
                  PLEASE WAIT
                </>
              ) : (
                <>
                  SIGN IN TO DASHBOARD
                  <span className="text-lg">→</span>
                </>
              )}
            </button>

            {message && (
              <div
                role="status"
                className="message-box"
              >
                {message}
              </div>
            )}
          </form>

          <div className="flex items-center gap-3 mt-8">
            <div className="h-px flex-1 bg-white/10" />
            <span className="text-[9px] tracking-[3px] text-zinc-600 uppercase">
              Secure Access
            </span>
            <div className="h-px flex-1 bg-white/10" />
          </div>
        </div>

        <p className="text-center text-[10px] tracking-widest text-zinc-600 mt-7">
          © 2026 MOVIES DEKH. ALL RIGHTS RESERVED.
        </p>
      </div>

      <style jsx global>{`
        .admin-login {
          background: #070707;
          color: white;
          isolation: isolate;
        }

        .login-grid {
          position: absolute;
          inset: 0;
          z-index: -1;
          opacity: .19;
          background-image:
            linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px);
          background-size: 48px 48px;
          mask-image: radial-gradient(ellipse at center, black, transparent 80%);
        }

        .ambient {
          position: absolute;
          z-index: -1;
          border-radius: 50%;
          filter: blur(95px);
          pointer-events: none;
          animation: ambientFloat 9s ease-in-out infinite alternate;
        }

        .ambient-one {
          width: 380px;
          height: 380px;
          background: rgba(180, 0, 20, .20);
          top: -180px;
          left: -120px;
        }

        .ambient-two {
          width: 420px;
          height: 420px;
          background: rgba(130, 0, 0, .16);
          right: -180px;
          bottom: -170px;
          animation-delay: -4s;
        }

        .ambient-three {
          width: 180px;
          height: 180px;
          background: rgba(220, 20, 40, .10);
          left: 48%;
          top: 48%;
          animation-delay: -2s;
        }

        .animate-card {
          animation: cardEnter .85s cubic-bezier(.2,.8,.2,1) both;
        }

        .logo-mark {
          width: 52px;
          height: 52px;
          display: grid;
          place-items: center;
          border: 1px solid rgba(255, 35, 50, .5);
          border-radius: 16px;
          background: linear-gradient(145deg, #24090c, #100607);
          box-shadow: 0 0 35px rgba(220, 0, 30, .2), inset 0 0 18px rgba(220,0,30,.1);
          animation: logoPulse 3s ease-in-out infinite;
        }

        .logo-play {
          color: #f32b3d;
          font-size: 19px;
          text-shadow: 0 0 16px rgba(255,0,30,.8);
        }

        .login-card {
          background: linear-gradient(145deg, rgba(27,27,27,.94), rgba(12,12,12,.96));
          border: 1px solid rgba(255,255,255,.09);
          box-shadow: 0 30px 100px rgba(0,0,0,.65), 0 0 50px rgba(180,0,20,.08);
          backdrop-filter: blur(24px);
          position: relative;
          overflow: hidden;
        }

        .login-card::before {
          content: "";
          position: absolute;
          top: 0;
          left: 12%;
          right: 12%;
          height: 1px;
          background: linear-gradient(90deg, transparent, #e3263a, transparent);
          box-shadow: 0 0 18px #e3263a;
        }

        .field-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }

        .field-icon {
          position: absolute;
          left: 15px;
          width: 18px;
          height: 18px;
          color: #777;
          pointer-events: none;
          transition: color .2s;
        }

        .field-wrap:focus-within .field-icon {
          color: #f04455;
        }

        .login-input {
          width: 100%;
          height: 53px;
          border-radius: 12px;
          border: 1px solid #303030;
          background: rgba(0,0,0,.5);
          color: white;
          padding: 0 15px 0 46px;
          font-size: 13px;
          outline: none;
          transition: border-color .25s, box-shadow .25s, background .25s;
        }

        .login-input::placeholder {
          color: #626262;
        }

        .login-input:focus {
          border-color: rgba(239,48,67,.8);
          background: rgba(30,8,10,.55);
          box-shadow: 0 0 0 3px rgba(220,20,40,.09), 0 0 22px rgba(220,20,40,.08);
        }

        .password-input {
          padding-right: 49px;
        }

        .password-toggle {
          position: absolute;
          right: 14px;
          display: grid;
          place-items: center;
          color: #777;
          transition: color .2s;
        }

        .password-toggle:hover {
          color: #fff;
        }

        .forgot-link {
          color: #ef5362;
          font-size: 12px;
          transition: color .2s;
        }

        .forgot-link:hover {
          color: #ff8791;
        }

        .login-button {
          height: 54px;
          border-radius: 12px;
          background: linear-gradient(110deg, #a90d20, #e21b32, #a90d20);
          background-size: 200% 100%;
          color: white;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 2px;
          box-shadow: 0 8px 28px rgba(210,0,30,.22);
          transition: background-position .4s, transform .25s, box-shadow .25s;
        }

        .login-button:hover:not(:disabled) {
          background-position: 100% 0;
          transform: translateY(-2px);
          box-shadow: 0 12px 35px rgba(220,0,35,.38);
        }

        .login-button:active:not(:disabled) {
          transform: translateY(0) scale(.99);
        }

        .login-button:disabled {
          opacity: .65;
          cursor: wait;
        }

        .login-spinner {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(255,255,255,.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin .7s linear infinite;
        }

        .message-box {
          border: 1px solid rgba(239,68,68,.25);
          border-radius: 10px;
          background: rgba(127,29,29,.13);
          color: #ff8c96;
          padding: 12px;
          text-align: center;
          font-size: 12px;
          line-height: 1.6;
          animation: messageIn .25s ease both;
          overflow-wrap: anywhere;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @keyframes cardEnter {
          from { opacity: 0; transform: translateY(25px) scale(.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @keyframes ambientFloat {
          from { transform: translate(0,0) scale(1); }
          to { transform: translate(35px,-25px) scale(1.13); }
        }

        @keyframes logoPulse {
          0%, 100% { box-shadow: 0 0 25px rgba(220,0,30,.16); }
          50% { box-shadow: 0 0 38px rgba(220,0,30,.34); }
        }

        @keyframes messageIn {
          from { opacity: 0; transform: translateY(-5px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @media (prefers-reduced-motion: reduce) {
          .admin-login *, .admin-login *::before, .admin-login *::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: .01ms !important;
          }
        }
      `}</style>
    </main>
  );
}
