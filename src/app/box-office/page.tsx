
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Movie = {
  id: number;
  title: string;
  slug: string;
  year: string | null;
  poster: string | null;
  rating: string | number | null;
  genre: string | null;
  category?: string | null;
  content_type?: string | null;
  release_date?: string | null;
  created_at?: string | null;
  box_office_india_net: number | string | null;
  box_office_india_gross: number | string | null;
  box_office_worldwide: number | string | null;
  box_office_budget: number | string | null;
  box_office_status: string | null;
};

type DailyBoxOffice = {
  movie_id: number;
  collection_date: string;
  day_number: number | null;
  india_net_daily: number | string | null;
  india_net_total: number | string | null;
  india_gross_total: number | string | null;
  worldwide_gross_total: number | string | null;
  source_name: string | null;
  source_url: string | null;
  fetched_at: string;
};

type Article = {
  id: number;
  movie_title: string;
  slug: string;
  article_type: string;
  headline: string | null;
  headline_hi?: string | null;
  headline_en?: string | null;
  thumbnail: string | null;
  industry: string | null;
  content: string | null;
  article_content?: string | null;
  article_content_hi?: string | null;
  article_content_en?: string | null;
  india_collection: string | null;
  worldwide_collection: string | null;
  budget: string | null;
  verdict: string | null;
  status: string;
  created_at: string;
};

type ArticleLanguage = "hi" | "en";

function numberValue(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function amount(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "N/A";

  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);

  return `₹${n.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })} Cr`;
}

function getArticleForMovie(movie: Movie, articles: Article[]) {
  return articles.find(
    (article) =>
      article.slug?.toLowerCase() === movie.slug?.toLowerCase() ||
      article.movie_title?.trim().toLowerCase() ===
        movie.title?.trim().toLowerCase()
  );
}

function getArticleHeadline(
  article: Article | undefined,
  language: ArticleLanguage,
  movieTitle: string
) {
  if (!article) {
    return language === "hi"
      ? `${movieTitle} बॉक्स ऑफिस कलेक्शन`
      : `${movieTitle} Box Office Collection`;
  }

  if (language === "hi") {
    return (
      article.headline_hi ||
      article.headline ||
      `${movieTitle} बॉक्स ऑफिस कलेक्शन`
    );
  }

  return (
    article.headline_en ||
    article.headline ||
    `${movieTitle} Box Office Collection`
  );
}

function getArticleContent(
  article: Article | undefined,
  language: ArticleLanguage
) {
  if (!article) return "";

  if (language === "hi") {
    return (
      article.article_content_hi ||
      article.article_content ||
      article.content ||
      ""
    );
  }

  return (
    article.article_content_en ||
    article.article_content ||
    article.content ||
    ""
  );
}

