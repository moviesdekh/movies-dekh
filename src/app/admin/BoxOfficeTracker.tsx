
"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Movie = {
  id: number;
  title: string;
  year: string | null;
};

type MovieTypeRow = {
  id: number;
  content_type: string | null;
};

type Tracking = {
  movie_id: number;
  enabled: boolean;
  source_name: string | null;
  source_movie_url: string | null;
  last_checked_at: string | null;
  last_updated_at: string | null;
  tracking_status: string | null;
  error_message: string | null;
};

type DailyRecord = {
  id: number;
  collection_date: string;
  day_number: number | null;
  india_net_daily: number | null;
  india_net_total: number | null;
  india_gross_total: number | null;
  worldwide_gross_total: number | null;
  source_name: string | null;
  source_url: string | null;
  fetched_at: string;
};

type FetchResponse = {
  success?: boolean;
  message?: string;
  error?: string;
  code?: string;
};

type BulkFailure = {
  title: string;
  error: string;
};

type BulkProgress = {
  done: number;
  total: number;
  success: number;
  failed: number;
};

const TYPE_CHECK_BATCH_SIZE = 500;
const SOURCE_NAME = "Sacnilk";
const BULK_DELAY_MS = 8000;
const RATE_LIMIT_PAUSE_MS = 30000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function BoxOfficeTracker({ movies }: { movies: Movie[] }) {
  const [tracking, setTracking] = useState<Tracking[]>([]);
  const [enabled, setEnabled] = useState<Record<number, boolean>>({});
  const [search, setSearch] = useState("");
  const [selectedMovieId, setSelectedMovieId] = useState<number | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [fetchingId, setFetchingId] = useState<number | null>(null);
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<BulkProgress | null>(null);
  const [bulkFailures, setBulkFailures] = useState<BulkFailure[]>([]);
  const [historyId, setHistoryId] = useState<number | null>(null);
  const [history, setHistory] = useState<DailyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  const [movieTypes, setMovieTypes] = useState<Record<number, string | null>>({});
  const [movieTypesLoading, setMovieTypesLoading] = useState(true);
  const [movieTypesError, setMovieTypesError] = useState("");

  // Movies table se content_type check karenge.
  // WEB_SERIES aur TV_SHOW bulk fetching se exclude rahenge.
  useEffect(() => {
    let cancelled = false;

    async function loadMovieTypes() {
      setMovieTypesLoading(true);
      setMovieTypesError("");
      setMovieTypes({});

      try {
        const typeMap: Record<number, string | null> = {};

        for (let i = 0; i < movies.length; i += TYPE_CHECK_BATCH_SIZE) {
          const chunk = movies.slice(i, i + TYPE_CHECK_BATCH_SIZE);
          const ids = chunk.map((movie) => movie.id);

          if (ids.length === 0) continue;

          const { data, error } = await supabase
            .from("movies")
            .select("id, content_type")
            .in("id", ids);

          if (error) {
            throw new Error(error.message);
          }

          (data || []).forEach((row) => {
            const item = row as MovieTypeRow;
            typeMap[item.id] = item.content_type;
          });
        }

        if (!cancelled) {
          setMovieTypes(typeMap);
          setMovieTypesLoading(false);
        }
      } catch (error) {
        if (!cancelled) {
          setMovieTypesError(
            error instanceof Error
              ? error.message
              : "Movie types load nahi ho paye."
          );
          setMovieTypesLoading(false);
        }
      }
    }

    void loadMovieTypes();

    return () => {
      cancelled = true;
    };
  }, [movies]);

  // Sirf movies ko bulk fetch list mein rakhenge.
  const bulkMovies = useMemo(() => {
    if (movieTypesLoading || movieTypesError) return [];

    return movies.filter((movie) => {
      const contentType = (movieTypes[movie.id] || "")
        .trim()
        .toUpperCase();

      return contentType !== "WEB_SERIES" && contentType !== "TV_SHOW";
    });
  }, [movies, movieTypes, movieTypesLoading, movieTypesError]);

  const skippedSeriesCount = movies.length - bulkMovies.length;

  const filteredMovies = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return [];

    return movies
      .filter((movie) => movie.title.toLowerCase().includes(query))
      .slice(0, 10);
  }, [movies, search]);

  const selectedMovie = movies.find(
    (movie) => movie.id === selectedMovieId
  );

  const selectedTracking = selectedMovie
    ? tracking.find((item) => item.movie_id === selectedMovie.id)
    : undefined;

  const canFetch = selectedMovie
    ? enabled[selectedMovie.id] === true &&
      selectedTracking?.enabled === true
    : false;

  async function loadTracking() {
    setLoading(true);

    const { data, error } = await supabase
      .from("box_office_tracking")
      .select("*");

    if (error) {
      setMessageType("error");
      setMessage("Tracking load error: " + error.message);
      setLoading(false);
      return;
    }

    const rows = (data || []) as Tracking[];
    setTracking(rows);

    const enabledMap: Record<number, boolean> = {};

    rows.forEach((item) => {
      enabledMap[item.movie_id] = item.enabled === true;
    });

    setEnabled(enabledMap);
    setLoading(false);
  }

  useEffect(() => {
    void loadTracking();
  }, []);

  // Individual tracking save logic unchanged.
  async function saveTracking(movie: Movie) {
    setSavingId(movie.id);
    setMessage("");

    const isEnabled = enabled[movie.id] ?? false;

    const savedTracking = tracking.find(
      (item) => item.movie_id === movie.id
    );

    try {
      const { error } = await supabase
        .from("box_office_tracking")
        .upsert(
          {
            movie_id: movie.id,
            enabled: isEnabled,
            source_name: "Indian Box Office",
            source_movie_url: savedTracking?.source_movie_url || null,
            tracking_status: isEnabled ? "Pending" : "Disabled",
            updated_at: new Date().toISOString(),
          },
          { onConflict: "movie_id" }
        );

      if (error) {
        throw new Error(error.message);
      }

      const updatedTracking: Tracking = {
        movie_id: movie.id,
        enabled: isEnabled,
        source_name: "Indian Box Office",
        source_movie_url: savedTracking?.source_movie_url || null,
        last_checked_at: savedTracking?.last_checked_at || null,
        last_updated_at: savedTracking?.last_updated_at || null,
        tracking_status: isEnabled ? "Pending" : "Disabled",
        error_message: null,
      };

      setTracking((previous) => [
        ...previous.filter((item) => item.movie_id !== movie.id),
        updatedTracking,
      ]);

      setEnabled((previous) => ({
        ...previous,
        [movie.id]: isEnabled,
      }));

      setMessageType("success");
      setMessage(
        `${movie.title}: Tracking ${isEnabled ? "ON" : "OFF"} successfully saved.`
      );
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error
          ? "Save error: " + error.message
          : "Tracking save nahi ho payi."
      );
    } finally {
      setSavingId(null);
    }
  }

  async function showHistory(movie: Movie) {
    setHistoryId(movie.id);
    setHistory([]);
    setMessage("");

    const { data, error } = await supabase
      .from("box_office_daily")
      .select("*")
      .eq("movie_id", movie.id)
      .order("collection_date", { ascending: false });

    if (error) {
      setMessageType("error");
      setMessage("History load error: " + error.message);
      return;
    }

    setHistory((data || []) as DailyRecord[]);
  }

  async function getAccessToken() {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error("Login session nahi mili. Dobara login karo.");
    }

    return session.access_token;
  }

  async function fetchMovie(
    movie: Movie,
    accessToken: string,
    bulkMode = false
  ): Promise<FetchResponse> {
    const response = await fetch("/api/box-office-tracker/fetch", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        movieId: movie.id,
        ...(bulkMode ? { bulkMode: true } : {}),
      }),
    });

    const result = (await response.json()) as FetchResponse;

    if (!response.ok || !result.success) {
      const error = new Error(
        result.error || result.message || "Box Office data fetch nahi hua."
      );

      (error as Error & { status?: number; code?: string }).status =
        response.status;

      (error as Error & { status?: number; code?: string }).code =
        result.code || "";

      throw error;
    }

    return result;
  }

  async function fetchNow(movie: Movie) {
    const savedTracking = tracking.find(
      (item) => item.movie_id === movie.id
    );

    if (
      enabled[movie.id] !== true ||
      savedTracking?.enabled !== true
    ) {
      setMessageType("error");
      setMessage("Pehle Tracking ON karo aur SAVE TRACKING button dabao.");
      return;
    }

    setFetchingId(movie.id);
    setMessage("");

    try {
      const accessToken = await getAccessToken();
      const result = await fetchMovie(movie, accessToken);

      await showHistory(movie);
      await loadTracking();

      setMessageType("success");
      setMessage(
        result.message || `${movie.title}: Data successfully fetched.`
      );
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Data fetch karte waqt error aaya."
      );
    } finally {
      setFetchingId(null);
    }
  }

  // AUTOMATIC BULK FETCH
  async function fetchAllMovies() {
    if (
      bulkRunning ||
      movieTypesLoading ||
      movieTypesError ||
      bulkMovies.length === 0
    ) {
      return;
    }

    const totalMovies = bulkMovies.length;

    const confirmed = window.confirm(
      `Total ${totalMovies} movies ki Box Office tracking ON karke automatic fetching shuru karein?\n\n${skippedSeriesCount} WEB SERIES / TV SHOW automatically skip honge.\n\nSystem ek-ek movie fetch karega. Har movie ke beech 4 seconds ka gap rahega. Sacnilk rate limit aane par extra wait hoga. Ismein kaafi samay lag sakta hai.`
    );

    if (!confirmed) return;

    setBulkRunning(true);
    setMessage("");
    setBulkFailures([]);
    setBulkProgress({
      done: 0,
      total: totalMovies,
      success: 0,
      failed: 0,
    });

    try {
      const accessToken = await getAccessToken();

      // Existing tracking records load karke saved URLs preserve karo.
      const { data: existingRows, error: existingError } = await supabase
        .from("box_office_tracking")
        .select("*");

      if (existingError) {
        throw new Error(
          "Existing tracking load error: " + existingError.message
        );
      }

      const existingTrackingMap = new Map<number, Tracking>();

      ((existingRows || []) as Tracking[]).forEach((item) => {
        existingTrackingMap.set(item.movie_id, item);
      });

      // Sab eligible movies ki tracking automatically ON karo.
      for (let i = 0; i < bulkMovies.length; i += 500) {
        const chunk = bulkMovies.slice(i, i + 500);

        const rows = chunk.map((movie) => {
          const existing = existingTrackingMap.get(movie.id);

          return {
            movie_id: movie.id,
            enabled: true,
            source_name: SOURCE_NAME,
            source_movie_url: existing?.source_movie_url || null,
            tracking_status: "Pending",
            last_checked_at: existing?.last_checked_at || null,
            last_updated_at: existing?.last_updated_at || null,
            error_message: null,
            updated_at: new Date().toISOString(),
          };
        });

        const { error } = await supabase
          .from("box_office_tracking")
          .upsert(rows, { onConflict: "movie_id" });

        if (error) {
          throw new Error("Tracking enable error: " + error.message);
        }
      }

      // UI mein bhi tracking ON dikhao.
      setEnabled((previous) => {
        const next = { ...previous };

        bulkMovies.forEach((movie) => {
          next[movie.id] = true;
        });

        return next;
      });

      const updatedTrackingRows: Tracking[] = bulkMovies.map((movie) => {
        const existing = existingTrackingMap.get(movie.id);

        return {
          movie_id: movie.id,
          enabled: true,
          source_name: SOURCE_NAME,
          source_movie_url: existing?.source_movie_url || null,
          last_checked_at: existing?.last_checked_at || null,
          last_updated_at: existing?.last_updated_at || null,
          tracking_status: "Pending",
          error_message: null,
        };
      });

      setTracking((previous) => {
        const bulkIds = new Set(bulkMovies.map((movie) => movie.id));

        return [
          ...previous.filter((item) => !bulkIds.has(item.movie_id)),
          ...updatedTrackingRows,
        ];
      });

      let completed = 0;
      let succeeded = 0;
      let failed = 0;

      const failures: BulkFailure[] = [];

      // Ek-ek movie fetch karo. Ek movie fail hone par bhi process chalta rahega.
      for (let i = 0; i < bulkMovies.length; i++) {
        const movie = bulkMovies[i];

        let result: FetchResponse | null = null;
        let finalError: unknown = null;
        const maxRateLimitRetries = 2;

        for (let attempt = 0; attempt <= maxRateLimitRetries; attempt++) {
          try {
            result = await fetchMovie(movie, accessToken, true);
            finalError = null;
            break;
          } catch (error) {
            finalError = error;

            const errorStatus = (
              error as Error & { status?: number }
            ).status;

            if (errorStatus !== 429 || attempt === maxRateLimitRetries) {
              break;
            }

            console.warn(
              `Sacnilk rate limit: ${movie.title}. Retry ${attempt + 1}/${maxRateLimitRetries} after ${RATE_LIMIT_PAUSE_MS / 1000} seconds.`
            );

            await sleep(RATE_LIMIT_PAUSE_MS);
          }
        }

        if (result) {
          succeeded++;

          console.log(
            `BULK FETCH SUCCESS: ${movie.title}`,
            result.message
          );
        } else {
          failed++;

          const errorMessage =
            finalError instanceof Error
              ? finalError.message
              : "Unknown fetch error";

          failures.push({
            title: movie.title,
            error: errorMessage,
          });

          console.warn(
            `BULK FETCH FAILED: ${movie.title}`,
            errorMessage
          );
        }
        completed++;

        setBulkProgress({
          done: completed,
          total: totalMovies,
          success: succeeded,
          failed,
        });

        setBulkFailures([...failures]);

        // Last movie ke baad unnecessary wait nahi.
        if (i < bulkMovies.length - 1) {
          await sleep(BULK_DELAY_MS);
        }
      }

      await loadTracking();

      setMessageType(failed === 0 ? "success" : "error");
      setMessage(
        `FETCH ALL COMPLETE\n\nEligible Movies: ${totalMovies}\nSkipped Web Series / TV Shows: ${skippedSeriesCount}\nSuccessful: ${succeeded}\nFailed: ${failed}\n\nFailed movies ki list neeche dekho.`
      );
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Bulk fetching start karte waqt error aaya."
      );
    } finally {
      setBulkRunning(false);
      await loadTracking();
    }
  }

  function formatCr(value: number | null) {
    return value === null || value === undefined
      ? "—"
      : `₹${Number(value).toFixed(2)} Cr`;
  }

  const progressPercent =
    bulkProgress && bulkProgress.total > 0
      ? Math.round((bulkProgress.done / bulkProgress.total) * 100)
      : 0;

  return (
    <section className="mb-8 rounded-xl border border-red-900/60 bg-[#151010] p-5 sm:p-6">
      <div className="mb-5">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-red-500">
          Daily Collection Management
        </p>

        <h3 className="text-2xl font-black">
          BOX OFFICE <span className="text-red-600">DAILY TRACKER</span>
        </h3>

        <p className="mt-2 text-sm text-zinc-400">
          Sabhi movies ka Box Office data automatically fetch karo.
        </p>
      </div>

      <div className="mb-5 rounded-lg border border-zinc-700 bg-black/40 p-3 text-sm text-zinc-300">
        Data source: Indian Box Office. Collection figures estimates ho sakte
        hain, official audited figures nahi. Movie ka source page system khud
        discover karega.
      </div>

      <div className="mb-5 rounded-lg border border-red-900/60 bg-black/50 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-bold text-white">AUTOMATIC BULK FETCH</p>

            {movieTypesLoading ? (
              <p className="mt-1 text-xs text-yellow-400">
                Movie types check ho rahe hain...
              </p>
            ) : movieTypesError ? (
              <p className="mt-1 break-words text-xs text-red-400">
                Movie type check error: {movieTypesError}
              </p>
            ) : (
              <p className="mt-1 text-xs text-zinc-400">
                {bulkMovies.length} eligible movies · {skippedSeriesCount} web
                series / TV shows skipped · One-by-one safe fetching
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={fetchAllMovies}
            disabled={
              bulkRunning ||
              loading ||
              movieTypesLoading ||
              Boolean(movieTypesError) ||
              bulkMovies.length === 0
            }
            className="rounded-lg bg-red-600 px-5 py-3 text-sm font-black text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {bulkRunning
              ? "FETCHING ALL MOVIES..."
              : movieTypesLoading
                ? "CHECKING MOVIE TYPES..."
                : "FETCH ALL MOVIES"}
          </button>
        </div>

        {movieTypesError && (
          <p className="mt-3 text-xs text-red-400">
            Bulk fetch safety ke liye rok diya gaya hai. Movies table mein
            content_type check karo. Type check successful hone ke baad hi
            fetching start hogi.
          </p>
        )}

        {bulkProgress && (
          <div className="mt-4">
            <div className="mb-2 flex flex-wrap justify-between gap-2 text-xs">
              <span className="font-bold text-white">
                Progress: {bulkProgress.done} / {bulkProgress.total}
              </span>
              <span className="font-bold text-white">
                {progressPercent}%
              </span>
            </div>

            <div className="h-3 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-red-600 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-zinc-900 p-2">
                <p className="text-zinc-400">Completed</p>
                <p className="mt-1 text-lg font-black text-white">
                  {bulkProgress.done}
                </p>
              </div>

              <div className="rounded-lg bg-zinc-900 p-2">
                <p className="text-zinc-400">Success</p>
                <p className="mt-1 text-lg font-black text-green-400">
                  {bulkProgress.success}
                </p>
              </div>

              <div className="rounded-lg bg-zinc-900 p-2">
                <p className="text-zinc-400">Failed</p>
                <p className="mt-1 text-lg font-black text-red-400">
                  {bulkProgress.failed}
                </p>
              </div>
            </div>
          </div>
        )}

        {bulkFailures.length > 0 && (
          <div className="mt-4 rounded-lg border border-red-900/60 bg-red-950/20 p-3">
            <p className="mb-2 text-sm font-bold text-red-400">
              Failed Movies ({bulkFailures.length})
            </p>

            <div className="max-h-64 space-y-2 overflow-y-auto">
              {bulkFailures.map((item, index) => (
                <div
                  key={`${item.title}-${index}`}
                  className="border-b border-red-900/30 pb-2 last:border-0"
                >
                  <p className="text-xs font-bold text-white">
                    {item.title}
                  </p>
                  <p className="break-words text-xs text-red-300">
                    {item.error}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mb-5">
        <label
          htmlFor="box-office-movie-search"
          className="mb-2 block text-sm font-bold text-white"
        >
          SEARCH MOVIE
        </label>

        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2">
            🔍
          </span>

          <input
            id="box-office-movie-search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSelectedMovieId(null);
              setHistoryId(null);
              setMessage("");
            }}
            placeholder="Movie ka naam likho..."
            className="w-full rounded-lg border border-zinc-700 bg-[#090909] py-3 pl-11 pr-12 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-red-600"
          />

          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSelectedMovieId(null);
                setHistoryId(null);
                setMessage("");
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-red-400"
            >
              CLEAR
            </button>
          )}
        </div>

        {search.trim() && !selectedMovieId && (
          <div className="mt-2 overflow-hidden rounded-lg border border-zinc-800 bg-[#090909]">
            {filteredMovies.length > 0 ? (
              filteredMovies.map((movie) => (
                <button
                  key={movie.id}
                  type="button"
                  onClick={() => {
                    setSelectedMovieId(movie.id);
                    setSearch(movie.title);
                    setMessage("");
                  }}
                  className="flex w-full items-center justify-between border-b border-zinc-800 px-4 py-3 text-left last:border-b-0 hover:bg-zinc-900"
                >
                  <span className="font-semibold text-white">
                    {movie.title}
                  </span>
                  <span className="text-xs text-zinc-500">
                    {movie.year || ""}
                  </span>
                </button>
              ))
            ) : (
              <p className="p-4 text-sm text-zinc-400">
                Movie nahi mili. Dusra naam try karo.
              </p>
            )}
          </div>
        )}

        <p className="mt-2 text-xs text-zinc-500">
          Search results mein se movie select karo. Baaki movies hidden rahengi.
        </p>
      </div>

      {message && (
        <p
          className={`mb-4 whitespace-pre-wrap break-words text-sm ${
            messageType === "success" ? "text-green-400" : "text-red-400"
          }`}
        >
          {message}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-zinc-400">
          Loading tracking settings...
        </p>
      ) : selectedMovie ? (
        <div className="rounded-lg border border-zinc-800 bg-black p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-white">{selectedMovie.title}</p>
              <p className="text-xs text-zinc-500">
                {selectedMovie.year || "Year N/A"} · Movie ID: {selectedMovie.id}
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Status: {selectedTracking?.tracking_status || "Not configured"}
              </p>

              {selectedTracking?.source_movie_url && (
                <p className="mt-1 break-all text-xs text-green-400">
                  Source URL automatically saved
                </p>
              )}

              {selectedTracking?.last_checked_at && (
                <p className="text-xs text-zinc-500">
                  Last checked:{" "}
                  {new Date(selectedTracking.last_checked_at).toLocaleString("en-IN")}
                </p>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm font-semibold text-white">
              <input
                type="checkbox"
                checked={enabled[selectedMovie.id] ?? false}
                onChange={(e) =>
                  setEnabled((previous) => ({
                    ...previous,
                    [selectedMovie.id]: e.target.checked,
                  }))
                }
                disabled={bulkRunning}
                className="h-4 w-4 accent-red-600"
              />
              Tracking ON
            </label>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => saveTracking(selectedMovie)}
              disabled={
                bulkRunning ||
                savingId === selectedMovie.id ||
                fetchingId === selectedMovie.id
              }
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {savingId === selectedMovie.id ? "SAVING..." : "SAVE TRACKING"}
            </button>

            <button
              type="button"
              onClick={() => fetchNow(selectedMovie)}
              disabled={
                bulkRunning ||
                !canFetch ||
                fetchingId === selectedMovie.id ||
                savingId === selectedMovie.id
              }
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-bold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {fetchingId === selectedMovie.id ? "FETCHING..." : "FETCH NOW"}
            </button>

            <button
              type="button"
              onClick={() => showHistory(selectedMovie)}
              disabled={bulkRunning}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              VIEW DAILY HISTORY
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedMovieId(null);
                setSearch("");
                setHistoryId(null);
                setMessage("");
              }}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-sm font-bold text-zinc-300 hover:bg-zinc-800"
            >
              CLOSE MOVIE
            </button>
          </div>

          {!canFetch && (
            <p className="mt-2 text-xs text-yellow-500">
              Individual FETCH NOW ke liye Tracking ON karke SAVE TRACKING dabao.
              FETCH ALL MOVIES sirf movies ki tracking automatically ON karega.
            </p>
          )}

          {historyId === selectedMovie.id && (
            <div className="mt-4 overflow-x-auto rounded-lg border border-zinc-800">
              <div className="flex items-center justify-between bg-zinc-900 p-3">
                <p className="text-sm font-bold text-white">
                  Daily Collection History
                </p>

                <button
                  type="button"
                  onClick={() => setHistoryId(null)}
                  className="text-xs text-red-400"
                >
                  CLOSE
                </button>
              </div>

              {history.length === 0 ? (
                <p className="p-4 text-sm text-zinc-400">
                  Abhi koi daily collection record nahi hai.
                </p>
              ) : (
                <table className="w-full min-w-[650px] text-left text-xs">
                  <thead className="bg-zinc-900 text-zinc-300">
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3">Day</th>
                      <th className="p-3">Daily India Net</th>
                      <th className="p-3">India Net Total</th>
                      <th className="p-3">India Gross</th>
                      <th className="p-3">Worldwide</th>
                    </tr>
                  </thead>

                  <tbody>
                    {history.map((record) => (
                      <tr
                        key={record.id}
                        className="border-t border-zinc-800 text-zinc-300"
                      >
                        <td className="p-3">{record.collection_date}</td>
                        <td className="p-3">{record.day_number ?? "—"}</td>
                        <td className="p-3">{formatCr(record.india_net_daily)}</td>
                        <td className="p-3">{formatCr(record.india_net_total)}</td>
                        <td className="p-3">{formatCr(record.india_gross_total)}</td>
                        <td className="p-3">{formatCr(record.worldwide_gross_total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
