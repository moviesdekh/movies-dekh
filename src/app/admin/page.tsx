
"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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

    window.location.href = "/admin/dashboard";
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
        redirectTo: `${window.location.origin}/admin/reset-password`,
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
    <main className="min-h-screen bg-[#090909] flex items-center justify-center p-5">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-md bg-[#171717] border border-zinc-800 rounded-2xl p-8"
      >
        <h1 className="text-3xl font-bold text-center text-white mb-2">
          MOVIES <span className="text-red-600">DEKH</span>
        </h1>

        <p className="text-center text-zinc-400 mb-8">Admin Login</p>

        <label className="text-white text-sm">Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Admin email"
          required
          className="w-full mt-2 mb-5 p-3 rounded-lg bg-black border border-zinc-700 text-white"
        />

        <label className="text-white text-sm">Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Admin password"
          required
          className="w-full mt-2 mb-2 p-3 rounded-lg bg-black border border-zinc-700 text-white"
        />

        <div className="text-right mb-5">
          <button
            type="button"
            onClick={handleForgotPassword}
            disabled={loading}
            className="text-sm text-red-500 hover:text-red-400"
          >
            Forgot Password?
          </button>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-red-600 hover:bg-red-700 text-white font-bold p-3 rounded-lg disabled:opacity-50"
        >
          {loading ? "Please wait..." : "LOGIN"}
        </button>

        {message && (
          <p className="text-sm mt-4 text-center text-red-400">
            {message}
          </p>
        )}
      </form>
    </main>
  );
}
