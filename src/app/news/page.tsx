"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type NewsArticle = {
  id: string;
  category: string;
  headline: string;
  summary: string;
  source_name: string;
  source_url: string;
  source_author: string | null;
  source_published_at: string | null;
  published_at: string | null;
  created_at: string;
};

const CATEGORIES = [
  "All News",
  "Hollywood",
  "South Cinema",
  "OTT News",
  "Box Office",
  "Upcoming",
];

function formatDate(value: string | null) {
  if (!value) return "Latest";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Latest";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function safeSourceUrl(value: string) {
  try {
    const url = new URL(value);

    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.toString();
    }
  } catch {
    return "";
  }

  return "";
}

export default function NewsPage() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [category, setCategory] = useState("All News");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadNews = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (category !== "All News") {
        params.set("category", category);
      }

      const query = params.toString();
      const response = await fetch(
        `/api/news${query ? `?${query}` : ""}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "News could not be loaded.");
      }

      setArticles(result.articles ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "News service is temporarily unavailable."
      );
      setArticles([]);
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    void loadNews();
  }, [loadNews]);

  const featuredArticle = articles[0];
  const remainingArticles = articles.slice(1);

  return (
    <main className="min-h-screen bg-[#080808] text-white">
      <header className="border-b border-white/[0.08] bg-[#090909]">
        <div className="mx-auto flex max-w-[1450px] items-center justify-between gap-4 px-4 py-5 sm:px-7 lg:px-10">
          <Link href="/" className="shrink-0">
            <span className="text-xl font-black tracking-tight sm:text-2xl">
              MOVIES <span className="text-red-600">DEKH</span>
            </span>
            <span className="mt-0.5 block text-[8px] font-bold tracking-[0.35em] text-gray-500">
              ENTERTAINMENT NETWORK
            </span>
          </Link>

          <nav className="flex items-center gap-4 text-xs font-bold text-gray-400 sm:gap-7 sm:text-sm">
            <Link href="/" className="transition hover:text-red-500">
              Home
            </Link>
            <Link href="/movies-update" className="transition hover:text-red-500">
              Movies
            </Link>
            <Link href="/upcoming-movies" className="hidden transition hover:text-red-500 sm:block">
              Upcoming
            </Link>
            <Link href="/box-office" className="transition hover:text-red-500">
              Box Office
            </Link>
            <span className="text-red-500">News</span>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-white/[0.07] bg-[#0d0d0d]">
        <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-red-600/[0.10] blur-[100px]" />
        <div className="pointer-events-none absolute -bottom-40 left-1/4 h-72 w-72 rounded-full bg-red-900/[0.10] blur-[100px]" />

        <div className="relative mx-auto max-w-[1450px] px-4 py-10 sm:px-7 sm:py-14 lg:px-10">
          <div className="mb-5 flex items-center gap-3">
            <span className="h-[2px] w-9 bg-red-600" />
            <span className="text-[10px] font-black uppercase tracking-[0.35em] text-red-500">
              THE MOVIES DEKH ENTERTAINMENT DESK
            </span>
          </div>

          <h1 className="max-w-5xl [font-family:var(--font-montserrat)] text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl md:text-5xl lg:text-6xl">
            THE LATEST IN{" "}
            <span className="inline text-red-600">ENTERTAINMENT</span>
            <span className="inline text-white">NEWS<span className="text-red-600">.</span></span>
          </h1>

          <p className="mt-4 max-w-2xl text-sm font-medium leading-6 text-gray-400 sm:text-base sm:leading-7">
            From Hollywood headlines to South Cinema, the latest OTT releases,
            box office updates and entertainment stories - everything worth talking about, all in one place.
          </p>

          <div className="mt-5 flex items-center gap-3">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-gray-500">
              Latest published stories
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1450px] px-4 py-10 sm:px-7 lg:px-10">
        <div className="mb-8 flex flex-col gap-5 border-b border-white/[0.08] pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="mb-2 text-[10px] font-black uppercase tracking-[0.3em] text-red-500">
              Explore by category
            </p>
            <h2 className="text-2xl font-black uppercase tracking-tight sm:text-3xl">
              Newsroom<span className="text-red-600">.</span>
            </h2>
          </div>

          <p className="text-xs text-gray-500">
            {loading ? "Loading stories..." : `${articles.length} published ${articles.length === 1 ? "story" : "stories"}`}
          </p>
        </div>

        <div className="mb-10 flex gap-2 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {CATEGORIES.map((item) => {
            const active = category === item;

            return (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                className={`shrink-0 rounded-full border px-5 py-2.5 text-[10px] font-black uppercase tracking-wider transition-all duration-200 ${
                  active
                    ? "border-red-600 bg-red-600 text-white shadow-lg shadow-red-950/30"
                    : "border-white/10 bg-white/[0.03] text-gray-400 hover:border-red-600/60 hover:text-white"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/20 bg-red-950/20 px-5 py-6 text-center">
            <p className="text-sm font-bold text-red-400">{error}</p>
            <button
              type="button"
              onClick={() => void loadNews()}
              className="mt-4 rounded-full bg-red-600 px-5 py-2 text-xs font-black uppercase tracking-wider transition hover:bg-red-500"
            >
              Try Again
            </button>
          </div>
        )}

        {loading && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="animate-pulse rounded-xl border border-white/[0.07] bg-[#111] p-6"
              >
                <div className="h-3 w-24 rounded bg-white/10" />
                <div className="mt-7 h-5 w-full rounded bg-white/10" />
                <div className="mt-3 h-5 w-3/4 rounded bg-white/10" />
                <div className="mt-7 h-3 w-full rounded bg-white/[0.06]" />
                <div className="mt-2 h-3 w-5/6 rounded bg-white/[0.06]" />
              </div>
            ))}
          </div>
        )}

        {!loading && !error && articles.length === 0 && (
          <div className="rounded-2xl border border-dashed border-white/10 bg-[#0d0d0d] px-5 py-20 text-center">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-red-500/20 bg-red-500/[0.07] text-2xl text-red-500">
              N
            </div>
            <p className="text-xs font-black uppercase tracking-[0.25em] text-red-500">
              The Newsroom
            </p>
            <h3 className="mt-3 text-xl font-black uppercase sm:text-2xl">
              No stories published yet
            </h3>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-gray-500">
              Fresh entertainment updates will appear here after editorial review
              and approval.
            </p>
            {category !== "All News" && (
              <button
                type="button"
                onClick={() => setCategory("All News")}
                className="mt-6 rounded-full border border-red-600/50 px-5 py-2.5 text-[10px] font-black uppercase tracking-wider text-red-400 transition hover:bg-red-600 hover:text-white"
              >
                View All News
              </button>
            )}
          </div>
        )}

        {!loading && !error && featuredArticle && (
          <>
            <div className="mb-5 flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-red-600" />
              <h3 className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400">
                Top Story
              </h3>
            </div>

            <article className="group relative mb-12 overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-br from-[#171717] to-[#0d0d0d] p-6 transition duration-300 hover:border-red-600/40 sm:p-10">
              <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-red-600/[0.08] blur-[80px] transition group-hover:bg-red-600/[0.14]" />

              <div className="relative max-w-4xl">
                <div className="mb-6 flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-red-600 px-3 py-1.5 text-[9px] font-black uppercase tracking-wider">
                    {featuredArticle.category}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    {formatDate(featuredArticle.published_at)}
                  </span>
                </div>

                <h2 className="text-2xl font-black leading-tight tracking-tight transition group-hover:text-red-100 sm:text-4xl lg:text-5xl">
                  {featuredArticle.headline}
                </h2>

                {featuredArticle.summary && (
                  <p className="mt-5 max-w-3xl text-sm leading-7 text-gray-400 sm:text-base">
                    {featuredArticle.summary}
                  </p>
                )}

                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    Source: {featuredArticle.source_name}
                  </span>

                  {safeSourceUrl(featuredArticle.source_url) && (
                    <a
                      href={safeSourceUrl(featuredArticle.source_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-3 text-[10px] font-black uppercase tracking-wider transition hover:bg-red-500"
                    >
                      Read Original Story <span aria-hidden="true">ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â€</span>
                    </a>
                  )}
                </div>
              </div>
            </article>

            {remainingArticles.length > 0 && (
              <>
                <div className="mb-6 flex items-center justify-between border-b border-white/[0.08] pb-4">
                  <h3 className="text-lg font-black uppercase tracking-tight">
                    Latest Stories<span className="text-red-600">.</span>
                  </h3>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-600">
                    Newest first
                  </span>
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {remainingArticles.map((article) => {
                    const sourceUrl = safeSourceUrl(article.source_url);

                    return (
                      <article
                        key={article.id}
                        className="group flex min-h-[260px] flex-col rounded-xl border border-white/[0.08] bg-[#101010] p-6 transition duration-300 hover:-translate-y-1 hover:border-red-600/40 hover:bg-[#141414]"
                      >
                        <div className="mb-5 flex items-center justify-between gap-3">
                          <span className="rounded-full border border-red-600/30 bg-red-600/[0.08] px-3 py-1.5 text-[9px] font-black uppercase tracking-wider text-red-400">
                            {article.category}
                          </span>
                          <span className="text-[9px] font-bold text-gray-600">
                            {formatDate(article.published_at)}
                          </span>
                        </div>

                        <h4 className="text-lg font-black leading-snug tracking-tight transition group-hover:text-red-400">
                          {article.headline}
                        </h4>

                        {article.summary && (
                          <p className="mt-4 line-clamp-4 text-xs leading-6 text-gray-500">
                            {article.summary}
                          </p>
                        )}

                        <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/[0.07] pt-5">
                          <span className="truncate text-[9px] font-bold uppercase tracking-wider text-gray-600">
                            {article.source_name}
                          </span>

                          {sourceUrl && (
                            <a
                              href={sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 text-[9px] font-black uppercase tracking-wider text-red-500 transition hover:text-red-300"
                            >
                              Read More ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬â€
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}
      </section>

      <footer className="mt-16 border-t border-white/[0.08] bg-[#090909]">
        <div className="mx-auto flex max-w-[1450px] flex-col items-center justify-between gap-4 px-4 py-8 text-center sm:flex-row sm:px-7 sm:text-left lg:px-10">
          <Link href="/" className="text-sm font-black tracking-tight">
            MOVIES <span className="text-red-600">DEKH</span>
          </Link>
          <p className="text-[9px] font-bold uppercase tracking-wider text-gray-600">
            Ãƒâ€šÃ‚Â© 2026 MOVIES DEKH. ALL RIGHTS RESERVED.
          </p>
          <Link href="/" className="text-[10px] font-bold text-gray-500 transition hover:text-red-500">
            Back to Home ÃƒÂ¢Ã¢â‚¬Â Ã¢â‚¬Ëœ
          </Link>
        </div>
      </footer>
    </main>
  );
}
