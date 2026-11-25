
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type HistoryItem = {
  id: number;
  title: string;
  slug: string | null;
  content_type: string | null;
  action: "SAVED" | "UPDATED" | "SKIPPED" | "FAILED";
  details: string | null;
  created_at: string;
};

export default function BulkUploadHistoryPage() {
  const router = useRouter();

  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("ALL");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setMessage("");

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (
      authError ||
      !user ||
      user.id !== "08a320da-e4f1-4a9a-aef3-ffab8a9b20df"
    ) {
      router.replace("/admin");
      return;
    }

    const { data, error } = await supabase
      .from("bulk_upload_history")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) {
      setMessage("History load failed: " + error.message);
      setItems([]);
    } else {
      setItems((data || []) as HistoryItem[]);
    }

    setLoading(false);
  }, [router]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filteredItems =
    filter === "ALL"
      ? items
      : items.filter((item) => item.action === filter);

  const count = (action: string) =>
    items.filter((item) => item.action === action).length;

  function statusStyle(action: string) {
    switch (action) {
      case "SAVED":
        return "bg-green-950 text-green-400 border-green-900";
      case "UPDATED":
        return "bg-blue-950 text-blue-400 border-blue-900";
      case "SKIPPED":
        return "bg-yellow-950 text-yellow-400 border-yellow-900";
      default:
        return "bg-red-950 text-red-400 border-red-900";
    }
  }

  return (
    <main className="min-h-screen bg-[#090909] p-5 text-white md:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black">
              MOVIES <span className="text-red-600">DEKH</span>
            </h1>
            <p className="mt-1 text-xs text-zinc-500">
              BULK UPLOAD HISTORY
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={loadHistory}
              disabled={loading}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold hover:bg-red-700 disabled:opacity-50"
            >
              {loading ? "LOADING..." : "↻ REFRESH"}
            </button>

            <button
              onClick={() => router.push("/admin/bulk")}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold hover:border-red-600"
            >
              ← BACK TO BULK
            </button>

            <button
              onClick={() => router.push("/admin")}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold hover:border-red-600"
            >
              ADMIN
            </button>
          </div>
        </header>

        <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: "SAVED", value: count("SAVED"), color: "text-green-400" },
            { label: "UPDATED", value: count("UPDATED"), color: "text-blue-400" },
            { label: "SKIPPED", value: count("SKIPPED"), color: "text-yellow-400" },
            { label: "FAILED", value: count("FAILED"), color: "text-red-400" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-zinc-800 bg-[#151515] p-4"
            >
              <p className={`text-2xl font-black ${stat.color}`}>
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-zinc-500">{stat.label}</p>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-[#151515] p-5">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-black">UPLOAD RECORDS</h2>
              <p className="mt-1 text-xs text-zinc-500">
                Latest 500 records
              </p>
            </div>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-lg border border-zinc-700 bg-black px-3 py-2 text-sm text-white outline-none"
            >
              <option value="ALL">ALL RECORDS</option>
              <option value="SAVED">SAVED</option>
              <option value="UPDATED">UPDATED</option>
              <option value="SKIPPED">SKIPPED</option>
              <option value="FAILED">FAILED</option>
            </select>
          </div>

          {loading ? (
            <p className="py-12 text-center text-sm text-zinc-400">
              Loading history...
            </p>
          ) : message ? (
            <p className="rounded-lg border border-red-900 bg-red-950/30 p-4 text-sm text-red-400">
              {message}
            </p>
          ) : filteredItems.length === 0 ? (
            <p className="py-12 text-center text-sm text-zinc-500">
              No history records found.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-zinc-800 bg-black p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words font-bold text-white">
                        {item.title}
                      </h3>

                      <p className="mt-1 break-all text-xs text-zinc-500">
                        {item.slug || "No slug"}
                      </p>

                      <p className="mt-2 text-xs text-zinc-400">
                        {item.content_type || "CONTENT"}
                      </p>
                    </div>

                    <span
                      className={`rounded-lg border px-3 py-2 text-xs font-black ${statusStyle(item.action)}`}
                    >
                      {item.action}
                    </span>
                  </div>

                  {item.details && (
                    <p className="mt-3 break-words rounded-lg bg-zinc-900 p-3 text-xs leading-5 text-zinc-400">
                      {item.details}
                    </p>
                  )}

                  <p className="mt-3 text-[11px] text-zinc-600">
                    {new Date(item.created_at).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "medium",
                    })}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
