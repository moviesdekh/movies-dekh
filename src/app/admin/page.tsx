
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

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
};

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

  const inputClass =
    "w-full rounded-lg border border-zinc-700 bg-black p-3 text-white outline-none focus:border-red-600";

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
      const response = await fetch(
        `/api/tmdb?query=${encodeURIComponent(title)}`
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
    setMessage("Edit cancelled.");
  }

  async function saveMovie(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.title.trim()) {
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
        setMessage(
          "Article likhna shuru kiya hai to Hindi aur English ke chaaron fields bharna zaroori hai."
        );
        return;
      }
    }

    setSaving(true);
    setMessage("");

    try {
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
        quality: form.quality || null,
        story: form.story || null,
        screenshots: form.screenshots
          .split("\n").map((url) => url.trim()).filter(Boolean),
        trailer_url: form.trailer_url || null,
        viewing_url: form.viewing_url || null,
        platforms: form.platforms
          .split(",").map((item) => item.trim()).filter(Boolean),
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
          .eq("id", editingId);

        movieError = result.error;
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
    if (!search) return true;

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

  const boxOfficeReport = movies.reduce(
    (report, movie) => {
      report.indiaNet += Number(movie.box_office_india_net) || 0;
      report.indiaGross += Number(movie.box_office_india_gross) || 0;
      report.worldwide += Number(movie.box_office_worldwide) || 0;
      report.budget += Number(movie.box_office_budget) || 0;

      if (movie.box_office_india_net != null) report.indiaNetCount++;
      if (movie.box_office_india_gross != null) report.indiaGrossCount++;
      if (movie.box_office_worldwide != null) report.worldwideCount++;
      if (movie.box_office_budget != null) report.budgetCount++;

      const verdict = (movie.box_office_status || "").toLowerCase();

      if (verdict.includes("blockbuster")) report.blockbuster++;
      else if (verdict.includes("super hit")) report.superHit++;
      else if (verdict === "hit") report.hit++;
      else if (verdict === "flop") report.flop++;
      else if (verdict === "disaster") report.disaster++;
      else if (verdict === "average") report.average++;
      else if (verdict.includes("below average")) report.belowAverage++;

      return report;
    },
    {
      indiaNet: 0,
      indiaGross: 0,
      worldwide: 0,
      budget: 0,
      indiaNetCount: 0,
      indiaGrossCount: 0,
      worldwideCount: 0,
      budgetCount: 0,
      blockbuster: 0,
      superHit: 0,
      hit: 0,
      flop: 0,
      disaster: 0,
      average: 0,
      belowAverage: 0,
    }
  );

  const missingBoxOfficeData =
    movies.length - boxOfficeReport.worldwideCount;

  function formatCrore(value: number) {
    return "₹" + value.toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    }) + " Cr";
  }

  const selectedGenres = form.genre
    .split(",").map((item) => item.trim()).filter(Boolean);

  const availableGenres = Array.from(
    new Set([...genreOptions, ...selectedGenres])
  );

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
            className="rounded-lg bg-red-600 px-5 py-2"
          >
            Logout
          </button>
        </header>

        <h2 className="mb-2 text-3xl font-bold">Admin Dashboard</h2>
        <p className="mb-8 text-zinc-400">
          Manage movies, articles and box office reports.
        </p>

        {/* FINANCIAL ANALYTICS */}
        <section className="mb-8 rounded-xl border border-red-900/60 bg-[#160c0c] p-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-red-500">
            Financial Analytics
          </p>

          <h3 className="mb-2 text-2xl font-black">
            BOX OFFICE <span className="text-red-600">REPORT</span>
          </h3>

          <p className="mb-6 text-sm text-zinc-400">
            All movies ka combined Box Office performance.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ["India Net Collection", boxOfficeReport.indiaNet, boxOfficeReport.indiaNetCount],
              ["India Gross Collection", boxOfficeReport.indiaGross, boxOfficeReport.indiaGrossCount],
              ["Worldwide Collection", boxOfficeReport.worldwide, boxOfficeReport.worldwideCount],
              ["Total Movie Budget", boxOfficeReport.budget, boxOfficeReport.budgetCount],
            ].map(([label, value, count]) => (
              <div key={String(label)} className="rounded-xl border border-zinc-800 bg-black p-5">
                <p className="text-sm text-zinc-400">{label}</p>
                <h4 className="mt-2 text-2xl font-black text-green-400">
                  {formatCrore(Number(value))}
                </h4>
                <p className="mt-2 text-xs text-zinc-500">
                  Data: {count} movies
                </p>
              </div>
            ))}

            <div className="rounded-xl border border-red-900/50 bg-black p-5 sm:col-span-2">
              <p className="text-sm text-zinc-400">
                Worldwide Collection − Budget
              </p>
              <h4 className="mt-2 text-3xl font-black text-yellow-400">
                {formatCrore(boxOfficeReport.worldwide - boxOfficeReport.budget)}
              </h4>
              <p className="mt-2 text-xs text-zinc-500">
                Ye actual profit/loss nahi hai. Sirf collection aur budget ka difference hai.
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-zinc-800 bg-black p-5">
            <h4 className="mb-4 text-lg font-bold">Movie Verdict Report</h4>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Blockbuster", boxOfficeReport.blockbuster],
                ["Super Hit", boxOfficeReport.superHit],
                ["Hit", boxOfficeReport.hit],
                ["Average", boxOfficeReport.average],
                ["Below Average", boxOfficeReport.belowAverage],
                ["Flop", boxOfficeReport.flop],
                ["Disaster", boxOfficeReport.disaster],
                ["Missing Data", missingBoxOfficeData],
              ].map(([label, count]) => (
                <div key={String(label)} className="rounded-lg bg-zinc-900 p-4">
                  <p className="text-xs text-zinc-400">{label}</p>
                  <p className="mt-2 text-2xl font-black">{count}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-4 text-xs text-zinc-500">
            Total Movies: {movies.length} · Report manually saved figures se update hoti hai.
          </p>
        </section>

        {/* MOVIE + ARTICLE FORM */}
        <section className="mb-8 rounded-xl border border-zinc-800 bg-[#171717] p-6">
          <h3 className="mb-2 text-2xl font-bold">
            {editingId !== null ? "Edit Movie & Article" : "Add New Movie"}
          </h3>

          <p className="mb-6 text-sm text-zinc-400">
            Movie details, Box Office report aur Hindi-English article yahin add karo.
          </p>

          <form onSubmit={saveMovie} className="grid gap-4 md:grid-cols-2">

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold">Movie Title</label>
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
              className="rounded-lg border border-red-600 bg-red-600/10 p-3 font-bold text-red-400 hover:bg-red-600 hover:text-white disabled:opacity-50 md:col-span-2"
            >
              {fetchingTmdb ? "FETCHING DETAILS..." : "✦ AUTO FETCH FROM TMDB"}
            </button>

            <p className="text-xs text-zinc-400 md:col-span-2">
              Title enter karo, TMDB se details lao aur check karke save karo.
            </p>

            <input name="slug" value={form.slug} onChange={updateField} placeholder="Movie Slug" required className={inputClass} />
            <input name="year" value={form.year} onChange={updateField} placeholder="Release Year" className={inputClass} />
            <input name="category" value={form.category} onChange={updateField} placeholder="Category (Hollywood / Bollywood)" className={inputClass} />
            <input name="poster" value={form.poster} onChange={updateField} placeholder="Poster Image URL" className={inputClass} />
            <input name="rating" value={form.rating} onChange={updateField} placeholder="TMDB Rating" className={inputClass} />

            {/* GENRES */}
            <div className="rounded-xl border border-zinc-700 bg-black p-4 md:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <label className="font-bold">Select Movie Categories / Genres</label>
                <span className="rounded-full bg-red-600/20 px-3 py-1 text-xs text-red-400">
                  {selectedGenres.length} Selected
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                {availableGenres.map((genre) => (
                  <label
                    key={genre}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${
                      selectedGenres.includes(genre)
                        ? "border-red-600 bg-red-950/40 text-white"
                        : "border-zinc-800 bg-[#171717] text-zinc-300"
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

            <input name="director" value={form.director} onChange={updateField} placeholder="Director" className={inputClass} />
            <input name="language" value={form.language} onChange={updateField} placeholder="Original Language Code (e.g. hi)" className={inputClass} />

            <div>
              <label className="mb-2 block text-sm font-semibold">Production Country Code</label>
              <input
                name="production_country"
                value={form.production_country}
                onChange={updateField}
                placeholder="IN, US, KR"
                className={inputClass}
              />
              <p className="mt-2 text-xs text-zinc-400">
                Website language: {form.production_country.trim().toUpperCase() === "IN" ? "Hindi" : form.production_country.trim() ? "English" : "Select country"}
              </p>
            </div>

            <input name="quality" value={form.quality} onChange={updateField} placeholder="Quality (1080p / 720p)" className={inputClass} />

            <textarea name="story" value={form.story} onChange={updateField} placeholder="Movie Story" rows={4} className={`${inputClass} md:col-span-2`} />

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold">Movie Screenshots (One URL per line)</label>
              <textarea name="screenshots" value={form.screenshots} onChange={updateField} placeholder={"Screenshot URL 1\nScreenshot URL 2"} rows={4} className={inputClass} />
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold">YouTube Trailer URL</label>
              <input name="trailer_url" value={form.trailer_url} onChange={updateField} placeholder="YouTube Trailer URL" className={inputClass} />
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold">Official Viewing URL</label>
              <input name="viewing_url" value={form.viewing_url} onChange={updateField} placeholder="Official OTT / content URL" className={inputClass} />
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold">OTT Platforms (comma separated)</label>
              <input name="platforms" value={form.platforms} onChange={updateField} placeholder="Netflix, Prime Video, JioHotstar, ZEE5, SonyLIV" className={inputClass} />
            </div>

            {/* MANUAL BOX OFFICE */}
            <div className="mt-4 rounded-xl border border-red-900/50 bg-[#100b0c] p-5 md:col-span-2">
              <p className="mb-2 text-xs font-bold uppercase tracking-[3px] text-red-500">
                Manual Financial Report
              </p>
              <h3 className="text-xl font-black uppercase">
                Box Office <span className="text-red-600">Collection</span>
              </h3>
              <p className="mt-2 text-xs text-zinc-500">
                Figures Crores (Cr) mein khud enter karo.
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {[
                  ["India Net Collection (₹ Cr)", "box_office_india_net", "Example: 100"],
                  ["India Gross Collection (₹ Cr)", "box_office_india_gross", "Example: 120"],
                  ["Worldwide Collection (₹ Cr)", "box_office_worldwide", "Example: 250"],
                  ["Movie Budget (₹ Cr)", "box_office_budget", "Example: 80"],
                ].map(([label, name, placeholder]) => (
                  <div key={name}>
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

                <div className="sm:col-span-2">
                  <label className="mb-2 block text-sm font-semibold">Box Office Verdict</label>
                  <select name="box_office_status" value={form.box_office_status} onChange={updateField} className={inputClass}>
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
              </div>
            </div>

            {/* ARTICLE WRITING */}
            <div className="mt-4 rounded-xl border border-purple-900/60 bg-[#100b17] p-5 md:col-span-2">
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-purple-400">
                Manual Article Writing
              </p>
              <h3 className="mb-2 text-xl font-black">
                BOX OFFICE <span className="text-purple-400">ARTICLE</span>
              </h3>
              <p className="mb-5 text-sm text-zinc-400">
                Hindi aur English mein apni report aur article khud likho. Article optional hai.
              </p>

              <div className="grid gap-5">
                <div>
                  <label className="mb-2 block font-semibold text-orange-300">Hindi Headline</label>
                  <input
                    value={articleForm.headline_hi}
                    onChange={(e) => setArticleForm((p) => ({ ...p, headline_hi: e.target.value }))}
                    placeholder="Hindi headline"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block font-semibold text-blue-300">English Headline</label>
                  <input
                    value={articleForm.headline_en}
                    onChange={(e) => setArticleForm((p) => ({ ...p, headline_en: e.target.value }))}
                    placeholder="English headline"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block font-semibold text-orange-300">Hindi Article Content</label>
                  <textarea
                    rows={12}
                    value={articleForm.article_content_hi}
                    onChange={(e) => setArticleForm((p) => ({ ...p, article_content_hi: e.target.value }))}
                    placeholder="Yahan poora Hindi Box Office article likho..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block font-semibold text-blue-300">English Article Content</label>
                  <textarea
                    rows={12}
                    value={articleForm.article_content_en}
                    onChange={(e) => setArticleForm((p) => ({ ...p, article_content_en: e.target.value }))}
                    placeholder="Write your complete English Box Office article here..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block font-semibold">Article Status</label>
                  <select
                    value={articleForm.status}
                    onChange={(e) => setArticleForm((p) => ({ ...p, status: e.target.value }))}
                    className={inputClass}
                  >
                    <option value="DRAFT">DRAFT</option>
                    <option value="PUBLISHED">PUBLISHED</option>
                  </select>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || fetchingTmdb}
              className="rounded-lg bg-red-600 p-4 font-bold hover:bg-red-700 disabled:opacity-50 md:col-span-2"
            >
              {saving
                ? "SAVING MOVIE & ARTICLE..."
                : editingId !== null
                  ? "UPDATE MOVIE & ARTICLE"
                  : "ADD MOVIE & ARTICLE"}
            </button>

            {editingId !== null && (
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-lg bg-zinc-700 p-3 font-bold hover:bg-zinc-600 md:col-span-2"
              >
                CANCEL EDIT
              </button>
            )}
          </form>

          {message && (
            <p className="mt-4 whitespace-pre-wrap break-words text-sm text-red-400">
              {message}
            </p>
          )}
        </section>

        {/* ALL MOVIES */}
        <section className="rounded-xl border border-zinc-800 bg-[#171717] p-6">
          <h3 className="mb-4 text-xl font-bold">
            All Movies ({filteredMovies.length} / {movies.length})
          </h3>

          <div className="mb-5 flex gap-2">
            <input
              type="text"
              value={movieSearch}
              onChange={(e) => setMovieSearch(e.target.value)}
              placeholder="Search movie name, year, genre, director..."
              className="w-full rounded-lg border border-zinc-700 bg-black p-4 text-white outline-none focus:border-red-600"
            />

            {movieSearch && (
              <button
                type="button"
                onClick={() => setMovieSearch("")}
                className="rounded-lg bg-red-600 px-4 font-bold"
              >
                CLEAR
              </button>
            )}
          </div>

          {filteredMovies.length === 0 ? (
            <p className="text-zinc-400">
              {movies.length === 0 ? "No movies added yet." : "No matching movies found."}
            </p>
          ) : (
            <div className="space-y-3">
              {filteredMovies.map((movie) => (
                <div
                  key={movie.id}
                  className="flex flex-col gap-3 rounded-lg bg-black p-4 sm:flex-row sm:items-center sm:justify-between"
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
                      className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold hover:bg-blue-700"
                    >
                      EDIT MOVIE
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteMovie(movie)}
                      className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold hover:bg-red-700"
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
