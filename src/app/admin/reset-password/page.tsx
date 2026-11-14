
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("Checking reset link...");
  const [loading, setLoading] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    async function checkRecoverySession() {
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");

      const hashParams = new URLSearchParams(
        window.location.hash.substring(1)
      );

      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");
      const errorDescription = hashParams.get("error_description");

      if (errorDescription) {
        setMessage(decodeURIComponent(errorDescription.replace(/\+/g, " ")));
        return;
      }

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);

        if (error) {
          const { data } = await supabase.auth.getSession();

          if (!data.session) {
            setMessage("Reset link invalid ya expire ho gaya. Naya link mangwayein.");
            return;
          }
        }
      } else if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

        if (error) {
          setMessage("Reset link invalid ya expire ho gaya. Naya link mangwayein.");
          return;
        }
      }

      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session) {
        setMessage("Reset session nahi mila. Naya reset link mangwayein.");
        return;
      }

      setSessionReady(true);
      setMessage("Ab apna naya password set karo.");
    }

    checkRecoverySession();
  }, []);

  async function handleReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (password.length < 8) {
      setMessage("Password kam se kam 8 characters ka hona chahiye.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Dono password match nahi kar rahe.");
      return;
    }

    setLoading(true);

    const { data } = await supabase.auth.getSession();

    if (!data.session) {
      setLoading(false);
      setMessage("Auth session missing! Reset link dobara mangwayein.");
      return;
    }

    const { error } = await supabase.auth.updateUser({
      password,
    });

    setLoading(false);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Password successfully change ho gaya!");

    setTimeout(() => {
      window.location.href = "/admin";
    }, 2000);
  }

  return (
    <main className="min-h-screen bg-[#090909] flex items-center justify-center p-5">
      <form
        onSubmit={handleReset}
        className="w-full max-w-md bg-[#171717] border border-zinc-800 rounded-2xl p-8"
      >
        <h1 className="text-3xl font-bold text-center text-white mb-2">
          MOVIES <span className="text-red-600">DEKH</span>
        </h1>

        <p className="text-center text-zinc-400 mb-8">
          Create New Password
        </p>

        {sessionReady && (
          <>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New Password"
              required
              minLength={8}
              className="w-full mb-5 p-3 rounded-lg bg-black border border-zinc-700 text-white"
            />

            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm New Password"
              required
              minLength={8}
              className="w-full mb-5 p-3 rounded-lg bg-black border border-zinc-700 text-white"
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-red-600 hover:bg-red-700 text-white font-bold p-3 rounded-lg disabled:opacity-50"
            >
              {loading ? "Please wait..." : "UPDATE PASSWORD"}
            </button>
          </>
        )}

        {message && (
          <p className="text-sm mt-4 text-center text-white">
            {message}
          </p>
        )}
      </form>
    </main>
  );
}
