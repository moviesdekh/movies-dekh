
"use client";

import { useState } from "react";

export default function AdminReset() {
  const [secret, setSecret] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/admin-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        setMessage(result.error || "Password change nahi hua.");
      } else {
        setMessage("Password successfully change ho gaya! Ab Admin Login karo.");
      }
    } catch {
      setMessage("Server error. Dobara try karo.");
    }

    setLoading(false);
  }

  return (
    <main className="min-h-screen bg-[#090909] flex items-center justify-center p-5">
      <form onSubmit={handleSubmit} className="w-full max-w-md bg-[#171717] border border-zinc-800 rounded-2xl p-8">
        <h1 className="text-2xl font-bold text-white mb-6">Admin Password Reset</h1>

        <input
          type="password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder="Reset Secret"
          required
          className="w-full mb-4 p-3 rounded-lg bg-black border border-zinc-700 text-white"
        />

        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="New Password (minimum 8 characters)"
          minLength={8}
          required
          className="w-full mb-4 p-3 rounded-lg bg-black border border-zinc-700 text-white"
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-red-600 text-white font-bold p-3 rounded-lg disabled:opacity-50"
        >
          {loading ? "Please wait..." : "CHANGE PASSWORD"}
        </button>

        {message && <p className="text-white text-sm mt-4">{message}</p>}
      </form>
    </main>
  );
}
