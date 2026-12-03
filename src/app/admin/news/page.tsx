"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const ADMIN_USER_ID = "08a320da-e4f1-4a9a-aef3-ffab8a9b20df";

const CATEGORIES = [
  "Hollywood",
  "South Cinema",
  "OTT News",
  "Box Office",
  "Upcoming",
];

type Article = {
  id: string;
  category: string;
  headline: string;
  summary: string;
  source_name: string;
  source_url: string;
  source_author: string | null;
  source_published_at: string | null;
  status: "DRAFT" | "PUBLISHED" | "REJECTED";
  created_at: string;
  published_at: string | null;
};

type Filter = "ALL" | "DRAFT" | "PUBLISHED" | "REJECTED";

export default function AdminNewsPage() {
  const router = useRouter();

  const [articles, setArticles] = useState<Article[]>([]);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editHeadline, setEditHeadline] = useState("");
  const [editSummary, setEditSummary] = useState("");
  const [editCategory, setEditCategory] = useState("Hollywood");

  const getToken = useCallback(async () => {
    const { data, error: sessionError } = await supabase.auth.getSession();
    const token = data.session?.access_token;

    if (sessionError || !token) {
      router.replace("/admin");
      throw new Error("Admin session nahi mili. Dobara login karo.");
    }

    return token;
  }, [router]);

  const loadArticles = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user || user.id !== ADMIN_USER_ID) {
        await supabase.auth.signOut();
        router.replace("/admin");
        return;
      }

      const token = await getToken();
      const response = await fetch("/api/admin/news", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Articles load nahi hue.");
      }

      setArticles(result.articles ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "News load nahi hui.");
    } finally {
      setLoading(false);
    }
  }, [getToken, router]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  async function reviewArticle(
    article: Article,
    action: "approve" | "reject"
  ) {
    const confirmation =
      action === "approve"
        ? `Publish "${article.headline}"?`
        : `Reject "${article.headline}"?`;

    if (!window.confirm(confirmation)) return;

    setSaving(article.id);
    setError("");
    setMessage("");

    try {
      const token = await getToken();
      const response = await fetch("/api/admin/news", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: article.id, action }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Review action failed.");
      }

      setMessage(result.message || "Review saved.");
      await loadArticles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setSaving(null);
    }
  }

  function startEditing(article: Article) {
    setEditingId(article.id);
    setEditHeadline(article.headline);
    setEditSummary(article.summary || "");
    setEditCategory(article.category);
    setError("");
    setMessage("");
  }

  async function saveEdit(article: Article) {
    setSaving(article.id);
    setError("");
    setMessage("");

    try {
      const token = await getToken();
      const response = await fetch("/api/admin/news", {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: article.id,
          action: "edit",
          headline: editHeadline,
          summary: editSummary,
          category: editCategory,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Article save nahi hua.");
      }

      setEditingId(null);
      setMessage("Article changes saved.");
      await loadArticles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Article save nahi hua.");
    } finally {
      setSaving(null);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/admin");
  }

  const counts = {
    ALL: articles.length,
    DRAFT: articles.filter((item) => item.status === "DRAFT").length,
    PUBLISHED: articles.filter((item) => item.status === "PUBLISHED").length,
    REJECTED: articles.filter((item) => item.status === "REJECTED").length,
  };

  const filteredArticles =
    filter === "ALL"
      ? articles
      : articles.filter((item) => item.status === filter);

  return (
    <main className="min-h-screen bg-[#090909] px-4 py-6 text-white sm:px-6 lg:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <Link href="/admin/manage" className="text-xs font-bold uppercase tracking-widest text-zinc-500 hover:text-red-500">
              ← Back to Admin
            </Link>
            <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
              NEWS <span className="text-red-600">REVIEW</span>
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Review, edit and approve incoming news articles
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void loadArticles()}
              disabled={loading}
              className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold hover:border-red-500 disabled:opacity-50"
            >
              REFRESH
            </button>
            <button
              onClick={() => void logout()}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold hover:bg-red-700"
            >
              LOGOUT
            </button>
          </div>
        </header>

        <section className="mb-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              ["ALL ARTICLES", counts.ALL],
              ["PENDING REVIEW", counts.DRAFT],
              ["PUBLISHED", counts.PUBLISHED],
              ["REJECTED", counts.REJECTED],
            ] as const
          ).map(([label, count]) => (
            <div key={label} className="rounded-xl border border-white/10 bg-[#151515] p-4">
              <p className="text-[10px] font-bold tracking-widest text-zinc-500">{label}</p>
              <p className="mt-2 text-2xl font-black">{count}</p>
            </div>
          ))}
        </section>

        <div className="mb-6 flex flex-wrap gap-2">
          {(["ALL", "DRAFT", "PUBLISHED", "REJECTED"] as const).map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`rounded-full border px-4 py-2 text-[10px] font-black tracking-wider transition ${
                filter === item
                  ? "border-red-600 bg-red-600 text-white"
                  : "border-white/10 bg-white/5 text-zinc-400 hover:border-red-500"
              }`}
            >
              {item} ({counts[item]})
            </button>
          ))}
        </div>

        {message && (
          <div className="mb-5 rounded-lg border border-green-800/50 bg-green-950/30 p-3 text-sm text-green-400">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-lg border border-red-800/50 bg-red-950/30 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-white/10 bg-[#151515] p-12 text-center text-sm text-zinc-400">
            Loading news articles...
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#151515] p-12 text-center">
            <p className="text-lg font-bold">No articles found</p>
            <p className="mt-2 text-sm text-zinc-500">
              New fetched articles will appear here for admin review.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredArticles.map((article) => {
              const isEditing = editingId === article.id;
              const isSaving = saving === article.id;

              return (
                <article
                  key={article.id}
                  className="rounded-xl border border-white/10 bg-[#151515] p-4 sm:p-6"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 text-[10px] font-black uppercase text-red-400">
                        {article.category}
                      </span>
                      <span className={`rounded-full px-3 py-1 text-[10px] font-black ${
                        article.status === "PUBLISHED"
                          ? "bg-green-500/10 text-green-400"
                          : article.status === "REJECTED"
                            ? "bg-zinc-700/40 text-zinc-400"
                            : "bg-yellow-500/10 text-yellow-400"
                      }`}>
                        {article.status}
                      </span>
                    </div>
                    <span className="text-[10px] text-zinc-500">
                      {new Date(article.created_at).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "Asia/Kolkata",
                      })}
                    </span>
                  </div>

                  {isEditing ? (
                    <div className="space-y-4">
                      <div>
                        <label className="mb-2 block text-xs font-bold text-zinc-400">HEADLINE</label>
                        <input
                          value={editHeadline}
                          onChange={(event) => setEditHeadline(event.target.value)}
                          maxLength={250}
                          className="w-full rounded-lg border border-white/15 bg-black p-3 text-sm outline-none focus:border-red-500"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-xs font-bold text-zinc-400">CATEGORY</label>
                        <select
                          value={editCategory}
                          onChange={(event) => setEditCategory(event.target.value)}
                          className="w-full rounded-lg border border-white/15 bg-black p-3 text-sm outline-none focus:border-red-500"
                        >
                          {CATEGORIES.map((category) => (
                            <option key={category} value={category}>{category}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-2 block text-xs font-bold text-zinc-400">SUMMARY</label>
                        <textarea
                          value={editSummary}
                          onChange={(event) => setEditSummary(event.target.value)}
                          maxLength={5000}
                          rows={5}
                          className="w-full rounded-lg border border-white/15 bg-black p-3 text-sm leading-6 outline-none focus:border-red-500"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => void saveEdit(article)}
                          disabled={isSaving}
                          className="rounded-lg bg-red-600 px-5 py-2.5 text-xs font-black hover:bg-red-700 disabled:opacity-50"
                        >
                          {isSaving ? "SAVING..." : "SAVE CHANGES"}
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          disabled={isSaving}
                          className="rounded-lg border border-white/15 px-5 py-2.5 text-xs font-bold text-zinc-300"
                        >
                          CANCEL
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h2 className="text-lg font-black leading-snug sm:text-xl">
                        {article.headline}
                      </h2>

                      <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-zinc-400">
                        {article.summary}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-xs text-zinc-500">
                        <span>Source: {article.source_name}</span>
                        {article.source_author && <span>By: {article.source_author}</span>}
                        <a
                          href={article.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-red-400 hover:text-red-300"
                        >
                          OPEN ORIGINAL SOURCE ↗
                        </a>
                      </div>

                      <div className="mt-5 flex flex-wrap gap-2">
                        <button
                          onClick={() => startEditing(article)}
                          className="rounded-lg border border-white/15 px-4 py-2.5 text-xs font-bold hover:border-red-500"
                        >
                          EDIT
                        </button>

                        {article.status === "DRAFT" && (
                          <>
                            <button
                              onClick={() => void reviewArticle(article, "approve")}
                              disabled={isSaving}
                              className="rounded-lg bg-green-700 px-4 py-2.5 text-xs font-black hover:bg-green-600 disabled:opacity-50"
                            >
                              APPROVE & PUBLISH
                            </button>
                            <button
                              onClick={() => void reviewArticle(article, "reject")}
                              disabled={isSaving}
                              className="rounded-lg border border-red-500/40 px-4 py-2.5 text-xs font-bold text-red-400 hover:bg-red-600/10 disabled:opacity-50"
                            >
                              REJECT
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
