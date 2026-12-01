
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import * as BoxOfficeTrackerModule from "../BoxOfficeTracker";

const BoxOfficeTracker =
  (BoxOfficeTrackerModule as any).default ||
  (BoxOfficeTrackerModule as any).BoxOfficeTracker ||
  (BoxOfficeTrackerModule as any).default?.default;

type Movie = {
  id: number;
  title: string;
  slug: string;
  year: string | null;
  category: string | null;
  poster: string | null;
  rating: string | null;
  genre: string | null;
  director: string | null;
  language: string | null;
  quality: string | null;
  story: string | null;
  screenshots: string[] | null;
  trailer_url: string | null;
  viewing_url: string | null;
  platforms: string[] | null;
  box_office_india_net: number | null;
  box_office_india_gross: number | null;
  box_office_worldwide: number | null;
  box_office_budget: number | null;
  box_office_status: string | null;
  production_country: string | null;
  content_type: string | null;
  release_date: string | null;
  backdrop: string | null;
  tagline: string | null;
  runtime: string | null;
  certification: string | null;
  production_companies: string | null;
  platform_links: { name: string; label?: string; url: string }[] | null;
};

type ArticleForm = {
  headline_hi: string;
  headline_en: string;
  article_content_hi: string;
  article_content_en: string;
  status: string;
};

type Article = {
  id: number;
  movie_id: number | null;
  movie_title: string | null;
  headline_hi: string | null;
  headline_en: string | null;
  headline: string | null;
  article_content_hi: string | null;
  article_content_en: string | null;
  article_content: string | null;
  content: string | null;
  status: string | null;
};

type TMDBDetails = {
  media_type: string;
  title: string;
  year: string;
  poster: string;
  rating: string;
  genre: string;
  director: string;
  language: string;
  country: string;
  story: string;
  platforms: string[];
  content_type: string;
  release_date: string;
  backdrop: string;
  tagline: string;
  runtime: string;
  certification: string;
  production_companies: string;
  platform_links: { name: string; label?: string; url: string }[];
};

type AdminTab = "movie" | "boxoffice" | "article";

const ADMIN_USER_ID = "08a320da-e4f1-4a9a-aef3-ffab8a9b20df";

const genreOptions = [
  "Reality Competitions", "Free", "Drama", "JustWatch TV",
  "Heist", "Fantasy", "Superhero", "Social Experiments",
  "Raunchy Female Comedy", "Young Adult Dystopia", "Crime",
  "Best Picture Winners", "Romance", "Festival Darlings",
  "Holiday RomComs", "Apocalyptic Drama", "Animation",
  "Sci-Fi Comedy", "Stop-Motion And Claymation",
  "Science-Fiction", "Action", "Adventure", "Thriller",
  "Comedy", "Horror", "Mystery", "Documentary", "Family",
  "History", "Music", "War", "Western",
];

const emptyForm = {
  title: "",
  slug: "",
  year: "",
  category: "",
  poster: "",
  rating: "",
  genre: "",
  director: "",
  language: "",
  production_country: "",
  content_type: "MOVIE",
  release_date: "",
  backdrop: "",
  tagline: "",
  runtime: "",
  certification: "",
  production_companies: "",
  platform_links: "",
  quality: "",
  story: "",
  screenshots: "",
  trailer_url: "",
  viewing_url: "",
  platforms: "",
  box_office_india_net: "",
  box_office_india_gross: "",
  box_office_worldwide: "",
  box_office_budget: "",
  box_office_status: "",
};

const emptyArticle: ArticleForm = {
  headline_hi: "",
  headline_en: "",
  article_content_hi: "",
  article_content_en: "",
  status: "DRAFT",
};

