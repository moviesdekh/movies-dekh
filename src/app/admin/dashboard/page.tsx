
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
};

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
  quality: "",
  story: "",
  screenshots: "",
  trailer_url: "",
  viewing_url: "",
  platforms: "",
};

export default function AdminDashboard() {
  const router = useRouter();

  const [movies, setMovies] = useState<Movie[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);

  async function loadMovies() {
    const { data, error } = await supabase
      .from("movies")
      .select("*")
      .order("id", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setMovies((data || []) as Movie[]);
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

      if (user.id !== "08a320da-e4f1-4a9a-aef3-ffab8a9b20df") {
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
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "title"
        ? {
            slug: value
              .toLowerCase()
              .trim()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, ""),
          }
        : {}),
    }));
  }

  function editMovie(movie: Movie) {
    setEditingId(movie.id);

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
      quality: movie.quality || "",
      story: movie.story || "",
      screenshots: movie.screenshots?.join("\n") || "",
      trailer_url: movie.trailer_url || "",
      viewing_url: movie.viewing_url || "",
      platforms: movie.platforms?.join(", ") || "",
    });

    setMessage("Editing: " + movie.title);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("Edit cancelled.");
  }

  async function saveMovie(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setSaving(true);
    setMessage("");

    const normalizedSlug = form.slug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const movieData = {
      ...form,
      slug: normalizedSlug,
      screenshots: form.screenshots
        .split("\n")
        .map((url) => url.trim())
        .filter((url) => url.length > 0),
      platforms: form.platforms
        .split(",")
        .map((platform) => platform.trim())
        .filter((platform) => platform.length > 0),
    };

    let error;

    if (editingId !== null) {
      const result = await supabase
        .from("movies")
        .update(movieData)
        .eq("id", editingId);

      error = result.error;
    } else {
      const result = await supabase
        .from("movies")
        .insert([movieData]);

      error = result.error;
    }

    if (error) {
      setMessage("Error: " + error.message);
    } else {
      setMessage(
        editingId !== null
          ? "Movie successfully updated!"
          : "Movie successfully added!"
      );

      setEditingId(null);
      setForm(emptyForm);
      await loadMovies();
    }

    setSaving(false);
  }

  async function deleteMovie(movie: Movie) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${movie.title}"?`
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
      setMessage("Movie successfully deleted!");

      if (editingId === movie.id) {
        setEditingId(null);
        setForm(emptyForm);
      }

      await loadMovies();
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/admin");
  }

  const inputClass =
    "w-full rounded-lg border border-zinc-700 bg-black p-3 text-white outline-none focus:border-red-600";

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
          Manage your Movie Dekh website
        </p>

        <section className="mb-8 rounded-xl border border-zinc-800 bg-[#171717] p-6">
          <h3 className="mb-6 text-xl font-bold">
            {editingId !== null ? "Edit Movie" : "Add New Movie"}
          </h3>

          <form onSubmit={saveMovie} className="grid gap-4 md:grid-cols-2">
            <input
              name="title"
              value={form.title}
              onChange={updateField}
              placeholder="Movie Title"
              required
              className={inputClass}
            />

            <input
              name="slug"
              value={form.slug}
              onChange={updateField}
              placeholder="Movie Slug"
              required
              className={inputClass}
            />

            <input
              name="year"
              value={form.year}
              onChange={updateField}
              placeholder="Release Year"
              className={inputClass}
            />

            <input
              name="category"
              value={form.category}
              onChange={updateField}
              placeholder="Category (Hollywood / Bollywood)"
              className={inputClass}
            />

            <input
              name="poster"
              value={form.poster}
              onChange={updateField}
              placeholder="Poster Image URL"
              className={inputClass}
            />

            <input
              name="rating"
              value={form.rating}
              onChange={updateField}
              placeholder="IMDb Rating"
              className={inputClass}
            />

            <input
              name="genre"
              value={form.genre}
              onChange={updateField}
              placeholder="Genre"
              className={inputClass}
            />

            <input
              name="director"
              value={form.director}
              onChange={updateField}
              placeholder="Director"
              className={inputClass}
            />

            <input
              name="language"
              value={form.language}
              onChange={updateField}
              placeholder="Language"
              className={inputClass}
            />

            <input
              name="quality"
              value={form.quality}
              onChange={updateField}
              placeholder="Quality (1080p / 720p)"
              className={inputClass}
            />

            <textarea
              name="story"
              value={form.story}
              onChange={updateField}
              placeholder="Movie Story"
              rows={4}
              className={`${inputClass} md:col-span-2`}
            />

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold">
                Movie Screenshots (One URL per line)
              </label>

              <textarea
                name="screenshots"
                value={form.screenshots}
                onChange={updateField}
                placeholder={"Screenshot URL 1\nScreenshot URL 2"}
                rows={4}
                className={inputClass}
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold">
                YouTube Trailer URL
              </label>

              <input
                name="trailer_url"
                value={form.trailer_url}
                onChange={updateField}
                placeholder="YouTube Trailer URL"
                className={inputClass}
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold">
                Official Viewing URL
              </label>

              <input
                name="viewing_url"
                value={form.viewing_url}
                onChange={updateField}
                placeholder="Official OTT / content URL"
                className={inputClass}
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold">
                OTT Platforms (comma separated)
              </label>

              <input
                name="platforms"
                value={form.platforms}
                onChange={updateField}
                placeholder="Netflix, Prime Video, JioHotstar, ZEE5, SonyLIV"
                className={inputClass}
              />

              <p className="mt-2 text-xs text-zinc-400">
                Example: Netflix, Prime Video
              </p>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-red-600 p-3 font-bold hover:bg-red-700 disabled:opacity-50 md:col-span-2"
            >
              {saving
                ? "Saving..."
                : editingId !== null
                  ? "UPDATE MOVIE"
                  : "ADD MOVIE"}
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
            <p className="mt-4 text-sm text-red-400">{message}</p>
          )}
        </section>

        <section className="rounded-xl border border-zinc-800 bg-[#171717] p-6">
          <h3 className="mb-5 text-xl font-bold">
            All Movies ({movies.length})
          </h3>

          {movies.length === 0 ? (
            <p className="text-zinc-400">No movies added yet.</p>
          ) : (
            <div className="space-y-3">
              {movies.map((movie) => (
                <div
                  key={movie.id}
                  className="flex flex-col gap-3 rounded-lg bg-black p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold" title={movie.title}>
                      {movie.title}
                    </p>

                    <p className="text-sm text-zinc-400">
                      {movie.year || "Year N/A"} · {movie.category || "Category N/A"}
                    </p>

                    <p className="text-xs text-zinc-500">
                      Platforms: {movie.platforms?.join(", ") || "Not added"}
                    </p>
                  </div>

                  <div className="flex shrink-0 gap-2">
                    <button
                      onClick={() => editMovie(movie)}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold hover:bg-blue-700"
                    >
                      EDIT
                    </button>

                    <button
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
