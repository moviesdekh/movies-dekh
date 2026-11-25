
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

const genreOptions = [
  "Reality Competitions",
  "Free",
  "Drama",
  "JustWatch TV",
  "Heist",
  "Fantasy",
  "Superhero",
  "Social Experiments",
  "Raunchy Female Comedy",
  "Young Adult Dystopia",
  "Crime",
  "Best Picture Winners",
  "Romance",
  "Festival Darlings",
  "Holiday RomComs",
  "Apocalyptic Drama",
  "Animation",
  "Sci-Fi Comedy",
  "Stop-Motion And Claymation",
  "Science-Fiction",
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
  quality: "",
  story: "",
  screenshots: "",
  trailer_url: "",
  viewing_url: "",
  platforms: "",
};

// CSV parser: quoted commas and multiple lines are supported.
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && insideQuotes && next === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && next === "\n") i++;

      row.push(cell.trim());

      if (row.some((value) => value !== "")) {
        rows.push(row);
      }

      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());

  if (row.some((value) => value !== "")) {
    rows.push(row);
  }

  return rows;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function splitList(value: string) {
  return value
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function AdminDashboard() {
  const router = useRouter();

  const [movies, setMovies] = useState<Movie[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bulkUploading, setBulkUploading] = useState(false);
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
      ...(name === "title" ? { slug: slugify(value) } : {}),
    }));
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

      return {
        ...previous,
        genre: updated.join(", "),
      };
    });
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

    const normalizedSlug = slugify(form.slug);

    const movieData = {
      ...form,
      slug: normalizedSlug,
      screenshots: form.screenshots
        .split("\n")
        .map((url) => url.trim())
        .filter(Boolean),
      platforms: form.platforms
        .split(",")
        .map((platform) => platform.trim())
        .filter(Boolean),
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

  // Download a sample CSV file.
  function downloadCSVTemplate() {
    const csv = [
      "title,slug,year,category,poster,rating,genre,director,language,quality,story,screenshots,trailer_url,viewing_url,platforms",
      'Example Movie,example-movie,2026,Bollywood,https://example.com/poster.jpg,8.5,"Drama, Heist",Director Name,Hindi,1080p,"Example movie story","https://example.com/shot1.jpg|https://example.com/shot2.jpg",https://youtube.com/watch?v=example,https://www.netflix.com/,Netflix|Prime Video',
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "movie-dekh-template.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  // Upload multiple movies from a CSV file.
  async function handleBulkUpload(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];

    if (!file) return;

    setBulkUploading(true);
    setMessage("");

    try {
      if (!file.name.toLowerCase().endsWith(".csv")) {
        setMessage("Please select a CSV file.");
        return;
      }

      const fileText = await file.text();
      const rows = parseCSV(fileText);

      if (rows.length < 2) {
        setMessage("CSV file is empty or has no movie data.");
        return;
      }

      const headers = rows[0].map((header, index) =>
        header.replace(/^\uFEFF/, "").trim().toLowerCase()
      );

      if (!headers.includes("title")) {
        setMessage("CSV must contain a title column.");
        return;
      }

      const getValue = (row: string[], key: string) => {
        const index = headers.indexOf(key);
        return index === -1 ? "" : (row[index] || "").trim();
      };

      const movieData = rows.slice(1).map((row) => {
        const title = getValue(row, "title");
        const suppliedSlug = getValue(row, "slug");

        return {
          title,
          slug: slugify(suppliedSlug || title),
          year: getValue(row, "year"),
          category: getValue(row, "category"),
          poster: getValue(row, "poster"),
          rating: getValue(row, "rating"),
          genre: getValue(row, "genre"),
          director: getValue(row, "director"),
          language: getValue(row, "language"),
          quality: getValue(row, "quality"),
          story: getValue(row, "story"),
          screenshots: splitList(getValue(row, "screenshots")),
          trailer_url: getValue(row, "trailer_url"),
          viewing_url: getValue(row, "viewing_url"),
          platforms: splitList(getValue(row, "platforms")),
        };
      }).filter((movie) => movie.title && movie.slug);

      if (movieData.length === 0) {
        setMessage("No valid movies found. Check the title column.");
        return;
      }

      let importedCount = 0;

      // Upload in batches of 100 movies.
      for (let i = 0; i < movieData.length; i += 100) {
        const batch = movieData.slice(i, i + 100);

        const { error } = await supabase
          .from("movies")
          .insert(batch);

        if (error) {
          await loadMovies();
          setMessage(
            `Upload stopped after ${importedCount} movies. Error: ${error.message}. Check for duplicate slugs.`
          );
          return;
        }

        importedCount += batch.length;
      }

      await loadMovies();

      setMessage(
        `Success! ${importedCount} movies uploaded successfully.`
      );
    } catch (error) {
      setMessage(
        "Upload Error: " +
          (error instanceof Error ? error.message : "Unknown error")
      );
    } finally {
      setBulkUploading(false);
      e.target.value = "";
    }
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

  const selectedGenres = form.genre
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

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

        {/* BULK UPLOAD SECTION */}
        <section className="mb-8 rounded-xl border border-red-900/50 bg-[#171717] p-6">
          <h3 className="mb-2 text-xl font-bold">
            Bulk Movie Upload
          </h3>

          <p className="mb-5 text-sm text-zinc-400">
            CSV file se ek saath multiple movies upload karein.
          </p>

          <button
            type="button"
            onClick={downloadCSVTemplate}
            className="mb-5 rounded-lg border border-zinc-600 px-4 py-2 text-sm font-semibold hover:bg-zinc-800"
          >
            Download CSV Sample
          </button>

          <div className="rounded-lg border border-dashed border-zinc-600 bg-black p-5">
            <label className="mb-3 block font-semibold">
              Select Your CSV File
            </label>

            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleBulkUpload}
              disabled={bulkUploading}
              className="block w-full text-sm text-zinc-300 file:mr-4 file:rounded-lg file:border-0 file:bg-red-600 file:px-4 file:py-2 file:font-bold file:text-white hover:file:bg-red-700"
            />

            {bulkUploading && (
              <p className="mt-4 text-sm text-yellow-400">
                Uploading movies... Please wait. Do not close this page.
              </p>
            )}
          </div>

          <div className="mt-5 rounded-lg bg-black p-4 text-sm text-zinc-400">
            <p className="mb-2 font-bold text-white">
              CSV file instructions:
            </p>
            <ul className="list-inside list-disc space-y-2">
              <li>Download the sample CSV first.</li>
              <li>Each row should contain one movie.</li>
              <li>Title is compulsory. Slug can be left blank.</li>
              <li>Genre can contain multiple categories separated by commas. Keep it inside CSV quotes if it contains commas.</li>
              <li>Screenshots and Platforms should be separated by | symbol.</li>
              <li>Each movie must have a unique slug.</li>
              <li>Poster and other image links must be direct image URLs.</li>
            </ul>
          </div>
        </section>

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

            <div className="rounded-xl border border-zinc-700 bg-black p-4 md:col-span-2">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <label className="font-bold">
                  Select Movie Categories
                </label>

                <span className="rounded-full bg-red-600/20 px-3 py-1 text-xs text-red-400">
                  {selectedGenres.length} Selected
                </span>
              </div>

              <p className="mb-4 text-xs text-zinc-400">
                Ek movie ke liye multiple categories select kar sakte ho.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                {genreOptions.map((genre) => (
                  <label
                    key={genre}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-all ${
                      selectedGenres.includes(genre)
                        ? "border-red-600 bg-red-950/40 text-white"
                        : "border-zinc-800 bg-[#171717] text-zinc-300 hover:border-zinc-600"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedGenres.includes(genre)}
                      onChange={(e) =>
                        toggleGenre(genre, e.target.checked)
                      }
                      className="h-4 w-4 accent-red-600"
                    />
                    {genre}
                  </label>
                ))}
              </div>

              <div className="mt-4 rounded-lg bg-[#171717] p-3">
                <p className="mb-1 text-xs text-zinc-500">
                  Selected categories:
                </p>
                <p className="text-sm text-red-400">
                  {selectedGenres.join(", ") || "No category selected"}
                </p>
              </div>
            </div>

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
            <p className="mt-4 whitespace-pre-wrap text-sm text-red-400">
              {message}
            </p>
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
                      Genres: {movie.genre || "Not selected"}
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
