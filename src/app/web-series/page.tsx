
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Show = {
  id: string | number;
  title: string;
  slug: string;
  poster?: string | null;
  year?: string | number | null;
  rating?: string | number | null;
  genre?: string | null;
  category?: string | null;
  content_type?: string | null;
  release_date?: string | null;
};

export default function TVShowsPage() {
  const [shows, setShows] = useState<Show[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadShows() {
      try {
        const { data, error } = await supabase
          .from("movies")
          .select(
            "id,title,slug,poster,year,rating,genre,category,content_type,release_date"
          )
          .order("release_date", { ascending: false, nullsFirst: false });

        if (error) {
          console.error("TV Shows error:", error.message);
          return;
        }

        const filteredShows = ((data || []) as Show[]).filter((show) => {
          const type = (show.content_type || "").toUpperCase().trim();
          const category = (show.category || "").toUpperCase().trim();

          return (
            ["TV_SHOW", "WEB_SERIES", "TV SHOW", "TV SERIES", "SERIES"].includes(type) ||
            ["TV SHOW", "TV SHOWS", "TV SERIES", "WEB SERIES", "SERIES"].includes(category)
          );
        });

        setShows(filteredShows);
      } catch (err) {
        console.error("Something went wrong:", err);
      } finally {
        setLoading(false);
      }
    }

    loadShows();
  }, []);

  return (
    <main className="min-h-screen bg-[#080808] px-5 py-8 text-white sm:px-10">
      <header className="mx-auto flex max-w-7xl items-center justify-between border-b border-white/10 pb-6">
        <Link
          href="/"
          className="text-2xl font-black text-red-600"
          style={{ fontFamily: "var(--font-nosifer), cursive" }}
        >
          MOVIES <span className="text-white">DEKH</span>
        </Link>

        <Link
          href="/"
          className="text-xs font-bold text-gray-400 hover:text-red-500"
        >
          ← HOME
        </Link>
      </header>

      <section className="mx-auto max-w-7xl py-12">
        <p className="mb-3 text-xs font-bold uppercase tracking-[4px] text-red-500">
          Binge worthy entertainment
        </p>

        <h1 className="text-4xl font-black uppercase sm:text-5xl">
          TV <span className="text-red-600">Shows</span>
        </h1>

        <p className="mt-3 text-sm text-gray-500">
          Explore web series and television shows.
        </p>

        {loading ? (
          <p className="py-20 text-center text-gray-400">
            Loading shows...
          </p>
        ) : shows.length === 0 ? (
          <p className="py-20 text-center text-gray-400">
            No TV shows available yet. Add titles using TV SHOWS or WEB SERIES in Bulk Upload.
          </p>
        ) : (
          <div className="mt-10 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {shows.map((show) => (
              <Link
                href={`/movie/${show.slug}`}
                key={show.id}
                className="group min-w-0"
              >
                <div className="aspect-[2/3] overflow-hidden rounded-xl border border-white/10 bg-[#171717]">
                  {show.poster ? (
                    <img
                      src={show.poster}
                      alt={show.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-3 text-center text-gray-500">
                      {show.title}
                    </div>
                  )}
                </div>

                <h2 className="mt-3 truncate text-sm font-bold group-hover:text-red-500">
                  {show.title}
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  {show.year || "Year unavailable"}
                  {show.rating ? ` • ★ ${show.rating}` : ""}
                </p>

                {show.genre && (
                  <p className="mt-1 truncate text-xs text-gray-600">
                    {show.genre}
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
