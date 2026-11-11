
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Movie = {
  id: number;
  title: string;
  year: string | null;
  category: string | null;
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
};

export default function AdminDashboard() {
  const router = useRouter();
  const [movies, setMovies] = useState<Movie[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function loadMovies() {
    const { data, error } = await supabase
      .from("movies")
      .select("id, title, year, category")
      .order("id", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setMovies(data || []);
    }
  }

  useEffect(() => {
    async function checkLogin() {
      const { data: { user } } = await supabase.auth.getUser();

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

  async function addMovie(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMessage("");

    const { error } = await supabase.from("movies").insert([form]);

    if (error) {
      setMessage("Error: " + error.message);
    } else {
      setMessage("Movie successfully added!");
      setForm(emptyForm);
      await loadMovies();
    }

    setSaving(false);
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
          <button onClick={logout} className="rounded-lg bg-red-600 px-5 py-2">
            Logout
          </button>
        </header>

        <h2 className="mb-2 text-3xl font-bold">Admin Dashboard</h2>
        <p className="mb-8 text-zinc-400">Manage your Movie Dekh website</p>

        <section className="mb-8 rounded-xl border border-zinc-800 bg-[#171717] p-6">
          <h3 className="mb-6 text-xl font-bold">Add New Movie</h3>

          <form onSubmit={addMovie} className="grid gap-4 md:grid-cols-2">
            <input name="title" value={form.title} onChange={updateField}
              placeholder="Movie Title" required className={inputClass} />

            <input name="slug" value={form.slug} onChange={updateField}
              placeholder="Movie Slug" required className={inputClass} />

            <input name="year" value={form.year} onChange={updateField}
              placeholder="Release Year" className={inputClass} />

            <input name="category" value={form.category} onChange={updateField}
              placeholder="Category (Hollywood / Bollywood)" className={inputClass} />

            <input name="poster" value={form.poster} onChange={updateField}
              placeholder="Poster Image URL" className={inputClass} />

            <input name="rating" value={form.rating} onChange={updateField}
              placeholder="IMDb Rating" className={inputClass} />

            <input name="genre" value={form.genre} onChange={updateField}
              placeholder="Genre" className={inputClass} />

            <input name="director" value={form.director} onChange={updateField}
              placeholder="Director" className={inputClass} />

            <input name="language" value={form.language} onChange={updateField}
              placeholder="Language" className={inputClass} />

            <input name="quality" value={form.quality} onChange={updateField}
              placeholder="Quality (1080p / 720p)" className={inputClass} />

            <textarea name="story" value={form.story} onChange={updateField}
              placeholder="Movie Story" rows={4}
              className={`${inputClass} md:col-span-2`} />

            <button type="submit" disabled={saving}
              className="rounded-lg bg-red-600 p-3 font-bold hover:bg-red-700 disabled:opacity-50 md:col-span-2">
              {saving ? "Saving..." : "ADD MOVIE"}
            </button>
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
                <div key={movie.id}
                  className="flex justify-between rounded-lg bg-black p-4">
                  <span className="font-semibold">{movie.title}</span>
                  <span className="text-zinc-400">
                    {movie.year} · {movie.category}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