export default function BoxOfficePage() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [dailyRecords, setDailyRecords] = useState<DailyBoxOffice[]>([]);
  const [search, setSearch] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [today, setToday] = useState("");
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [articleLanguage, setArticleLanguage] =
    useState<ArticleLanguage>("hi");

  useEffect(() => {
    setToday(
      new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Kolkata",
      })
    );

    async function loadData() {
      try {
        const [movieResult, articleResult, dailyResult] = await Promise.all([
          supabase.from("movies").select("*"),

          supabase
            .from("box_office_articles")
            .select("*")
            .eq("status", "PUBLISHED")
            .order("created_at", { ascending: false }),

          fetch("/api/box-office-tracker/latest", {
            cache: "no-store",
          })
            .then(async (response) => {
              if (!response.ok) {
                throw new Error("Daily box office data load failed");
              }
              return response.json();
            })
            .catch((err) => {
              console.error("Daily Box Office:", err);
              return { data: [] };
            }),
        ]);

        if (movieResult.error) {
          setError(movieResult.error.message);
        } else {
          setMovies((movieResult.data || []) as Movie[]);
        }

        if (!articleResult.error) {
          setArticles((articleResult.data || []) as Article[]);
        } else {
          console.error("Articles:", articleResult.error.message);
        }

        setDailyRecords(
          Array.isArray(dailyResult.data) ? dailyResult.data : []
        );
      } catch (err) {
        console.error("Box Office page:", err);
        setError(
          err instanceof Error ? err.message : "Could not load box office data"
        );
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const latestDailyByMovie = useMemo(() => {
    const sortedRecords = [...dailyRecords].sort((a, b) => {
      const dateDifference =
        Date.parse(`${b.collection_date || ""}T00:00:00`) -
        Date.parse(`${a.collection_date || ""}T00:00:00`);

      if (dateDifference !== 0) return dateDifference;

      return (
        Date.parse(b.fetched_at || "") -
        Date.parse(a.fetched_at || "")
      );
    });

    const latestMap = new Map<number, DailyBoxOffice>();

    sortedRecords.forEach((record) => {
      const movieId = Number(record.movie_id);

      if (movieId && !latestMap.has(movieId)) {
        latestMap.set(movieId, record);
      }
    });

    return latestMap;
  }, [dailyRecords]);

  const latestMovies = useMemo(() => {
    if (!today) return [];

    return [...movies]
      .filter(
        (movie) =>
          movie.release_date &&
          movie.release_date.slice(0, 10) <= today
      )
      .sort((a, b) => {
        const dateDifference =
          Date.parse(b.release_date || "") -
          Date.parse(a.release_date || "");

        if (dateDifference !== 0) return dateDifference;

        return (
          Date.parse(b.created_at || "") -
          Date.parse(a.created_at || "")
        );
      })
      .filter(
        (movie) =>
          movie.content_type?.toLowerCase() !== "web series" &&
          movie.category?.toLowerCase() !== "web series"
      )
      .slice(0, 10);
  }, [movies, today]);

  // Tracker records ko bhi Box Office movies mein include kiya gaya hai.
  const boxOfficeMovies = useMemo(() => {
    return movies
      .filter(
        (movie) =>
          movie.box_office_india_net !== null ||
          movie.box_office_india_gross !== null ||
          movie.box_office_worldwide !== null ||
          movie.box_office_budget !== null ||
          !!movie.box_office_status ||
          !!getArticleForMovie(movie, articles) ||
          latestDailyByMovie.has(Number(movie.id))
      )
      .sort((a, b) => {
        const aDaily = latestDailyByMovie.get(Number(a.id));
        const bDaily = latestDailyByMovie.get(Number(b.id));

        const aWorldwide = numberValue(
          aDaily?.worldwide_gross_total ?? a.box_office_worldwide
        );

        const bWorldwide = numberValue(
          bDaily?.worldwide_gross_total ?? b.box_office_worldwide
        );

        return bWorldwide - aWorldwide;
      });
  }, [movies, articles, latestDailyByMovie]);

  // Trending mein manual collection aur daily tracker dono use honge.
  const trendingMovies = useMemo(() => {
    return [...boxOfficeMovies]
      .filter((movie) => {
        const daily = latestDailyByMovie.get(Number(movie.id));

        return (
          numberValue(
            daily?.worldwide_gross_total ?? movie.box_office_worldwide
          ) > 0
        );
      })
      .sort((a, b) => {
        const aDaily = latestDailyByMovie.get(Number(a.id));
        const bDaily = latestDailyByMovie.get(Number(b.id));

        return (
          numberValue(
            bDaily?.worldwide_gross_total ?? b.box_office_worldwide
          ) -
          numberValue(
            aDaily?.worldwide_gross_total ?? a.box_office_worldwide
          )
        );
      })
      .slice(0, 10);
  }, [boxOfficeMovies, latestDailyByMovie]);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];

    return movies
      .filter((movie) =>
        [
          movie.title,
          movie.year,
          movie.genre,
          movie.category,
          movie.content_type,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 8);
  }, [movies, search]);

  const filteredNews = useMemo(() => {
    const q = search.trim().toLowerCase();

    return articles.filter((article) => {
      if (article.article_type?.toUpperCase() !== "NEWS") return false;

      return (
        !q ||
        [
          article.movie_title,
          article.headline,
          article.content,
          article.industry,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q)
      );
    });
  }, [articles, search]);

  const highestWorldwide = boxOfficeMovies.reduce((max, movie) => {
    const daily = latestDailyByMovie.get(Number(movie.id));

    return Math.max(
      max,
      numberValue(
        daily?.worldwide_gross_total ?? movie.box_office_worldwide
      )
    );
  }, 0);

  const highestIndia = boxOfficeMovies.reduce((max, movie) => {
    const daily = latestDailyByMovie.get(Number(movie.id));

    return Math.max(
      max,
      numberValue(daily?.india_net_total ?? movie.box_office_india_net)
    );
  }, 0);

  function openMovie(movie: Movie) {
    setSelectedMovie(movie);
    setArticleLanguage("hi");
    setShowSuggestions(false);
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080808] text-white">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-red-900 border-t-red-500" />
          <p className="text-xs font-bold tracking-[4px] text-red-500">
            MOVIES DEKH
          </p>
          <p className="mt-2 text-[10px] tracking-[2px] text-zinc-600">
            LOADING BOX OFFICE...
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="box-office-page min-h-screen overflow-hidden bg-[#080808] text-white">
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      <link
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Noto+Sans+Devanagari:wght@400;500;600;700;800;900&display=swap"
        rel="stylesheet"
      />

      <style jsx global>{`
        .box-office-page {
          background:
            radial-gradient(ellipse at 50% 0%, rgba(127, 29, 29, 0.17), transparent 38%),
            radial-gradient(ellipse at 0% 55%, rgba(127, 29, 29, 0.07), transparent 30%),
            #080808;
        }

        .article-hindi {
          font-family: "Noto Sans Devanagari", sans-serif;
          font-weight: 400;
          letter-spacing: 0;
          line-height: 2.15;
          word-spacing: 1px;
        }

        .article-hindi-heading {
          font-family: "Noto Sans Devanagari", sans-serif;
          font-weight: 800;
          letter-spacing: 0;
          line-height: 1.65;
        }

        .article-english {
          font-family: "Inter", sans-serif;
          font-weight: 400;
          letter-spacing: 0;
          line-height: 1.9;
        }

        .article-english-heading {
          font-family: "Inter", sans-serif;
          font-weight: 800;
          letter-spacing: -0.5px;
          line-height: 1.3;
        }

        .bo-hero {
          position: relative;
          isolation: isolate;
          min-height: 350px;
          display: flex;
          align-items: center;
          overflow: visible;
          background:
            radial-gradient(ellipse at 85% 15%, rgba(220, 38, 38, 0.25), transparent 35%),
            radial-gradient(ellipse at 10% 100%, rgba(127, 29, 29, 0.2), transparent 40%),
            linear-gradient(115deg, #26090c 0%, #160d10 48%, #090909 100%);
          box-shadow: 0 25px 90px rgba(0,0,0,.3), inset 0 1px rgba(255,255,255,.06);
        }

        .bo-hero::after {
          content: "BOX OFFICE";
          position: absolute;
          z-index: -1;
          right: -15px;
          bottom: -32px;
          color: rgba(255,255,255,.035);
          font-size: clamp(65px, 13vw, 165px);
          font-weight: 900;
          letter-spacing: -.09em;
          white-space: nowrap;
          pointer-events: none;
        }

        .bo-search input {
          background: rgba(12,12,12,.88);
          border-color: rgba(255,255,255,.15);
          backdrop-filter: blur(18px);
        }

        .bo-search input:focus {
          border-color: rgba(220,38,38,.75);
          box-shadow: 0 0 0 4px rgba(220,38,38,.12);
        }

        .bo-stat {
          min-height: 142px;
          position: relative;
          overflow: hidden;
          border: 1px solid rgba(255,255,255,.09);
          background: linear-gradient(145deg, #1b1b1b, #0d0d0d);
          box-shadow: 0 12px 35px rgba(0,0,0,.2);
          transition: transform .25s ease, border-color .25s ease;
        }

        .bo-stat::after {
          content: "";
          position: absolute;
          top: -35px;
          right: -35px;
          width: 110px;
          height: 110px;
          border-radius: 50%;
          background: rgba(220,38,38,.12);
          filter: blur(25px);
          pointer-events: none;
        }

        .bo-stat:hover {
          transform: translateY(-3px);
          border-color: rgba(220,38,38,.4);
        }

        .bo-card {
          border: 1px solid rgba(255,255,255,.09);
          background: linear-gradient(155deg, #181818, #0d0d0d);
          box-shadow: 0 12px 35px rgba(0,0,0,.17);
          transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
        }

        .bo-card:hover {
          transform: translateY(-5px);
          border-color: rgba(220,38,38,.55);
          box-shadow: 0 18px 45px rgba(120,0,0,.17);
        }

        .bo-card img {
          transition: transform .65s cubic-bezier(.2,.7,.2,1);
        }

        .bo-card:hover img {
          transform: scale(1.06);
        }

        .bo-news {
          border: 1px solid rgba(255,255,255,.09);
          background: linear-gradient(155deg, #181818, #0d0d0d);
          transition: transform .25s ease, border-color .25s ease;
        }

        .bo-news:hover {
          transform: translateY(-4px);
          border-color: rgba(220,38,38,.5);
        }

        .bo-modal {
          scrollbar-width: thin;
          scrollbar-color: #7f1d1d #101010;
          box-shadow: 0 30px 100px rgba(0,0,0,.7);
        }

        .box-office-page button:focus-visible,
        .box-office-page a:focus-visible {
          outline: 2px solid #dc2626;
          outline-offset: 3px;
        }

        @media (max-width: 640px) {
          .bo-hero {
            min-height: 330px;
          }

          .bo-stat {
            min-height: 120px;
          }
        }
      `}</style>

      <div className="mx-auto max-w-[1380px] px-4 py-5 sm:px-6 lg:px-10">
        {/* HEADER */}
        <header className="mb-7 flex items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
          <Link
            href="/"
            className="movie-logo whitespace-nowrap text-2xl text-red-600 sm:text-3xl"
          >
            MOVIES <span className="text-white">DEKH</span>
          </Link>

          <div className="flex items-center gap-4">
            <span className="hidden text-[10px] font-bold uppercase tracking-[3px] text-zinc-600 sm:inline">
              CINEMA TRADE ROOM
            </span>
            <Link
              href="/"
              className="rounded-full border border-white/15 px-5 py-2.5 text-[11px] font-bold tracking-wider text-zinc-300 transition hover:border-red-600 hover:bg-red-600/10 hover:text-white"
            >
              ← HOME
            </Link>
          </div>
        </header>

        {/* HERO + SEARCH */}
        <section className="bo-hero z-20 mb-10 rounded-[28px] border border-red-900/30 px-6 py-10 sm:px-10 sm:py-14 lg:px-14">
          <div className="relative z-10 w-full max-w-3xl">
            <div className="mb-5 flex items-center gap-2 text-[10px] font-black uppercase tracking-[3px] text-red-400 sm:text-xs">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500 shadow-[0_0_12px_#ef4444]" />
              Cinema Business & Analysis
            </div>

            <h1 className="text-4xl font-black leading-[1.08] tracking-tight sm:text-6xl lg:text-7xl">
              BOX OFFICE
              <br />
              <span className="text-red-600">INTELLIGENCE.</span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-7 text-zinc-400 sm:text-base">
              Explore movie collections, worldwide earnings, budgets,
              verdicts and the latest cinema business updates.
            </p>

            <div className="bo-search relative z-30 mt-8 max-w-2xl">
              <div className="relative">
                <span className="absolute left-5 top-1/2 -translate-y-1/2 text-xl text-zinc-500">
                  ⌕
                </span>

                <input
                  type="search"
                  value={search}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setShowSuggestions(true);
                  }}
                  placeholder="Search any movie for its Box Office report..."
                  className="w-full rounded-2xl border py-4 pl-14 pr-20 text-sm text-white outline-none transition placeholder:text-zinc-500"
                />

                {search && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setShowSuggestions(false);
                    }}
                    className="absolute right-5 top-1/2 -translate-y-1/2 text-[10px] font-black tracking-wider text-red-400 hover:text-white"
                  >
                    CLEAR
                  </button>
                )}
              </div>

              {showSuggestions && search.trim() && (
                <div className="absolute left-0 right-0 top-full mt-3 max-h-[420px] overflow-y-auto rounded-2xl border border-white/10 bg-[#151515] p-2 shadow-2xl">
                  {searchResults.length === 0 ? (
                    <p className="p-5 text-center text-sm text-zinc-500">
                      No movie found. Try another title.
                    </p>
                  ) : (
                    searchResults.map((movie) => {
                      const article = getArticleForMovie(movie, articles);

                      return (
                        <button
                          key={movie.id}
                          type="button"
                          onClick={() => openMovie(movie)}
                          className="flex w-full items-center gap-4 rounded-xl p-3 text-left transition hover:bg-white/5"
                        >
                          {movie.poster ? (
                            <img
                              src={movie.poster}
                              alt={movie.title}
                              className="h-16 w-12 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="flex h-16 w-12 items-center justify-center rounded-lg bg-zinc-800 text-[9px] text-zinc-500">
                              NO POSTER
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-white">
                              {movie.title}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                              {movie.year || "Year N/A"} • {movie.genre || "Movie"}
                            </p>
                            <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-red-400">
                              {article
                                ? "Read Box Office Report"
                                : "View Box Office Details"}
                            </p>
                          </div>

                          <span className="text-red-500">→</span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[10px] font-bold uppercase tracking-[1.5px] text-zinc-500">
              <span>INDIA COLLECTIONS</span>
              <span>WORLDWIDE REPORTS</span>
              <span>CINEMA NEWS</span>
            </div>
          </div>
        </section>

        {/* STATS */}
        <section className="mb-14 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="bo-stat rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-[2px] text-zinc-500">
                Movies Tracked
              </p>
              <span className="text-lg text-red-500">▣</span>
            </div>
            <p className="mt-4 text-3xl font-black text-white">
              {boxOfficeMovies.length.toLocaleString("en-IN")}
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              Movies with reports and collection data
            </p>
          </div>

          <div className="bo-stat rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-[2px] text-zinc-500">
                Highest Worldwide
              </p>
              <span className="text-lg text-green-400">↗</span>
            </div>
            <p className="mt-4 break-words text-2xl font-black text-green-400">
              {highestWorldwide ? amount(highestWorldwide) : "N/A"}
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              Top worldwide collection
            </p>
          </div>

          <div className="bo-stat rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-[2px] text-zinc-500">
                Highest India Net
              </p>
              <span className="text-lg text-red-500">₹</span>
            </div>
            <p className="mt-4 break-words text-2xl font-black text-red-500">
              {highestIndia ? amount(highestIndia) : "N/A"}
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              Top India net collection
            </p>
          </div>
        </section>

        {error && (
          <div className="mb-8 rounded-xl border border-red-800 bg-red-950/30 p-4 text-sm text-red-300">
            Could not load movies: {error}
          </div>
        )}

        {/* TRENDING MOVIES */}
        <section className="mb-16">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[3px] text-red-500">
                Worldwide Box Office Rankings
              </p>
              <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
                Box Office Trending Movies
              </h2>
              <p className="mt-2 text-sm text-zinc-500">
                Top movies ranked by worldwide box office collection.
              </p>
            </div>

            <span className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[10px] font-bold text-zinc-400">
              TOP {trendingMovies.length} MOVIES
            </span>
          </div>

          {trendingMovies.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#111] p-8 text-center text-sm text-zinc-500">
              Box Office Trending Movies will appear here when worldwide
              collection data is added.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {trendingMovies.map((movie, index) => {
                const daily = latestDailyByMovie.get(Number(movie.id));

                return (
                  <button
                    key={movie.id}
                    type="button"
                    onClick={() => openMovie(movie)}
                    className="bo-card group overflow-hidden rounded-2xl text-left"
                  >
                    <div className="relative aspect-[2/3] overflow-hidden bg-[#202020]">
                      {movie.poster ? (
                        <img
                          src={movie.poster}
                          alt={movie.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-zinc-600">
                          NO POSTER
                        </div>
                      )}

                      <div className="absolute left-3 top-3 rounded-lg border border-white/20 bg-black/75 px-3 py-1.5 text-xs font-black backdrop-blur-md">
                        #{index + 1}
                      </div>

                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent p-3 pt-14">
                        <p className="text-[9px] font-black uppercase tracking-[1.5px] text-red-400">
                          Worldwide Collection
                        </p>
                        <p className="mt-1 text-sm font-black text-green-400">
                          {amount(
                            daily?.worldwide_gross_total ??
                              movie.box_office_worldwide
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="p-3 sm:p-4">
                      <h3 className="line-clamp-2 text-sm font-bold transition group-hover:text-red-400">
                        {movie.title}
                      </h3>
                      <p className="mt-1 text-xs text-zinc-500">
                        {movie.year || "Year N/A"}
                      </p>

                      <div className="mt-3 border-t border-white/10 pt-3">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                          Box Office Verdict
                        </p>
                        <p className="mt-1 line-clamp-1 text-xs font-bold text-red-400">
                          {movie.box_office_status || "Verdict Awaited"}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* ALL TRACKED BOX OFFICE MOVIES */}
        <section className="mb-16">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[3px] text-red-500">
                Box Office Tracker
              </p>
              <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
                All Tracked Movies
              </h2>
              <p className="mt-2 text-sm text-zinc-500">
                Movies added to Box Office tracking, including titles awaiting collection updates.
              </p>
            </div>

            <span className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[10px] font-bold text-zinc-400">
              {boxOfficeMovies.length} TRACKED
            </span>
          </div>

          {boxOfficeMovies.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#111] p-8 text-center text-sm text-zinc-500">
              No tracked movies found.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {boxOfficeMovies.map((movie) => {
                const daily = latestDailyByMovie.get(Number(movie.id));

                return (
                  <button
                    key={movie.id}
                    type="button"
                    onClick={() => openMovie(movie)}
                    className="bo-card group overflow-hidden rounded-2xl text-left"
                  >
                    <div className="relative aspect-[2/3] overflow-hidden bg-[#202020]">
                      {movie.poster ? (
                        <img
                          src={movie.poster}
                          alt={movie.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-zinc-600">
                          NO POSTER
                        </div>
                      )}

                      <div className="absolute left-2 top-2 rounded-md border border-white/20 bg-black/75 px-2 py-1 text-[9px] font-bold text-red-400">
                        TRACKED
                      </div>

                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent p-3 pt-12">
                        <p className="text-[9px] font-bold uppercase tracking-wider text-zinc-400">
                          Worldwide
                        </p>
                        <p className="mt-1 text-sm font-black text-green-400">
                          {amount(
                            daily?.worldwide_gross_total ??
                              movie.box_office_worldwide
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="p-3 sm:p-4">
                      <h3 className="line-clamp-2 text-sm font-bold transition group-hover:text-red-400">
                        {movie.title}
                      </h3>
                      <p className="mt-1 text-xs text-zinc-500">
                        {movie.year || "Year N/A"}
                      </p>
                      <p className="mt-3 border-t border-white/10 pt-3 text-[10px] font-bold uppercase tracking-wider text-red-400">
                        {movie.box_office_status || "Tracking"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* LATEST MOVIES */}
        <section className="mb-16">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[3px] text-red-500">
                Fresh From Cinema
              </p>
              <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
                Latest Movies
              </h2>
              <p className="mt-2 text-sm text-zinc-500">
                Latest released movies from MOVIES DEKH.
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[10px] font-bold text-zinc-400">
              {latestMovies.length} MOVIES
            </span>
          </div>

          {latestMovies.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#111] p-8 text-center text-sm text-zinc-500">
              Latest movies will appear here.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {latestMovies.map((movie) => (
                <button
                  key={movie.id}
                  type="button"
                  onClick={() => openMovie(movie)}
                  className="bo-card group w-full overflow-hidden rounded-2xl text-left"
                >
                  <div className="relative aspect-[2/3] overflow-hidden bg-[#202020]">
                    {movie.poster ? (
                      <img
                        src={movie.poster}
                        alt={movie.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-zinc-600">
                        NO POSTER
                      </div>
                    )}

                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/50 to-transparent p-3 pt-12">
                      <span className="text-[9px] font-black uppercase tracking-[1.5px] text-red-400">
                        BOX OFFICE
                      </span>
                    </div>
                  </div>

                  <div className="p-3 sm:p-4">
                    <h3 className="line-clamp-2 text-sm font-bold transition group-hover:text-red-400">
                      {movie.title}
                    </h3>
                    <p className="mt-1 text-xs text-zinc-500">
                      {movie.year || "Year N/A"}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* LATEST NEWS */}
        <section id="latest-news" className="mb-16 scroll-mt-24">
          <div className="mb-7">
            <p className="text-[10px] font-black uppercase tracking-[3px] text-red-500">
              Latest Updates
            </p>
            <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
              Latest Cinema News
            </h2>
            <p className="mt-2 text-sm text-zinc-500">
              Stories and updates from the world of cinema.
            </p>
          </div>

          {filteredNews.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#111] p-8 text-center">
              <p className="text-sm text-zinc-500">
                Latest movie news will appear here after publishing from Admin.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredNews.map((article) => (
                <article
                  key={article.id}
                  className="bo-news overflow-hidden rounded-2xl"
                >
                  {article.thumbnail ? (
                    <img
                      src={article.thumbnail}
                      alt={article.headline || "Cinema News"}
                      className="h-48 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-48 items-center justify-center bg-gradient-to-br from-red-950 to-black text-2xl font-black text-red-600">
                      MOVIES DEKH
                    </div>
                  )}

                  <div className="p-5">
                    <p className="text-[10px] font-black uppercase tracking-[2px] text-red-500">
                      {article.industry || "Cinema News"}
                    </p>

                    <h3 className="mt-3 text-xl font-black leading-snug">
                      {article.headline}
                    </h3>

                    <p className="mt-3 line-clamp-4 text-sm leading-6 text-zinc-400">
                      {article.content || "Read the latest cinema update."}
                    </p>

                    <p className="mt-5 border-t border-white/10 pt-4 text-xs text-zinc-600">
                      {article.movie_title}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* FOOTER */}
        <footer className="border-t border-white/10 py-9 text-center">
          <Link href="/" className="movie-logo text-xl text-red-600">
            MOVIES <span className="text-white">DEKH</span>
          </Link>

          <p className="mt-3 text-xs text-zinc-600">
            Box Office Collections • Movie Reports • Cinema News
          </p>

          <p className="mt-2 text-[10px] text-zinc-700">
            © {today ? today.slice(0, 4) : "2026"} MOVIES DEKH
          </p>
        </footer>
      </div>

      {/* MOVIE BOX OFFICE POPUP */}
      {selectedMovie && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-6"
          onClick={() => setSelectedMovie(null)}
        >
          <div
            className="bo-modal relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-red-900/40 bg-[#101010]"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const movie = selectedMovie;

              const daily = latestDailyByMovie.get(Number(movie.id));

              const article = getArticleForMovie(movie, articles);

              const articleContent = getArticleContent(
                article,
                articleLanguage
              );

              const articleHeadline = getArticleHeadline(
                article,
                articleLanguage,
                movie.title
              );

              const hindi = articleLanguage === "hi";

              return (
                <>
                  <button
                    type="button"
                    onClick={() => setSelectedMovie(null)}
                    className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/80 text-2xl text-white transition hover:border-red-500 hover:bg-red-600"
                    aria-label="Close report"
                  >
                    ×
                  </button>

                  {/* MOVIE HEADER */}
                  <div className="grid sm:grid-cols-[220px_1fr]">
                    <div className="relative h-64 overflow-hidden bg-[#181818] sm:h-auto sm:min-h-[330px]">
                      {movie.poster ? (
                        <img
                          src={article?.thumbnail || movie.poster}
                          alt={movie.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full min-h-[250px] items-center justify-center text-xs text-zinc-600">
                          NO POSTER
                        </div>
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent sm:bg-gradient-to-r" />
                    </div>

                    <div className="p-6 sm:p-8">
                      <p className="text-[10px] font-black uppercase tracking-[3px] text-red-500">
                        MOVIES DEKH • BOX OFFICE REPORT
                      </p>

                      <h2 className="mt-4 pr-10 text-3xl font-black leading-tight sm:text-4xl">
                        {movie.title}
                      </h2>

                      <p className="mt-3 text-sm text-zinc-400">
                        {movie.year || "Year N/A"}
                        {movie.genre ? ` • ${movie.genre}` : ""}
                      </p>

                      <div className="mt-7 flex flex-wrap gap-2">
                        <span className="rounded-full border border-red-700/40 bg-red-950/40 px-4 py-2 text-xs font-bold text-red-400">
                          BOX OFFICE
                        </span>

                        <span className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-zinc-400">
                          {article ? "ARTICLE PUBLISHED" : "REPORT DETAILS"}
                        </span>
                      </div>

                      <div className="mt-7">
                        <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                          Box Office Verdict
                        </p>

                        <p className="mt-2 text-2xl font-black text-red-400">
                          {article?.verdict ||
                            movie.box_office_status ||
                            "Verdict Awaited"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* COLLECTION FIGURES */}
                  <div className="border-t border-white/10 p-5 sm:p-8">
                    <div className="mb-5">
                      <p className="text-[10px] font-bold uppercase tracking-[3px] text-red-500">
                        Collection Breakdown
                      </p>

                      <h3 className="mt-2 text-2xl font-black">
                        Box Office Collection
                      </h3>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {[
                        [
                          "India Net",
                          daily?.india_net_total ??
                            movie.box_office_india_net,
                        ],
                        [
                          "India Gross",
                          daily?.india_gross_total ??
                            movie.box_office_india_gross,
                        ],
                        [
                          "Worldwide",
                          daily?.worldwide_gross_total ??
                            movie.box_office_worldwide,
                        ],
                        ["Budget", movie.box_office_budget],
                      ].map(([label, value]) => (
                        <div
                          key={String(label)}
                          className="rounded-2xl border border-white/10 bg-[#181818] p-4"
                        >
                          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                            {label}
                          </p>

                          <p className="mt-3 break-words text-lg font-black text-white sm:text-xl">
                            {amount(value as number | string | null)}
                          </p>
                        </div>
                      ))}
                    </div>

                    {daily && (
                      <div className="mt-4 rounded-xl border border-white/10 bg-[#181818] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                              Daily Tracker Update
                            </p>

                            <p className="mt-2 text-sm font-bold text-white">
                              Day {daily.day_number ?? "N/A"} Collection:{" "}
                              {amount(daily.india_net_daily)}
                            </p>

                            <p className="mt-1 text-xs text-zinc-500">
                              Updated:{" "}
                              {daily.collection_date
                                ? new Date(
                                    `${daily.collection_date}T00:00:00`
                                  ).toLocaleDateString("en-IN")
                                : "Date unavailable"}
                            </p>

                            {daily.source_name && (
                              <p className="mt-1 text-xs text-zinc-500">
                                Source: {daily.source_name}
                              </p>
                            )}
                          </div>

                          {daily.source_url && (
                            <a
                              href={daily.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-bold text-red-400 hover:text-red-300"
                            >
                              VIEW SOURCE →
                            </a>
                          )}
                        </div>
                      </div>
                    )}

                    {/* ARTICLE */}
                    <div className="mt-8 border-t border-white/10 pt-7">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[3px] text-red-500">
                            Movie Report
                          </p>

                          <h3 className="mt-2 text-xl font-black">
                            Box Office Article
                          </h3>
                        </div>

                        {/* LANGUAGE SWITCHER */}
                        <div className="flex rounded-full border border-white/10 bg-[#1a1a1a] p-1">
                          <button
                            type="button"
                            onClick={() => setArticleLanguage("hi")}
                            className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${
                              hindi
                                ? "bg-red-600 text-white shadow-lg"
                                : "text-zinc-400 hover:text-white"
                            }`}
                          >
                            हिन्दी
                          </button>

                          <button
                            type="button"
                            onClick={() => setArticleLanguage("en")}
                            className={`rounded-full px-5 py-2.5 text-sm font-bold transition ${
                              !hindi
                                ? "bg-red-600 text-white shadow-lg"
                                : "text-zinc-400 hover:text-white"
                            }`}
                          >
                            English
                          </button>
                        </div>
                      </div>

                      <h3
                        className={`mt-7 text-2xl text-white sm:text-3xl ${
                          hindi
                            ? "article-hindi-heading"
                            : "article-english-heading"
                        }`}
                      >
                        {articleHeadline}
                      </h3>

                      {articleContent ? (
                        <div
                          className={`mt-6 whitespace-pre-wrap text-[16px] text-zinc-300 sm:text-[17px] ${
                            hindi ? "article-hindi" : "article-english"
                          }`}
                        >
                          {articleContent}
                        </div>
                      ) : (
                        <div className="mt-5 rounded-2xl border border-yellow-700/30 bg-yellow-950/20 p-5">
                          <p className="text-sm font-bold text-yellow-400">
                            {hindi
                              ? "इस भाषा में Article उपलब्ध नहीं है"
                              : "Article Not Available In This Language"}
                          </p>

                          <p className="mt-2 text-sm leading-7 text-zinc-400">
                            {hindi
                              ? "Admin Panel में इस Movie का Hindi Article लिखकर Publish करें। आप ऊपर English बटन दबाकर English Article भी पढ़ सकते हैं।"
                              : "Publish the English article for this movie from the Admin Panel. You can also select Hindi above to read the Hindi article."}
                          </p>
                        </div>
                      )}

                      {article?.created_at && (
                        <p className="mt-5 text-xs text-zinc-600">
                          Report updated:{" "}
                          {new Date(article.created_at).toLocaleDateString(
                            "en-IN"
                          )}
                        </p>
                      )}

                      <div className="mt-7 rounded-xl border border-white/10 bg-black/40 p-4">
                        <p className="text-xs leading-6 text-zinc-500">
                          Collection figures are based on the data entered
                          in MOVIES DEKH. Figures may change as updated
                          reports are published.
                        </p>
                      </div>
                    </div>

                    <div className="mt-7 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setSelectedMovie(null)}
                        className="rounded-full bg-red-600 px-7 py-3 text-xs font-black tracking-wider transition hover:bg-red-700"
                      >
                        CLOSE REPORT
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </main>
  );
}
