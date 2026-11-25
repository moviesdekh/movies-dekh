
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const ADMIN_UID = "08a320da-e4f1-4a9a-aef3-ffab8a9b20df";

type Movie = {
  id: number;
  title: string;
  year: string | null;
  category: string | null;
};

type Candidate = {
  tmdb_id: number;
  title: string;
  year: string;
  poster: string | null;
  tmdb_url: string;
  overview: string;
};

type MovieMatch = {
  movie: Movie;
  results: Candidate[];
};

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export default function PosterUpdater() {
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [offset, setOffset] = useState(0);
  const [matches, setMatches] = useState<MovieMatch[]>([]);
  const [selected, setSelected] = useState<Record<number, number>>({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    checkAdmin();
  }, []);

  async function checkAdmin() {
    const { data } = await supabase.auth.getUser();

    if (data.user?.id !== ADMIN_UID) {
      setMessage("Admin login required.");
      setLoading(false);
      return;
    }

    setAuthorized(true);
    await loadBatch(0);
  }

  async function loadBatch(start: number) {
    setLoading(true);
    setMessage("");
    setMatches([]);
    setSelected({});
    setOffset(start);

    const { data, error } = await supabase
      .from("movies")
      .select("id,title,year,category")
      .order("id", { ascending: true })
      .range(start, start + 9);

    if (error) {
      setMessage("Movies load nahi hui: " + error.message);
      setLoading(false);
      return;
    }

    const movieList = (data || []) as Movie[];
    const found: MovieMatch[] = [];
    const autoSelected: Record<number, number> = {};

    for (const movie of movieList) {
      try {
        const params = new URLSearchParams({
          title: movie.title,
          year: movie.year || "",
        });

        const response = await fetch(
          `/api/tmdb-search?${params.toString()}`
        );

        const result = await response.json();
        const results: Candidate[] = result.results || [];

        found.push({ movie, results });

        const exact = results.find(
          (item) =>
            normalize(item.title) === normalize(movie.title) &&
            (!movie.year || !item.year || item.year === movie.year)
        );

        if (exact) autoSelected[movie.id] = exact.tmdb_id;
      } catch {
        found.push({ movie, results: [] });
      }
    }

    setMatches(found);
    setSelected(autoSelected);
    setLoading(false);
  }

  async function saveBatch() {
    if (!window.confirm("Selected posters aur links save karne hain?")) return;

    setSaving(true);
    setMessage("");

    let updated = 0;
    let failed = 0;

    for (const item of matches) {
      const chosenId = selected[item.movie.id];
      if (!chosenId) continue;

      const candidate = item.results.find(
        (result) => result.tmdb_id === chosenId
      );

      if (!candidate?.poster) continue;

      const justwatchUrl =
        "https://www.justwatch.com/in/search?q=" +
        encodeURIComponent(item.movie.title);

      const { error } = await supabase
        .from("movies")
        .update({
          poster: candidate.poster,
          tmdb_url: candidate.tmdb_url,
          justwatch_url: justwatchUrl,
        })
        .eq("id", item.movie.id);

      if (error) failed++;
      else updated++;
    }

    setMessage(`Updated: ${updated} | Failed: ${failed}`);
    setSaving(false);
  }

  if (loading && matches.length === 0) {
    return (
      <main className="min-h-screen bg-black p-8 text-white">
        TMDB se movies search ho rahi hain...
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="min-h-screen bg-black p-8 text-white">
        {message || "Admin access required"}
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090909] p-4 text-white md:p-8">
      <div className="mx-auto max-w-6xl">
        <h1 className="mb-2 text-3xl font-bold">
          Automatic Poster Updater
        </h1>

        <p className="mb-6 text-gray-400">
          Batch {Math.floor(offset / 10) + 1} — Movies {offset + 1} to {offset + 10}
        </p>

        <div className="mb-6 flex flex-wrap gap-3">
          <button
            onClick={() => loadBatch(offset)}
            disabled={loading || saving}
            className="rounded-lg bg-blue-600 px-5 py-3 disabled:opacity-50"
          >
            Refresh Batch
          </button>

          <button
            onClick={saveBatch}
            disabled={saving || loading || matches.length === 0}
            className="rounded-lg bg-green-600 px-5 py-3 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Selected Posters"}
          </button>

          <button
            onClick={() => loadBatch(offset + 10)}
            disabled={loading || saving || matches.length === 0}
            className="rounded-lg bg-white px-5 py-3 text-black disabled:opacity-50"
          >
            Next 10 Movies →
          </button>
        </div>

        {message && (
          <p className="mb-5 rounded-lg bg-zinc-800 p-4">{message}</p>
        )}

        {loading && (
          <p className="mb-4 text-yellow-400">Searching TMDB...</p>
        )}

        <div className="space-y-5">
          {matches.map((item) => (
            <div
              key={item.movie.id}
              className="rounded-xl border border-zinc-800 bg-[#171717] p-4"
            >
              <h2 className="mb-3 text-lg font-bold">
                {item.movie.title} ({item.movie.year || "Year unknown"})
              </h2>

              {item.results.length === 0 ? (
                <p className="text-red-400">TMDB match nahi mila.</p>
              ) : (
                <>
                  <select
                    value={selected[item.movie.id] || ""}
                    onChange={(e) =>
                      setSelected((old) => ({
                        ...old,
                        [item.movie.id]: Number(e.target.value),
                      }))
                    }
                    className="mb-4 w-full rounded-lg border border-zinc-700 bg-black p-3 text-white"
                  >
                    <option value="">Skip this movie</option>
                    {item.results.map((result) => (
                      <option key={result.tmdb_id} value={result.tmdb_id}>
                        {result.title} ({result.year || "Year unknown"})
                      </option>
                    ))}
                  </select>

                  {item.results
                    .filter(
                      (result) =>
                        result.tmdb_id === selected[item.movie.id]
                    )
                    .map((result) => (
                      <div key={result.tmdb_id} className="flex gap-4">
                        {result.poster && (
                          <img
                            src={result.poster}
                            alt={result.title}
                            className="w-28 rounded-lg"
                          />
                        )}
                        <div className="text-sm text-gray-300">
                          <p className="font-bold text-white">
                            {result.title} ({result.year})
                          </p>
                          <p className="mt-2">{result.overview}</p>
                          <a
                            href={result.tmdb_url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-3 inline-block text-blue-400 underline"
                          >
                            TMDB Official Page
                          </a>
                        </div>
                      </div>
                    ))}
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