function makeSlug(value: string) {
  return value.toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function numberOrNull(value: string) {
  if (!value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export default function AdminDashboard() {
  const router = useRouter();

  const [movies, setMovies] = useState<Movie[]>([]);
  const [movieSearch, setMovieSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [articleForm, setArticleForm] = useState<ArticleForm>(emptyArticle);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fetchingTmdb, setFetchingTmdb] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [activeTab, setActiveTab] = useState<AdminTab>("movie");

  const inputClass =
    "w-full rounded-xl border border-zinc-700/80 bg-[#090909] p-3.5 text-white outline-none transition placeholder:text-zinc-600 focus:border-red-500 focus:ring-2 focus:ring-red-600/15";

  async function loadMovies() {
    setMessage("");

    try {
      const pageSize = 1000;
      let allMovies: Movie[] = [];
      let from = 0;

      while (true) {
        const { data, error } = await supabase
          .from("movies")
          .select("*")
          .order("id", { ascending: false })
          .range(from, from + pageSize - 1);

        if (error) throw error;

        const batch = (data || []) as Movie[];
        allMovies = [...allMovies, ...batch];

        if (batch.length < pageSize) break;
        from += pageSize;
      }

      setMovies(allMovies);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? "Movies load error: " + error.message
          : "Movies load nahi hui."
      );
    }
  }

  useEffect(() => {
    async function checkLogin() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/admin");
        return;
      }

      if (user.id !== ADMIN_USER_ID) {
        await supabase.auth.signOut();
        router.replace("/admin");
        return;
      }

      await loadMovies();
      setLoading(false);
    }

    checkLogin();
  }, [router]);

  function updateField(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "title" ? { slug: makeSlug(value) } : {}),
    }));
  }

  async function fetchTmdbDetails() {
    const title = form.title.trim();

    if (!title) {
      setMessage("Pehle Movie Title enter karo.");
      return;
    }

    setFetchingTmdb(true);
    setMessage("");

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      const accessToken = sessionData.session?.access_token;

      if (sessionError || !accessToken) {
        throw new Error("Admin session nahi mili. Dobara login karo.");
      }

      const response = await fetch(
        `/api/tmdb?query=${encodeURIComponent(title)}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "TMDB details nahi mil payi.");
      }

      const details = data as TMDBDetails;

      setForm((previous) => ({
        ...previous,
        title: details.title || previous.title,
        slug: makeSlug(details.title || previous.title),
        year: details.year || previous.year,
        poster: details.poster || previous.poster,
        rating: details.rating || previous.rating,
        genre: details.genre || previous.genre,
        director: details.director || previous.director,
        language: details.language || previous.language,
        production_country: details.country || previous.production_country,
        content_type: details.content_type || previous.content_type,
        release_date: details.release_date || previous.release_date,
        backdrop: details.backdrop || previous.backdrop,
        tagline: details.tagline || previous.tagline,
        runtime: details.runtime || previous.runtime,
        certification: details.certification || previous.certification,
        production_companies: details.production_companies || previous.production_companies,
        story: details.story || previous.story,
        platforms: details.platforms?.length
          ? details.platforms.join(", ")
          : previous.platforms,
      }));

      setMessage(
        `TMDB details mil gayi (${details.media_type}). Details check karke save karo.`
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "TMDB fetch error."
      );
    } finally {
      setFetchingTmdb(false);
    }
  }

  function toggleGenre(genre: string, checked: boolean) {
    setForm((previous) => {
      const selected = previous.genre
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      const updated = checked
        ? [...selected.filter((item) => item !== genre), genre]
        : selected.filter((item) => item !== genre);

      return { ...previous, genre: updated.join(", ") };
    });
  }

  async function editMovie(movie: Movie) {
    setEditingId(movie.id);
    setActiveTab("movie");
    setMessage("Loading movie and article...");

    setForm({
      title: movie.title || "",
      slug: movie.slug || "",
      year: movie.year || "",
      category: movie.category || "",
      poster: movie.poster || "",
      rating: movie.rating || "",
      genre: movie.genre || "",
      director: movie.director || "",
      language: movie.language || "",
      production_country: movie.production_country || "",
      content_type: movie.content_type || "MOVIE",
      release_date: movie.release_date || "",
      backdrop: movie.backdrop || "",
      tagline: movie.tagline || "",
      runtime: movie.runtime || "",
      certification: movie.certification || "",
      production_companies: movie.production_companies || "",
      platform_links: Array.isArray(movie.platform_links)
        ? movie.platform_links.map((item) => `${item.name} | ${item.label || "WATCH NOW"} | ${item.url}`).join("\n")
        : "",
      quality: movie.quality || "",
      story: movie.story || "",
      screenshots: movie.screenshots?.join("\n") || "",
      trailer_url: movie.trailer_url || "",
      viewing_url: movie.viewing_url || "",
      platforms: movie.platforms?.join(", ") || "",
      box_office_india_net: movie.box_office_india_net?.toString() || "",
      box_office_india_gross: movie.box_office_india_gross?.toString() || "",
      box_office_worldwide: movie.box_office_worldwide?.toString() || "",
      box_office_budget: movie.box_office_budget?.toString() || "",
      box_office_status: movie.box_office_status || "",
    });

    try {
      const { data, error } = await supabase
        .from("box_office_articles")
        .select("*")
        .eq("movie_id", movie.id)
        .order("updated_at", { ascending: false })
        .limit(1);

      if (error) throw error;

      const article = data?.[0] as Article | undefined;

      if (article) {
        setArticleForm({
          headline_hi: article.headline_hi || "",
          headline_en: article.headline_en || article.headline || "",
          article_content_hi: article.article_content_hi || "",
          article_content_en:
            article.article_content_en ||
            article.article_content ||
            article.content ||
            "",
          status: article.status || "DRAFT",
        });
      } else {
        setArticleForm(emptyArticle);
      }

      setMessage("Editing: " + movie.title);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? "Article load error: " + error.message
          : "Article load nahi ho paya."
      );
      setArticleForm(emptyArticle);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setArticleForm(emptyArticle);
    setActiveTab("movie");
    setMessage("Edit cancelled.");
  }

  async function saveMovie(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.title.trim()) {
      setActiveTab("movie");
      setMessage("Movie title zaroor bharna hai.");
      return;
    }

    if (
      articleForm.headline_hi.trim() ||
      articleForm.headline_en.trim() ||
      articleForm.article_content_hi.trim() ||
      articleForm.article_content_en.trim()
    ) {
      if (
        !articleForm.headline_hi.trim() ||
        !articleForm.headline_en.trim() ||
        !articleForm.article_content_hi.trim() ||
        !articleForm.article_content_en.trim()
      ) {
        setActiveTab("article");
        setMessage(
          "Article likhna shuru kiya hai to Hindi aur English ke chaaron fields bharna zaroori hai."
        );
        return;
      }
    }

    setSaving(true);
    setMessage("");

    try {
      const platformLinks = form.platform_links
        .split("\n")
        .map((line) => {
          const [name = "", label = "", url = ""] = line.split("|").map((item) => item.trim());
          return { name, label: label || "WATCH NOW", url };
        })
        .filter((item) => item.name && /^https?:\/\//i.test(item.url));
      const platformNames = form.platforms.split(",").map((item) => item.trim()).filter(Boolean);
      const allPlatforms = Array.from(new Set([...platformNames, ...platformLinks.map((item) => item.name)]));
      const movieData = {
        title: form.title.trim(),
        slug: makeSlug(form.slug || form.title),
        year: form.year || null,
        category: form.category || null,
        poster: form.poster || null,
        rating: form.rating || null,
        genre: form.genre || null,
        director: form.director || null,
        language: form.language || null,
        production_country: form.production_country || null,
        content_type: form.content_type || "MOVIE",
        release_date: form.release_date || null,
        backdrop: form.backdrop || null,
        tagline: form.tagline || null,
        runtime: form.runtime || null,
        certification: form.certification || null,
        production_companies: form.production_companies || null,
        platform_links: platformLinks,
        quality: form.quality || null,
        story: form.story || null,
        screenshots: form.screenshots
          .split("\n").map((url) => url.trim()).filter(Boolean),
        trailer_url: form.trailer_url || null,
        viewing_url: form.viewing_url || null,
        platforms: allPlatforms,
        box_office_india_net: numberOrNull(form.box_office_india_net),
        box_office_india_gross: numberOrNull(form.box_office_india_gross),
        box_office_worldwide: numberOrNull(form.box_office_worldwide),
        box_office_budget: numberOrNull(form.box_office_budget),
        box_office_status: form.box_office_status || null,
      };

      let movieId = editingId;
      let movieError: any = null;

      if (editingId !== null) {
        const result = await supabase
          .from("movies")
          .update(movieData)
          .eq("id", editingId)
          .select("id")
          .maybeSingle();

        movieError = result.error;

        if (!movieError && !result.data) {
          throw new Error("Movie update nahi hui. Supabase RLS policy ya Movie ID check karein.");
        }
      } else {
        const result = await supabase
          .from("movies")
          .insert([movieData])
          .select("id")
          .single();

        movieError = result.error;
        movieId = result.data?.id ?? null;
      }

      if (movieError) throw movieError;
      if (movieId === null) {
        throw new Error("Movie save ho gayi lekin Movie ID nahi mili.");
      }

      const hasArticle = Boolean(
        articleForm.headline_hi.trim() ||
        articleForm.headline_en.trim() ||
        articleForm.article_content_hi.trim() ||
        articleForm.article_content_en.trim()
      );

      if (hasArticle) {
        const releaseYear = Number(form.year);

        const articleData = {
          movie_id: movieId,
          movie_title: form.title.trim(),
          slug: `${makeSlug(form.slug || form.title)}-box-office`,
          article_type: "REPORT",
          headline: articleForm.headline_en.trim(),
          headline_hi: articleForm.headline_hi.trim(),
          headline_en: articleForm.headline_en.trim(),
          thumbnail: form.poster || null,
          industry: form.category || null,
          content: articleForm.article_content_en.trim(),
          article_content: articleForm.article_content_en.trim(),
          article_content_hi: articleForm.article_content_hi.trim(),
          article_content_en: articleForm.article_content_en.trim(),
          india_collection: numberOrNull(form.box_office_india_net),
          worldwide_collection: numberOrNull(form.box_office_worldwide),
          budget: numberOrNull(form.box_office_budget),
          verdict: form.box_office_status || null,
          release_year:
            Number.isInteger(releaseYear) && releaseYear > 0
              ? releaseYear
              : null,
          status: articleForm.status,
          published_at:
            articleForm.status === "PUBLISHED"
              ? new Date().toISOString()
              : null,
          updated_at: new Date().toISOString(),
        };

        const { data: existingArticles, error: lookupError } = await supabase
          .from("box_office_articles")
          .select("id")
          .eq("movie_id", movieId)
          .order("updated_at", { ascending: false })
          .limit(1);

        if (lookupError) throw lookupError;

        if (existingArticles && existingArticles.length > 0) {
          const { error } = await supabase
            .from("box_office_articles")
            .update(articleData)
            .eq("id", existingArticles[0].id);

          if (error) throw error;
        } else {
          const { error } = await supabase
            .from("box_office_articles")
            .insert([articleData]);

          if (error) throw error;
        }
      }

      setMessage(
        editingId !== null
          ? "SUCCESS: Movie aur article update ho gaye!"
          : "SUCCESS: Movie aur article save ho gaye!"
      );

      setEditingId(null);
      setForm(emptyForm);
      setArticleForm(emptyArticle);
      setActiveTab("movie");

      await loadMovies();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? "Save Error: " + error.message
          : "Movie save nahi ho payi."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteMovie(movie: Movie) {
    const confirmed = window.confirm(
      `Kya "${movie.title}" movie delete karni hai? Is action ko undo nahi kar sakte.`
    );

    if (!confirmed) return;

    setMessage("");

    const { error } = await supabase
      .from("movies")
      .delete()
      .eq("id", movie.id);

    if (error) {
      setMessage("Delete Error: " + error.message);
    } else {
      setMessage(
        "Movie delete ho gayi. Uske article ko alag se delete nahi kiya gaya."
      );

      if (editingId === movie.id) cancelEdit();

      await loadMovies();
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/admin");
  }

  const filteredMovies = movies.filter((movie) => {
    const search = movieSearch.trim().toLowerCase();

    if (!search) return false;

    return (
      movie.title?.toLowerCase().includes(search) ||
      movie.year?.toLowerCase().includes(search) ||
      movie.category?.toLowerCase().includes(search) ||
      movie.genre?.toLowerCase().includes(search) ||
      movie.director?.toLowerCase().includes(search) ||
      movie.language?.toLowerCase().includes(search) ||
      movie.production_country?.toLowerCase().includes(search) ||
      movie.platforms?.some((platform) =>
        platform.toLowerCase().includes(search)
      )
    );
  });

  const selectedGenres = form.genre
    .split(",").map((item) => item.trim()).filter(Boolean);

  const availableGenres = Array.from(
    new Set([...genreOptions, ...selectedGenres])
  );

  const tabs = [
    { id: "movie" as AdminTab, number: "01", title: "MOVIE DETAILS", subtitle: "Basic information" },
    { id: "boxoffice" as AdminTab, number: "02", title: "BOX OFFICE", subtitle: "Financial report" },
    { id: "article" as AdminTab, number: "03", title: "ARTICLE", subtitle: "Hindi & English" },
  ];

  if (loading) {
    return (
      <main className="min-h-screen bg-[#090909] p-10 text-white">
        Loading dashboard...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090909] p-5 text-white md:p-8">
      <div className="mx-auto max-w-5xl">

        <header className="mb-10 flex items-center justify-between">
          <h1 className="text-2xl font-bold">
            MOVIES <span className="text-red-600">DEKH</span>
          </h1>

          <button
            onClick={logout}
            className="rounded-xl border border-red-600/40 bg-red-600/10 px-5 py-2.5 text-sm font-bold text-red-400 transition hover:bg-red-600 hover:text-white"
          >
            Logout
          </button>
        </header>

        <h2 className="mb-2 text-3xl font-bold">Admin Dashboard</h2>
        <p className="mb-8 text-zinc-400">
          Manage movies, articles and box office reports.
        </p>

        {/* BULK MOVIE UPLOAD */}
        <section className="mb-8 overflow-hidden rounded-2xl border border-red-700/40 bg-gradient-to-r from-[#250909] to-[#111111] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-red-500">
                Admin Tools
              </p>

              <h3 className="text-xl font-black sm:text-2xl">
                BULK MOVIE <span className="text-red-600">UPLOAD</span>
              </h3>

              <p className="mt-2 text-sm text-zinc-400">
                Ek saath multiple movies add aur manage karo.
              </p>
            </div>

            <button
              type="button"
              onClick={() => router.push("/admin/bulk")}
              className="shrink-0 rounded-xl bg-red-600 px-6 py-3 text-sm font-black text-white transition hover:bg-red-700"
            >
              OPEN BULK UPLOAD →
            </button>
          </div>
        </section>

        {/* MODERN MOVIE MANAGEMENT */}
        <section className="mb-8 overflow-hidden rounded-2xl border border-zinc-800 bg-[#131313] shadow-2xl shadow-black/30">

          {/* SECTION HEADER */}
          <div className="border-b border-zinc-800 bg-gradient-to-r from-[#1d1010] via-[#171313] to-[#131313] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="mb-2 text-[11px] font-black uppercase tracking-[3px] text-red-500">
                  Content Management
                </p>

                <h3 className="text-2xl font-black sm:text-3xl">
                  {editingId !== null ? "EDIT MOVIE" : "ADD NEW"}{" "}
                  <span className="text-red-600">
                    {editingId !== null ? "& CONTENT" : "MOVIE"}
                  </span>
                </h3>

                <p className="mt-2 text-sm text-zinc-400">
                  Movie details, financial report aur article ek hi jagah manage karo.
                </p>
              </div>

              {editingId !== null && (
                <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-4 py-2 text-xs font-bold text-blue-400">
                  EDITING MODE
                </span>
              )}
            </div>
          </div>

          <form onSubmit={saveMovie}>

            {/* MODERN TABS */}
            <div className="grid grid-cols-3 border-b border-zinc-800 bg-[#0d0d0d]">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex min-w-0 flex-col items-center justify-center gap-1 px-2 py-5 text-center transition sm:flex-row sm:gap-3 sm:py-6 ${
                    activeTab === tab.id
                      ? "bg-red-950/20 text-white"
                      : "text-zinc-500 hover:bg-white/[0.03] hover:text-zinc-300"
                  }`}
                >
                  <span className={`text-xs font-black sm:text-sm ${
                    activeTab === tab.id ? "text-red-500" : "text-zinc-600"
                  }`}>
                    {tab.number}
                  </span>

                  <span className="min-w-0">
                    <span className="block text-[10px] font-black tracking-wide sm:text-xs">
                      {tab.title}
                    </span>
                    <span className="mt-1 hidden text-[10px] text-zinc-500 sm:block">
                      {tab.subtitle}
                    </span>
                  </span>

                  {activeTab === tab.id && (
                    <span className="absolute bottom-0 left-0 h-[3px] w-full bg-red-600 shadow-[0_0_12px_rgba(220,38,38,0.5)]" />
                  )}
                </button>
              ))}
            </div>

            {/* TAB CONTENT */}
            <div className="p-5 sm:p-7">

              {/* MOVIE DETAILS TAB */}
              {activeTab === "movie" && (
                <div className="space-y-5">
                  <div className="mb-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-red-500">
                      Step 01
                    </p>
                    <h4 className="mt-1 text-xl font-bold">Movie Information</h4>
                    <p className="mt-1 text-sm text-zinc-500">
                      Movie ka title enter karo aur TMDB se details fetch kar sakte ho.
                    </p>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">Movie Title *</label>
                    <input
                      name="title"
                      value={form.title}
                      onChange={updateField}
                      placeholder="Movie Title (Example: Jawan)"
                      required
                      className={inputClass}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={fetchTmdbDetails}
                    disabled={fetchingTmdb || !form.title.trim()}
                    className="w-full rounded-xl border border-red-600/50 bg-red-600/10 p-3.5 font-bold text-red-400 transition hover:bg-red-600 hover:text-white disabled:opacity-50"
                  >
                    {fetchingTmdb ? "FETCHING DETAILS..." : "✦ AUTO FETCH FROM TMDB"}
                  </button>

                  <p className="text-xs text-zinc-500">
                    Title enter karo, TMDB se details lao aur check karke save karo.
                  </p>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Movie Slug</label>
                      <input name="slug" value={form.slug} onChange={updateField} placeholder="Movie Slug" required className={inputClass} />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">Release Year</label>
                      <input name="year" value={form.year} onChange={updateField} placeholder="Release Year" className={inputClass} />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">Category</label>
                      <input name="category" value={form.category} onChange={updateField} placeholder="Hollywood / Bollywood" className={inputClass} />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">TMDB Rating</label>
                      <input name="rating" value={form.rating} onChange={updateField} placeholder="TMDB Rating" className={inputClass} />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">Poster Image URL</label>
                    <input name="poster" value={form.poster} onChange={updateField} placeholder="Poster Image URL" className={inputClass} />
                  </div>

                  {/* GENRES */}
                  <div className="rounded-2xl border border-zinc-800 bg-[#0b0b0b] p-4 sm:p-5">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-bold">Categories / Genres</h4>
                        <p className="mt-1 text-xs text-zinc-500">Movie ke genres select karo.</p>
                      </div>

                      <span className="rounded-full border border-red-600/30 bg-red-600/10 px-3 py-1.5 text-xs font-bold text-red-400">
                        {selectedGenres.length} Selected
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                      {availableGenres.map((genre) => (
                        <label
                          key={genre}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${
                            selectedGenres.includes(genre)
                              ? "border-red-600/60 bg-red-950/40 text-white"
                              : "border-zinc-800 bg-[#151515] text-zinc-400 hover:border-zinc-600"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selectedGenres.includes(genre)}
                            onChange={(e) => toggleGenre(genre, e.target.checked)}
                            className="h-4 w-4 accent-red-600"
                          />
                          {genre}
                        </label>
                      ))}
                    </div>

                    <p className="mt-4 text-sm text-red-400">
                      {selectedGenres.join(", ") || "No genre selected"}
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Director</label>
                      <input name="director" value={form.director} onChange={updateField} placeholder="Director" className={inputClass} />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">Original Language Code</label>
                      <input name="language" value={form.language} onChange={updateField} placeholder="Example: hi" className={inputClass} />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">Production Country Code</label>
                      <input
                        name="production_country"
                        value={form.production_country}
                        onChange={updateField}
                        placeholder="IN, US, KR"
                        className={inputClass}
                      />
                      <p className="mt-2 text-xs text-zinc-500">
                        Website language: {form.production_country.trim().toUpperCase() === "IN" ? "Hindi" : form.production_country.trim() ? "English" : "Select country"}
                      </p>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold">Quality</label>
                      <input name="quality" value={form.quality} onChange={updateField} placeholder="1080p / 720p" className={inputClass} />
                    </div>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">Movie Story</label>
                    <textarea name="story" value={form.story} onChange={updateField} placeholder="Movie Story" rows={5} className={inputClass} />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">Movie Screenshots (One URL per line)</label>
                    <textarea name="screenshots" value={form.screenshots} onChange={updateField} placeholder={"Screenshot URL 1\nScreenshot URL 2"} rows={4} className={inputClass} />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">YouTube Trailer URL</label>
                    <input name="trailer_url" value={form.trailer_url} onChange={updateField} placeholder="YouTube Trailer URL" className={inputClass} />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">Official Viewing URL</label>
                    <input name="viewing_url" value={form.viewing_url} onChange={updateField} placeholder="Official OTT / content URL" className={inputClass} />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">OTT Platforms (comma separated)</label>
                    <input name="platforms" value={form.platforms} onChange={updateField} placeholder="Netflix, Prime Video, JioHotstar, ZEE5, SonyLIV" className={inputClass} />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Content Type</label>
                      <select name="content_type" value={form.content_type} onChange={updateField} className={inputClass}>
                        <option value="MOVIE">Movie</option>
                        <option value="TV_SHOW">TV Show</option>
                        <option value="WEB_SERIES">Web Series</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Release Date</label>
                      <input type="date" name="release_date" value={form.release_date} onChange={updateField} className={inputClass} />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Backdrop Image URL</label>
                      <input name="backdrop" value={form.backdrop} onChange={updateField} placeholder="Backdrop URL" className={inputClass} />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Tagline</label>
                      <input name="tagline" value={form.tagline} onChange={updateField} placeholder="Movie tagline" className={inputClass} />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Runtime (minutes)</label>
                      <input name="runtime" value={form.runtime} onChange={updateField} placeholder="Example: 142" className={inputClass} />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Certification</label>
                      <input name="certification" value={form.certification} onChange={updateField} placeholder="U / UA 16+ / A" className={inputClass} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-semibold">Production Companies</label>
                      <input name="production_companies" value={form.production_companies} onChange={updateField} placeholder="Production company names" className={inputClass} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-semibold">Direct OTT Links (One per line)</label>
                      <textarea
                        name="platform_links"
                        value={form.platform_links}
                        onChange={updateField}
                        placeholder={"Netflix | WATCH NOW | https://www.netflix.com/title/...\nPrime Video | WATCH NOW | https://www.primevideo.com/detail/..."}
                        rows={4}
                        className={inputClass}
                      />
                      <p className="mt-2 text-xs text-zinc-500">Format: Platform Name | Button Label | Official URL</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("boxoffice")}
                    className="w-full rounded-xl bg-zinc-800 p-3.5 font-bold text-white transition hover:bg-zinc-700"
                  >
                    NEXT: BOX OFFICE REPORT →
                  </button>
                </div>
              )}

              {/* BOX OFFICE TAB */}
              {activeTab === "boxoffice" && (
                <div className="space-y-5">
                  <div className="mb-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-red-500">
                      Step 02
                    </p>
                    <h4 className="mt-1 text-xl font-bold">Box Office Collection</h4>
                    <p className="mt-1 text-sm text-zinc-500">
                      Financial figures manually enter karo. Amount ₹ Crores (Cr) mein rakho.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {[
                      ["India Net Collection (₹ Cr)", "box_office_india_net", "Example: 100"],
                      ["India Gross Collection (₹ Cr)", "box_office_india_gross", "Example: 120"],
                      ["Worldwide Collection (₹ Cr)", "box_office_worldwide", "Example: 250"],
                      ["Movie Budget (₹ Cr)", "box_office_budget", "Example: 80"],
                    ].map(([label, name, placeholder]) => (
                      <div key={name} className="rounded-xl border border-zinc-800 bg-[#0c0c0c] p-4">
                        <label className="mb-2 block text-sm font-semibold">{label}</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          name={name}
                          value={form[name as keyof typeof form]}
                          onChange={updateField}
                          placeholder={placeholder}
                          className={inputClass}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-zinc-800 bg-[#0c0c0c] p-4">
                    <label className="mb-2 block text-sm font-semibold">Box Office Verdict</label>
                    <select
                      name="box_office_status"
                      value={form.box_office_status}
                      onChange={updateField}
                      className={inputClass}
                    >
                      <option value="">Select Verdict</option>
                      <option value="Blockbuster">Blockbuster</option>
                      <option value="Super Hit">Super Hit</option>
                      <option value="Hit">Hit</option>
                      <option value="Average">Average</option>
                      <option value="Below Average">Below Average</option>
                      <option value="Flop">Flop</option>
                      <option value="Disaster">Disaster</option>
                      <option value="Not Available">Not Available</option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => setActiveTab("movie")}
                      className="w-full rounded-xl border border-zinc-700 bg-zinc-800 p-3.5 font-bold transition hover:bg-zinc-700"
                    >
                      ← BACK TO MOVIE
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab("article")}
                      className="w-full rounded-xl bg-zinc-800 p-3.5 font-bold transition hover:bg-zinc-700"
                    >
                      NEXT: ARTICLE →
                    </button>
                  </div>
                </div>
              )}

              {/* ARTICLE TAB */}
              {activeTab === "article" && (
                <div className="space-y-5">
                  <div className="mb-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-purple-400">
                      Step 03
                    </p>
                    <h4 className="mt-1 text-xl font-bold">Box Office Article</h4>
                    <p className="mt-1 text-sm text-zinc-500">
                      Hindi aur English mein apni report khud likho. Article optional hai.
                    </p>
                  </div>

                  <div className="rounded-xl border border-orange-900/40 bg-[#100b0c] p-4 sm:p-5">
                    <label className="mb-2 block font-bold text-orange-300">Hindi Headline</label>
                    <input
                      value={articleForm.headline_hi}
                      onChange={(e) => setArticleForm((p) => ({ ...p, headline_hi: e.target.value }))}
                      placeholder="Hindi headline"
                      className={inputClass}
                    />
                  </div>

                  <div className="rounded-xl border border-blue-900/40 bg-[#0b0d12] p-4 sm:p-5">
                    <label className="mb-2 block font-bold text-blue-300">English Headline</label>
                    <input
                      value={articleForm.headline_en}
                      onChange={(e) => setArticleForm((p) => ({ ...p, headline_en: e.target.value }))}
                      placeholder="English headline"
                      className={inputClass}
                    />
                  </div>

                  <div className="rounded-xl border border-orange-900/40 bg-[#100b0c] p-4 sm:p-5">
                    <label className="mb-2 block font-bold text-orange-300">Hindi Article Content</label>
                    <textarea
                      rows={12}
                      value={articleForm.article_content_hi}
                      onChange={(e) => setArticleForm((p) => ({ ...p, article_content_hi: e.target.value }))}
                      placeholder="Yahan poora Hindi Box Office article likho..."
                      className={inputClass}
                    />
                  </div>

                  <div className="rounded-xl border border-blue-900/40 bg-[#0b0d12] p-4 sm:p-5">
                    <label className="mb-2 block font-bold text-blue-300">English Article Content</label>
                    <textarea
                      rows={12}
                      value={articleForm.article_content_en}
                      onChange={(e) => setArticleForm((p) => ({ ...p, article_content_en: e.target.value }))}
                      placeholder="Write your complete English Box Office article here..."
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold">Article Status</label>
                    <select
                      value={articleForm.status}
                      onChange={(e) => setArticleForm((p) => ({ ...p, status: e.target.value }))}
                      className={inputClass}
                    >
                      <option value="DRAFT">DRAFT</option>
                      <option value="PUBLISHED">PUBLISHED</option>
                    </select>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Content Type</label>
                      <select name="content_type" value={form.content_type} onChange={updateField} className={inputClass}>
                        <option value="MOVIE">Movie</option>
                        <option value="TV_SHOW">TV Show</option>
                        <option value="WEB_SERIES">Web Series</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Release Date</label>
                      <input type="date" name="release_date" value={form.release_date} onChange={updateField} className={inputClass} />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Backdrop Image URL</label>
                      <input name="backdrop" value={form.backdrop} onChange={updateField} placeholder="Backdrop URL" className={inputClass} />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Tagline</label>
                      <input name="tagline" value={form.tagline} onChange={updateField} placeholder="Movie tagline" className={inputClass} />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Runtime (minutes)</label>
                      <input name="runtime" value={form.runtime} onChange={updateField} placeholder="Example: 142" className={inputClass} />
                    </div>
                    <div>
                      <label className="mb-2 block text-sm font-semibold">Certification</label>
                      <input name="certification" value={form.certification} onChange={updateField} placeholder="U / UA 16+ / A" className={inputClass} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-semibold">Production Companies</label>
                      <input name="production_companies" value={form.production_companies} onChange={updateField} placeholder="Production company names" className={inputClass} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-2 block text-sm font-semibold">Direct OTT Links (One per line)</label>
                      <textarea
                        name="platform_links"
                        value={form.platform_links}
                        onChange={updateField}
                        placeholder={"Netflix | WATCH NOW | https://www.netflix.com/title/...\nPrime Video | WATCH NOW | https://www.primevideo.com/detail/..."}
                        rows={4}
                        className={inputClass}
                      />
                      <p className="mt-2 text-xs text-zinc-500">Format: Platform Name | Button Label | Official URL</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("boxoffice")}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-800 p-3.5 font-bold transition hover:bg-zinc-700"
                  >
                    ← BACK TO BOX OFFICE
                  </button>
                </div>
              )}

              {/* SAVE BUTTON */}
              <div className="mt-8 border-t border-zinc-800 pt-6">
                <button
                  type="submit"
                  disabled={saving || fetchingTmdb}
                  className="w-full rounded-xl bg-gradient-to-r from-red-700 to-red-600 p-4 font-black tracking-wide text-white shadow-lg shadow-red-950/30 transition hover:from-red-600 hover:to-red-500 disabled:opacity-50"
                >
                  {saving
                    ? "SAVING MOVIE & ARTICLE..."
                    : editingId !== null
                      ? "UPDATE MOVIE & ARTICLE"
                      : "SAVE MOVIE & ARTICLE"}
                </button>

                {editingId !== null && (
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="mt-3 w-full rounded-xl border border-zinc-700 bg-zinc-800 p-3.5 font-bold text-zinc-300 transition hover:bg-zinc-700"
                  >
                    CANCEL EDIT
                  </button>
                )}

                <p className="mt-3 text-center text-xs text-zinc-600">
                  Movie details, box office figures aur article ek saath save honge.
                </p>
              </div>
            </div>
          </form>

          {message && (
            <p className="mx-5 mb-5 whitespace-pre-wrap break-words rounded-xl border border-red-900/30 bg-red-950/20 p-4 text-sm text-red-400 sm:mx-7">
              {message}
            </p>
          )}
        </section>

        {/* DAILY BOX OFFICE TRACKER */}
        <BoxOfficeTracker movies={movies} />

        {/* ALL MOVIES */}
        <section className="rounded-2xl border border-zinc-800 bg-[#131313] p-5 sm:p-6">
          <h3 className="mb-4 text-xl font-bold">
            All Movies ({movies.length} Total)
          </h3>

          <div className="mb-5 flex gap-2">
            <input
              type="text"
              value={movieSearch}
              onChange={(e) => setMovieSearch(e.target.value)}
              placeholder="Search movie name, year, genre, director..."
              className="w-full rounded-xl border border-zinc-700 bg-black p-4 text-white outline-none focus:border-red-600"
            />

            {movieSearch && (
              <button
                type="button"
                onClick={() => setMovieSearch("")}
                className="rounded-xl bg-red-600 px-4 font-bold"
              >
                CLEAR
              </button>
            )}
          </div>

          {!movieSearch.trim() ? (
            <p className="py-5 text-center text-sm text-zinc-500">
              Search a movie name to view and manage movies.
            </p>
          ) : filteredMovies.length === 0 ? (
            <p className="py-5 text-center text-sm text-zinc-400">
              No matching movies found.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredMovies.map((movie) => (
                <div
                  key={movie.id}
                  className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-black p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{movie.title}</p>
                    <p className="text-sm text-zinc-400">
                      {movie.year || "Year N/A"} · {movie.category || "Category N/A"}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Genres: {movie.genre || "Not selected"}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Platforms: {movie.platforms?.join(", ") || "Not added"}
                    </p>
                    <p className="mt-2 text-xs text-red-400">
                      Worldwide: {movie.box_office_worldwide != null ? `₹${movie.box_office_worldwide} Cr` : "Not added"}
                      {" · "}Verdict: {movie.box_office_status || "Not added"}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => editMovie(movie)}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold transition hover:bg-blue-700"
                    >
                      EDIT MOVIE
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteMovie(movie)}
                      className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold transition hover:bg-red-700"
                    >
                      DELETE
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

