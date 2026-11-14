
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
  platforms: string[] | null;
};

const platforms = ["Netflix", "Prime Video", "JioHotstar", "ZEE5", "SonyLIV"];

export default function Home() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [platform, setPlatform] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadMovies() {
      const { data, error } = await supabase
        .from("movies")
        .select("id, title, slug, year, category, poster, rating, platforms")
        .order("id", { ascending: false });

      if (error) {
        setError(error.message);
      } else {
        setMovies((data || []) as Movie[]);
      }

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

    const matchesPlatform =
      platform === "All" ||
      (movie.platforms || []).includes(platform);

    return matchesSearch && matchesCategory && matchesPlatform;
  });

  return (
    <main className="min-h-screen bg-[#090909] text-white">

      {/* HEADER */}
      <header className="sticky top-0 z-50 bg-[#101010] border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-5 py-4 flex flex-wrap items-center justify-between gap-5">
          <Link href="/" className="movie-logo text-3xl">
            <span className="text-red-600">MOV</span>
            <span className="text-white">IES</span>{" "}
            <span className="text-red-600">DE</span>
            <span className="text-white">KH</span>
          </Link>

          <nav className="flex flex-wrap gap-5 text-sm font-semibold text-zinc-300">
            <a href="#home" className="hover:text-red-500">Home</a>
            <a href="#movies" className="hover:text-red-500">Movies</a>
            <a href="#news" className="hover:text-red-500">News</a>
            <a href="#reviews" className="hover:text-red-500">Reviews</a>
            <a href="#upcoming" className="hover:text-red-500">Upcoming</a>
          </nav>

          <Link href="/admin" className="text-sm text-zinc-400 hover:text-red-500">
            Admin
          </Link>
        </div>
      </header>

      {/* SEARCH */}
      <section id="home" className="max-w-7xl mx-auto px-5 pt-10">
        <h1 className="text-3xl md:text-4xl font-black mb-3">
          Find where to <span className="text-red-600">watch movies</span>
        </h1>

        <p className="text-zinc-400 mb-6">
          Discover movies, read reviews and find official streaming platforms.
        </p>

        <div className="relative">
          <span className="absolute left-4 top-4 text-zinc-500">⌕</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search for movies..."
            className="w-full bg-[#1a1a1a] border border-zinc-700 rounded-xl pl-12 pr-4 py-4 outline-none focus:border-red-600"
          />
        </div>
      </section>

      {/* STREAMING PLATFORMS */}
      <section className="max-w-7xl mx-auto px-5 mt-9">
        <h2 className="font-bold mb-4">Streaming Platforms</h2>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setPlatform("All")}
            className={`px-5 py-3 rounded-lg border text-sm font-bold ${
              platform === "All"
                ? "bg-red-600 border-red-600"
                : "bg-[#191919] border-zinc-700"
            }`}
          >
            All Platforms
          </button>

          {platforms.map((item) => (
            <button
              key={item}
              onClick={() => setPlatform(item)}
              className={`px-5 py-3 rounded-lg border text-sm font-bold ${
                platform === item
                  ? "bg-red-600 border-red-600"
                  : "bg-[#191919] border-zinc-700 hover:border-red-600"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {/* MOVIE FILTERS */}
      <section id="movies" className="max-w-7xl mx-auto px-5 mt-12">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
          <div>
            <p className="text-red-500 text-xs font-bold tracking-widest">
              EXPLORE YOUR NEXT WATCH
            </p>
            <h2 className="text-2xl font-black mt-1">
              POPULAR <span className="text-red-600">MOVIES</span>
            </h2>
          </div>

          <span className="text-sm text-zinc-500">
            {filteredMovies.length} Movies
          </span>
        </div>

        <div className="flex flex-wrap gap-2 mb-7">
          {categories.map((item) => (
            <button
              key={item}
              onClick={() => setCategory(item)}
              className={`px-4 py-2 rounded-full text-sm font-semibold ${
                category === item
                  ? "bg-red-600 text-white"
                  : "bg-[#1b1b1b] text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="py-10 text-zinc-400">Loading movies...</p>
        ) : error ? (
          <p className="py-10 text-red-400">{error}</p>
        ) : filteredMovies.length === 0 ? (
          <div className="bg-[#171717] rounded-xl p-10 text-center">
            <h3 className="font-bold text-xl">No Movies Found</h3>
            <p className="text-zinc-400 mt-2">
              Try another search, category or platform.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
            {filteredMovies.map((movie) => (
              <Link
                href={`/movie/${movie.slug}`}
                key={movie.id}
                className="group min-w-0"
              >
                <div className="aspect-[2/3] relative overflow-hidden rounded-xl bg-[#202020] border border-zinc-800">
                  {movie.poster ? (
                    <img
                      src={movie.poster}
                      alt={movie.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-zinc-500">
                      No Poster
                    </div>
                  )}

                  {movie.rating && (
                    <span className="absolute top-2 right-2 bg-black/85 text-yellow-400 px-2 py-1 rounded text-xs">
                      ★ {movie.rating}
                    </span>
                  )}
                </div>

                <h3 className="font-bold text-sm mt-3 truncate group-hover:text-red-500">
                  {movie.title}
                </h3>

                <p className="text-xs text-zinc-500 mt-1">
                  {movie.year || "Year N/A"}
                  {movie.category ? ` • ${movie.category}` : ""}
                </p>

                <p className="text-xs text-red-500 mt-2 font-semibold">
                  View Details →
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* MORE SECTIONS */}
      <section className="max-w-7xl mx-auto px-5 mt-20">
        <h2 className="text-2xl font-black mb-7">
          MOVIE <span className="text-red-600">UPDATES</span>
        </h2>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div id="news" className="bg-[#171717] border border-zinc-800 rounded-xl p-7">
            <div className="text-3xl mb-4">📰</div>
            <h3 className="text-xl font-bold">Movie News</h3>
            <p className="text-zinc-400 text-sm mt-3">
              Latest Bollywood, Hollywood and South cinema news.
            </p>
            <p className="text-red-500 text-xs font-bold mt-5">COMING SOON</p>
          </div>

          <div id="reviews" className="bg-[#171717] border border-zinc-800 rounded-xl p-7">
            <div className="text-3xl mb-4">⭐</div>
            <h3 className="text-xl font-bold">Movie Reviews</h3>
            <p className="text-zinc-400 text-sm mt-3">
              Read movie ratings, reviews and recommendations.
            </p>
            <p className="text-red-500 text-xs font-bold mt-5">COMING SOON</p>
          </div>

          <div id="upcoming" className="bg-[#171717] border border-zinc-800 rounded-xl p-7">
            <div className="text-3xl mb-4">🎬</div>
            <h3 className="text-xl font-bold">Upcoming Movies</h3>
            <p className="text-zinc-400 text-sm mt-3">
              Explore upcoming films, release dates and trailers.
            </p>
            <p className="text-red-500 text-xs font-bold mt-5">COMING SOON</p>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-zinc-800 mt-20 py-10 text-center">
        <p className="movie-logo text-2xl mb-3">
          <span className="text-red-600">MOV</span>
          <span className="text-white">IES</span>{" "}
          <span className="text-red-600">DE</span>
          <span className="text-white">KH</span>
        </p>
        <p className="text-zinc-500 text-sm">
          Movie News • Reviews • Official Streaming Guide
        </p>
        <p className="text-zinc-600 text-xs mt-4">
          © 2026 Movie Dekh. All rights reserved.
        </p>
      </footer>

    </main>
  );
}
