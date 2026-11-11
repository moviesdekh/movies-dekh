
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Movie = {
  id: number;
  title: string;
  slug: string;
  year: string | null;
  category: string | null;
  poster: string | null;
  rating: string | null;
};

export default function Home() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadMovies() {
      const { data, error } = await supabase
        .from("movies")
        .select("id, title, slug, year, category, poster, rating")
        .order("id", { ascending: false });

      if (error) setError(error.message);
      else setMovies(data || []);

      setLoading(false);
    }

    loadMovies();
  }, []);

  const categories = [
    "All",
    ...Array.from(
      new Set(movies.map((movie) => movie.category).filter(Boolean))
    ) as string[],
  ];

  const filteredMovies = movies.filter((movie) => {
    const matchesSearch = movie.title
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesCategory =
      category === "All" || movie.category === category;

    return matchesSearch && matchesCategory;
  });

  return (
    <main className="min-h-screen bg-[#090909] text-white">

      {/* HEADER */}
      <header className="sticky top-0 z-50 bg-[#101010] border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-5 py-5 flex flex-col md:flex-row gap-5 justify-between items-center">

          <Link href="/" className="movie-logo text-3xl">
            <span className="text-red-600">MOV</span>
            <span className="text-white">IES</span>{" "}
            <span className="text-red-600">DE</span>
            <span className="text-white">KH</span>
          </Link>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search movies..."
            className="w-full md:w-96 bg-black border border-zinc-700 rounded-lg px-4 py-3 outline-none focus:border-red-600"
          />

          <Link
            href="/admin"
            className="text-zinc-400 hover:text-red-500 font-semibold"
          >
            Admin Login
          </Link>
        </div>
      </header>

      {/* HERO */}
      <section className="max-w-7xl mx-auto px-5 pt-12 pb-8">
        <h1 className="text-4xl md:text-5xl font-black mb-4">
          WATCH <span className="text-red-600">MOVIES</span>
        </h1>

        <p className="text-zinc-400">
          Discover your favourite movies on Movie Dekh.
        </p>
      </section>

      {/* CATEGORIES */}
      <section className="max-w-7xl mx-auto px-5">
        <div className="flex flex-wrap gap-3 mb-10">
          {categories.map((item) => (
            <button
              key={item}
              onClick={() => setCategory(item)}
              className={`px-5 py-2 rounded-full text-sm font-bold transition ${
                category === item
                  ? "bg-red-600 text-white"
                  : "bg-[#1b1b1b] text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {/* MOVIES */}
        <h2 className="text-2xl font-black mb-7">
          LATEST <span className="text-red-600">MOVIES</span>
        </h2>

        {loading ? (
          <p className="text-zinc-400 py-10">Loading movies...</p>
        ) : error ? (
          <p className="text-red-400 py-10">{error}</p>
        ) : filteredMovies.length === 0 ? (
          <div className="bg-[#151515] rounded-xl p-12 text-center">
            <h3 className="text-2xl font-bold mb-3">No Movies Found</h3>
            <p className="text-zinc-400">
              Add movies from your Admin Dashboard.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {filteredMovies.map((movie) => (
              <Link
                href={`/movie/${movie.slug}`}
                key={movie.id}
                className="group"
              >
                <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-[#202020] border border-zinc-800">
                  {movie.poster ? (
                    <img
                      src={movie.poster}
                      alt={movie.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-zinc-500">
                      No Poster
                    </div>
                  )}

                  {movie.rating && (
                    <span className="absolute top-2 right-2 bg-black/80 text-yellow-400 text-xs px-2 py-1 rounded">
                      ★ {movie.rating}
                    </span>
                  )}
                </div>

                <h3 className="font-bold mt-3 truncate group-hover:text-red-500">
                  {movie.title}
                </h3>

                <p className="text-sm text-zinc-500 mt-1">
                  {movie.year || "Year N/A"}
                  {movie.category ? ` • ${movie.category}` : ""}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* FOOTER */}
      <footer className="border-t border-zinc-800 mt-20 py-8 text-center text-zinc-500 text-sm">
        © 2026 Movie Dekh. All rights reserved.
      </footer>
    </main>
  );
}
