
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Movie = {
  id: string | number;
  title: string;
  slug: string;
  poster?: string;
  year?: string | number;
  rating?: string | number;
  genre?: string;
  category?: string;
  release_date?: string | null;
};

export default function UpcomingMoviesPage() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMovies() {
      const { data, error } = await supabase
        .from("movies")
        .select("id,title,slug,poster,year,rating,genre,category,release_date")
        .order("release_date", { ascending: false });

      if (error) {
        console.error(error.message);
      } else {
        const today = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Kolkata",
        }).format(new Date());

        setMovies(
          ((data || []) as Movie[]).filter(
            (movie) => Boolean(movie.release_date && movie.release_date > today)
          )
        );
      }

      setLoading(false);
    }

    loadMovies();
  }, []);

  return (
    <main className="min-h-screen bg-[#080808] px-5 py-8 text-white sm:px-10">
      <header className="mx-auto flex max-w-7xl items-center justify-between border-b border-white/10 pb-6">
        <Link
          href="/"
          className="text-2xl font-black tracking-tight text-red-600"
          style={{ fontFamily: "var(--font-nosifer), cursive" }}
        >
          MOVIES <span className="text-white">DEKH</span>
        </Link>

        <Link href="/" className="text-xs font-bold text-gray-400 hover:text-red-500">
          ← HOME
        </Link>
      </header>

      <section className="mx-auto max-w-7xl py-12">
        <p className="mb-3 text-xs font-bold uppercase tracking-[4px] text-red-500">
          Freshly added
        </p>
        <h1 className="text-4xl font-black uppercase sm:text-5xl">
          Movies <span className="text-red-600">Update</span>
        </h1>
        <p className="mt-3 text-sm text-gray-500">
          Discover the latest released movies.
        </p>

        {loading ? (
          <p className="py-20 text-center text-gray-400">Loading movies...</p>
        ) : movies.length === 0 ? (
          <p className="py-20 text-center text-gray-400">
            No released movies available yet.
          </p>
        ) : (
          <div className="mt-10 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {movies.map((movie) => (
              <Link
                href={`/movie/${movie.slug}`}
                key={movie.id}
                className="group min-w-0"
              >
                <div className="aspect-[2/3] overflow-hidden rounded-xl border border-white/10 bg-[#171717]">
                  {movie.poster ? (
                    <img
                      src={movie.poster}
                      alt={movie.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-3 text-center text-gray-500">
                      {movie.title}
                    </div>
                  )}
                </div>
                <h2 className="mt-3 truncate text-sm font-bold group-hover:text-red-500">
                  {movie.title}
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {movie.year || "Year unavailable"}
                  {movie.rating ? ` • ★ ${movie.rating}` : ""}
                </p>
                {movie.genre && (
                  <p className="mt-1 truncate text-xs text-gray-600">
                    {movie.genre}
                  </p>
                )}
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
