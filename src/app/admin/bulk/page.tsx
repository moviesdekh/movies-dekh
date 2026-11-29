
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type ContentType = "MOVIE" | "TV_SHOW" | "WEB_SERIES";
type DuplicateAction = "UPDATE" | "SKIP";
type HistoryAction = "SAVED" | "UPDATED" | "SKIPPED" | "FAILED";

type PlatformLink = {
  name: string;
  label: string;
  url: string;
};

type CastMember = {
  name: string;
  character: string;
  profile_path: string;
};

type MovieData = {
  title: string;
  slug: string;
  content_type: ContentType;
  year: string;
  release_date?: string | null;
  category: string;
  poster: string;
  backdrop: string;
  tagline: string;
  rating: string;
  genre: string;
  director: string;
  language: string;
  quality: string;
  runtime: string;
  certification: string;
  production_companies: string;
  cast_members: CastMember[];
  story: string;
  screenshots: string[];
  trailer_url: string;
  viewing_url: string;
  platforms: string[];
  platform_links: PlatformLink[];
};

type ExistingMovie = {
  id: number;
  title: string;
  slug: string;
  year: string | null;
  content_type: string | null;
  poster: string | null;
  rating: string | null;
  genre: string | null;
  release_date: string | null;
};

type PreviewItem = {
  input: string;
  movie?: MovieData;
  existing?: ExistingMovie;
  duplicateAction: DuplicateAction;
  error?: string;
  selected: boolean;
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;

  if (error && typeof error === "object") {
    const e = error as Record<string, unknown>;

    return [
      e.message,
      e.details,
      e.hint,
      e.code ? `Code: ${e.code}` : "",
      e.status ? `Status: ${e.status}` : "",
    ]
      .filter(Boolean)
      .map(String)
      .join(" | ");
  }

  return String(error);
}

async function writeHistory(
  entries: {
    title: string;
    slug?: string | null;
    content_type?: string | null;
    action: HistoryAction;
    details?: string | null;
  }[]
) {
  if (entries.length === 0) return;

  const { error } = await supabase
    .from("bulk_upload_history")
    .insert(entries);

  if (error) {
    console.error("History save error:", error.message);
  }
}

const contentOptions: {
  value: ContentType;
  label: string;
  description: string;
}[] = [
  {
    value: "MOVIE",
    label: "MOVIES",
    description: "Bollywood, Hollywood & all films",
  },
  {
    value: "TV_SHOW",
    label: "WEB SERIES",
    description: "TV shows and web series",
  },
];

export default function BulkUploadPage() {
  const router = useRouter();

  const [titles, setTitles] = useState("");
  const [contentType, setContentType] = useState<ContentType>("MOVIE");

  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [previews, setPreviews] = useState<PreviewItem[]>([]);
  const [processed, setProcessed] = useState(0);
  const [message, setMessage] = useState("");

  const [saved, setSaved] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [failed, setFailed] = useState(0);
  const [skippedDuplicateCount, setSkippedDuplicateCount] = useState(0);

  useEffect(() => {
    async function checkLogin() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (
        error ||
        !user ||
        user.id !== "08a320da-e4f1-4a9a-aef3-ffab8a9b20df"
      ) {
        router.replace("/admin");
        return;
      }

      setChecking(false);
    }

    checkLogin();
  }, [router]);

  async function getSessionToken() {
    const {
      data: { session },
      error,
    } = await supabase.auth.getSession();

    if (error) throw error;

    if (!session?.access_token) {
      throw new Error("Login session expired. Please login again.");
    }

    return session.access_token;
  }

  async function fetchPreviews() {
    const names = Array.from(
      new Map(
        titles
          .split("\n")
          .map((name) => name.trim())
          .filter(Boolean)
          .map((name) => [name.toLowerCase(), name])
      ).values()
    );

    if (names.length === 0) {
      setMessage("Pehle titles enter karo.");
      return;
    }

    if (names.length > 1000) {
      setMessage("Ek baar mein maximum 1000 titles allowed hain.");
      return;
    }

    setLoading(true);
    setPreviews(
      names.map((input) => ({
        input,
        selected: false,
        duplicateAction: "SKIP",
      }))
    );
    setProcessed(0);
    setSaved(0);
    setSkipped(0);
    setFailed(0);
    setSkippedDuplicateCount(0);

    const selectedType = contentType;

    const typeLabel =
      contentOptions.find((option) => option.value === selectedType)
        ?.label || "CONTENT";

    setMessage(`${typeLabel} details fetch ho rahi hain...`);

    try {
      const token = await getSessionToken();

      const results: PreviewItem[] = names.map((input) => ({
        input,
        selected: false,
        duplicateAction: "SKIP",
      }));

      let nextIndex = 0;

      async function worker() {
        while (nextIndex < names.length) {
          const index = nextIndex++;

          try {
            const response = await fetch("/api/tmdb/movie", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                title: names[index],
                type: selectedType,
              }),
            });

            const rawResponse = await response.text();

            let result: any;

            try {
              result = JSON.parse(rawResponse);
            } catch {
              throw new Error(
                `API returned HTML instead of JSON. HTTP ${response.status}`
              );
            }

            if (!response.ok) {
              throw new Error(
                result.error || `API error: ${response.status}`
              );
            }

            if (!result.movie) {
              throw new Error("TMDB se details nahi mili.");
            }

            const fetched = result.movie;

            results[index] = {
              input: names[index],
              movie: {
                ...fetched,
                content_type: selectedType,
                screenshots: fetched.screenshots || [],
                platforms: fetched.platforms || [],
                platform_links: fetched.platform_links || [],
                story: fetched.story || "",
                trailer_url: fetched.trailer_url || "",
                backdrop: fetched.backdrop || "",
                tagline: fetched.tagline || "",
                runtime: fetched.runtime || "",
                certification: fetched.certification || "",
                production_companies: fetched.production_companies || "",
                cast_members: Array.isArray(fetched.cast_members)
                  ? fetched.cast_members
                  : [],
              },
              selected: true,
              duplicateAction: "SKIP",
            };
          } catch (error) {
            results[index] = {
              input: names[index],
              error: getErrorMessage(error),
              selected: false,
              duplicateAction: "SKIP",
            };
          } finally {
            setProcessed((value) => value + 1);
            setPreviews([...results]);
          }
        }
      }

      await Promise.all(
        Array.from(
          { length: Math.min(3, names.length) },
          () => worker()
        )
      );

      await writeHistory(
        results
          .filter((item) => item.error)
          .map((item) => ({
            title: item.input,
            content_type: selectedType,
            action: "FAILED" as const,
            details: item.error || "TMDB fetch failed.",
          }))
      );

      const slugs = Array.from(
        new Set(
          results
            .filter((item) => item.movie?.slug)
            .map((item) =>
              String(item.movie!.slug).trim().toLowerCase()
            )
        )
      );

      if (slugs.length > 0) {
        const existingMap = new Map<string, ExistingMovie>();

        for (let i = 0; i < slugs.length; i += 100) {
          const batch = slugs.slice(i, i + 100);

          const { data: existingMovies, error } = await supabase
            .from("movies")
            .select(
              "id, title, slug, year, content_type, poster, rating, genre, release_date"
            )
            .in("slug", batch);

          if (error) {
            throw new Error(
              "Duplicate check failed: " + getErrorMessage(error)
            );
          }

          (existingMovies || []).forEach((movie) => {
            existingMap.set(
              String(movie.slug).trim().toLowerCase(),
              movie as ExistingMovie
            );
          });
        }

        results.forEach((item) => {
          if (!item.movie) return;

          const slug = String(item.movie.slug || "")
            .trim()
            .toLowerCase();

          const existing = existingMap.get(slug);

          if (existing) {
            item.existing = existing;
            item.selected = false;
            item.duplicateAction = "SKIP";
          } else {
            item.selected = true;
          }
        });
      }

      setPreviews([...results]);

      const found = results.filter((item) => item.movie).length;
      const notFound = results.length - found;
      const duplicateCount = results.filter(
        (item) => item.existing
      ).length;
      const newCount = found - duplicateCount;

      setMessage(
        `Fetch complete! New: ${newCount}, Existing duplicates: ${duplicateCount}, Not found: ${notFound}. Duplicate movies ko compare karke UPDATE ya SKIP choose karo.`
      );
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  function toggleMovie(index: number) {
    setPreviews((items) =>
      items.map((item, i) =>
        i === index
          ? { ...item, selected: !item.selected }
          : item
      )
    );
  }

  function setDuplicateAction(
    index: number,
    action: DuplicateAction
  ) {
    setPreviews((items) =>
      items.map((item, i) =>
        i === index
          ? {
              ...item,
              duplicateAction: action,
              selected: action === "UPDATE",
            }
          : item
      )
    );
  }

  function skipDuplicate(index: number) {
    const item = previews[index];

    if (item?.movie) {
      void writeHistory([
        {
          title: item.movie.title,
          slug: item.movie.slug,
          content_type: item.movie.content_type,
          action: "SKIPPED",
          details: "Duplicate manually skipped by admin.",
        },
      ]);
    }

    setSkippedDuplicateCount((count) => count + 1);

    setPreviews((items) =>
      items.filter((_, i) => i !== index)
    );
  }

  function selectAll(checked: boolean) {
    setPreviews((items) =>
      items.map((item) => ({
        ...item,
        selected: Boolean(item.movie) && !item.existing && checked,
      }))
    );
  }

  async function addSelectedMovies() {
    const selected = previews.filter(
      (item) => item.movie && item.selected
    );

    const duplicateSkips = previews.filter(
      (item) =>
        item.movie &&
        item.existing &&
        item.duplicateAction === "SKIP"
    ).length;

    if (selected.length === 0) {
      setMessage(
        "Koi new movie select nahi hai. Duplicate update karna hai to UPDATE EXISTING dabao."
      );
      return;
    }

    const remainingSkipped = previews.filter(
      (item) =>
        item.movie &&
        item.existing &&
        item.duplicateAction === "SKIP"
    );

    if (remainingSkipped.length > 0) {
      await writeHistory(
        remainingSkipped.map((item) => ({
          title: item.movie!.title,
          slug: item.movie!.slug,
          content_type: item.movie!.content_type,
          action: "SKIPPED" as const,
          details: "Duplicate skipped during bulk upload.",
        }))
      );
    }

    setSaving(true);
    setSaved(0);
    setSkipped(duplicateSkips + skippedDuplicateCount);
    setFailed(0);
    setMessage("Selected content database mein save/update ho raha hai...");

    const errors: string[] = [];
    const processedSlugs = new Set<string>();

    let savedCount = 0;
    let skippedCount = duplicateSkips + skippedDuplicateCount;
    let failedCount = 0;

    try {
      for (const item of selected) {
        const movie = item.movie!;
        const slug = String(movie.slug || "").trim();

        try {
          if (!slug) {
            throw new Error("Movie slug missing hai.");
          }

          const normalizedSlug = slug.toLowerCase();

          if (processedSlugs.has(normalizedSlug)) {
            skippedCount++;
            setSkipped(skippedCount);
            continue;
          }

          processedSlugs.add(normalizedSlug);

          const movieToSave = {
            title: movie.title,
            slug,
            content_type: movie.content_type,
            year: movie.year || "",
            release_date: movie.release_date || null,
            category: movie.category || "",
            poster: movie.poster || "",
            backdrop: movie.backdrop || "",
            tagline: movie.tagline || "",
            rating: movie.rating || "",
            genre: movie.genre || "",
            director: movie.director || "",
            language: movie.language || "",
            quality: movie.quality || "",
            runtime: movie.runtime || "",
            certification: movie.certification || "",
            production_companies: movie.production_companies || "",
            cast_members: Array.isArray(movie.cast_members)
              ? movie.cast_members
              : [],
            story: movie.story || "",
            screenshots: Array.isArray(movie.screenshots)
              ? movie.screenshots
              : [],
            trailer_url: movie.trailer_url || "",
            viewing_url: movie.viewing_url || "",
            platforms: Array.isArray(movie.platforms)
              ? movie.platforms
              : [],
            platform_links: Array.isArray(movie.platform_links)
              ? movie.platform_links
              : [],
          };

          let wasUpdated = Boolean(item.existing);
          let error: any = null;

          if (item.existing) {
            const result = await supabase
              .from("movies")
              .update(movieToSave)
              .eq("id", item.existing.id);

            error = result.error;
          } else {
            // पहले से मौजूद slug की जाँच
            const existingResult = await supabase
              .from("movies")
              .select("id")
              .eq("slug", slug)
              .maybeSingle();

            if (existingResult.error) {
              throw new Error(
                `Duplicate check failed: ${getErrorMessage(existingResult.error)}`
              );
            }

            if (existingResult.data?.id) {
              // रिकॉर्ड मौजूद है, इसलिए उसी को अपडेट करो
              const updateResult = await supabase
                .from("movies")
                .update(movieToSave)
                .eq("id", existingResult.data.id);

              error = updateResult.error;
              wasUpdated = !error;
            } else {
              // नया रिकॉर्ड जोड़ो; साथ में unique slug conflict भी संभालो
              const insertResult = await supabase
                .from("movies")
                .insert([movieToSave]);

              error = insertResult.error;

              if (error?.code === "23505") {
                // किसी दूसरे अनुरोध ने इसी slug को पहले जोड़ दिया हो
                const retryLookup = await supabase
                  .from("movies")
                  .select("id")
                  .eq("slug", slug)
                  .maybeSingle();

                if (retryLookup.error) {
                  throw new Error(
                    `Duplicate retry check failed: ${getErrorMessage(retryLookup.error)}`
                  );
                }

                if (retryLookup.data?.id) {
                  const retryUpdate = await supabase
                    .from("movies")
                    .update(movieToSave)
                    .eq("id", retryLookup.data.id);

                  error = retryUpdate.error;
                  wasUpdated = !error;
                }
              }
            }
          }

          if (error) {
            throw new Error(`Supabase: ${getErrorMessage(error)}`);
          }

          await writeHistory([
            {
              title: movie.title,
              slug: movie.slug,
              content_type: movie.content_type,
              action: wasUpdated ? "UPDATED" : "SAVED",
              details: wasUpdated
                ? "Existing movie updated successfully."
                : "New movie added successfully.",
            },
          ]);

          savedCount++;
          setSaved(savedCount);
        } catch (error) {
          failedCount++;
          setFailed(failedCount);

          const errorText = getErrorMessage(error);

          console.error("Content save error:", movie.title, errorText);

          errors.push(`${movie.title}: ${errorText}`);

          await writeHistory([
            {
              title: movie.title,
              slug: movie.slug,
              content_type: movie.content_type,
              action: "FAILED",
              details: errorText,
            },
          ]);
        }
      }

      if (failedCount > 0) {
        setMessage(
          `Upload complete. Saved/Updated: ${savedCount}, Duplicates skipped: ${skippedCount}, Failed: ${failedCount}. First error: ${errors[0]}`
        );
      } else {
        setMessage(
          `Upload successful! ${savedCount} movies saved/updated, ${skippedCount} duplicates skipped.`
        );
      }
    } catch (error) {
      setMessage(`Upload error: ${getErrorMessage(error)}`);
    } finally {
      setSaving(false);
    }
  }

  const readyCount = previews.filter((item) => item.movie).length;

  const duplicateCount = previews.filter(
    (item) => item.existing
  ).length;

  const newCount = readyCount - duplicateCount;

  const selectedCount = previews.filter(
    (item) => item.movie && item.selected
  ).length;

  const contentLabel =
    contentOptions.find((option) => option.value === contentType)?.label ||
    "MOVIES";

  if (checking) {
    return (
      <main className="min-h-screen bg-[#090909] p-10 text-white">
        Checking admin login...
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#090909] p-5 text-white md:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-wide">
              MOVIES <span className="text-red-600">DEKH</span>
            </h1>
            <p className="mt-1 text-xs text-zinc-500">
              CONTENT MANAGEMENT SYSTEM
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => router.push("/admin/history")}
              className="rounded-lg border border-red-700 bg-red-950/30 px-4 py-2 text-sm font-semibold text-red-400 transition hover:bg-red-600 hover:text-white"
            >
              UPLOAD HISTORY
            </button>

            <button
              onClick={() => router.push("/admin")}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-semibold transition hover:border-red-600"
            >
              ← BACK TO ADMIN
            </button>
          </div>
        </div>

        <section className="rounded-2xl border border-zinc-800 bg-[#151515] p-5 md:p-7">
          <div className="mb-6">
            <p className="text-xs font-bold tracking-[3px] text-red-500">
              AUTOMATIC TMDB IMPORT
            </p>

            <h2 className="mt-2 text-2xl font-black md:text-3xl">
              BULK CONTENT IMPORT
            </h2>

            <p className="mt-2 text-sm text-zinc-400">
              Multiple titles fetch karo aur ek saath database mein add karo.
            </p>
          </div>

          <div className="mb-6">
            <label className="mb-3 block text-sm font-bold text-zinc-300">
              SELECT CONTENT TYPE
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {contentOptions.map((option) => {
                const active = contentType === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={loading || saving}
                    onClick={() => {
                      setContentType(option.value);
                      setPreviews([]);
                      setMessage("");
                      setProcessed(0);
                    }}
                    className={`rounded-xl border p-4 text-left transition ${
                      active
                        ? "border-red-600 bg-red-600/10"
                        : "border-zinc-700 bg-black hover:border-zinc-500"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-sm font-black ${
                          active ? "text-red-500" : "text-white"
                        }`}
                      >
                        {option.label}
                      </span>

                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full border text-xs ${
                          active
                            ? "border-red-600 bg-red-600 text-white"
                            : "border-zinc-600 text-transparent"
                        }`}
                      >
                        ✓
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-zinc-500">
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-3 flex items-center justify-between">
            <label className="text-sm font-bold text-zinc-300">
              ENTER {contentLabel} NAMES
            </label>

            <span className="text-xs text-zinc-500">MAX 1000</span>
          </div>

          <textarea
            value={titles}
            onChange={(e) => setTitles(e.target.value)}
            disabled={loading || saving}
            rows={10}
            placeholder={
              contentType === "MOVIE"
                ? "Dangal\n3 Idiots\nJawan\nPathaan\nInception"
                : "Mirzapur\nPanchayat\nThe Family Man\nSacred Games\nFarzi"
            }
            className="w-full rounded-xl border border-zinc-700 bg-black p-4 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-red-600"
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-500">
              {titles.split("\n").filter((x) => x.trim()).length} titles entered
            </p>

            <button
              type="button"
              onClick={() => {
                setTitles("");
                setPreviews([]);
                setMessage("");
                setProcessed(0);
                setSkippedDuplicateCount(0);
              }}
              disabled={loading || saving}
              className="text-xs font-semibold text-zinc-400 hover:text-white disabled:opacity-40"
            >
              CLEAR ALL
            </button>
          </div>

          <button
            onClick={fetchPreviews}
            disabled={loading || saving}
            className="mt-6 w-full rounded-xl bg-red-600 p-4 font-black tracking-wide transition hover:bg-red-700 disabled:opacity-50"
          >
            {loading
              ? "FETCHING DETAILS..."
              : `FETCH ${contentLabel} DETAILS →`}
          </button>
        </section>

        {(loading || previews.length > 0) && (
          <section className="mt-6 rounded-2xl border border-zinc-800 bg-[#151515] p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold tracking-widest text-red-500">
                  IMPORT PREVIEW
                </p>
                <h3 className="mt-1 text-xl font-black">
                  {contentLabel} RESULTS
                </h3>
              </div>

              <span className="rounded-lg bg-black px-3 py-2 text-sm font-bold text-red-400">
                {processed} / {previews.length}
              </span>
            </div>

            {loading && (
              <div className="mt-5 h-2 overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-red-600 transition-all"
                  style={{
                    width: `${
                      previews.length
                        ? (processed / previews.length) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            )}

            {previews.length > 0 && (
              <>
                <div className="my-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg bg-black p-3">
                    <p className="text-xl font-black text-white">{readyCount}</p>
                    <p className="text-xs text-zinc-500">FOUND</p>
                  </div>

                  <div className="rounded-lg bg-black p-3">
                    <p className="text-xl font-black text-green-400">{newCount}</p>
                    <p className="text-xs text-zinc-500">NEW MOVIES</p>
                  </div>

                  <div className="rounded-lg bg-black p-3">
                    <p className="text-xl font-black text-yellow-400">
                      {duplicateCount}
                    </p>
                    <p className="text-xs text-zinc-500">DUPLICATES</p>
                  </div>

                  <div className="rounded-lg bg-black p-3">
                    <p className="text-xl font-black text-white">
                      {selectedCount}
                    </p>
                    <p className="text-xs text-zinc-500">SELECTED</p>
                  </div>
                </div>

                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
                  <p className="text-sm text-zinc-400">
                    New movies automatically selected. Duplicates need your decision.
                  </p>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => selectAll(true)}
                      disabled={loading || saving}
                      className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-bold hover:bg-zinc-700"
                    >
                      SELECT NEW ALL
                    </button>

                    <button
                      type="button"
                      onClick={() => selectAll(false)}
                      disabled={loading || saving}
                      className="rounded-lg bg-zinc-800 px-3 py-2 text-xs font-bold hover:bg-zinc-700"
                    >
                      DESELECT ALL
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  {previews.map((item, index) => (
                    <div
                      key={`${item.input}-${index}`}
                      className={`rounded-xl border p-4 ${
                        item.existing
                          ? "border-yellow-900/70 bg-black"
                          : "border-zinc-800 bg-black"
                      }`}
                    >
                      {item.movie ? (
                        <>
                          {item.existing && (
                            <div className="mb-4 rounded-lg border border-yellow-900/60 bg-yellow-950/20 p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-sm font-black text-yellow-400">
                                  DUPLICATE FOUND
                                </p>
                                <span className="text-xs text-zinc-400">
                                  Already in your database
                                </span>
                              </div>

                              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                                <div className="rounded-lg bg-black/60 p-3">
                                  <p className="mb-2 text-xs font-bold text-zinc-400">
                                    EXISTING DATABASE MOVIE
                                  </p>

                                  <div className="flex gap-3">
                                    {item.existing.poster ? (
                                      <img
                                        src={item.existing.poster}
                                        alt={item.existing.title}
                                        className="h-24 w-16 rounded object-cover"
                                      />
                                    ) : (
                                      <div className="h-24 w-16 rounded bg-zinc-800" />
                                    )}

                                    <div className="min-w-0">
                                      <p className="text-sm font-bold text-white">
                                        {item.existing.title}
                                      </p>
                                      <p className="mt-1 text-xs text-zinc-400">
                                        Year: {item.existing.year || "N/A"}
                                      </p>
                                      <p className="mt-1 text-xs text-yellow-400">
                                        Rating: {item.existing.rating || "N/A"}
                                      </p>
                                      <p className="mt-1 text-xs text-zinc-500">
                                        {item.existing.genre || "Genre N/A"}
                                      </p>
                                    </div>
                                  </div>
                                </div>

                                <div className="rounded-lg bg-black/60 p-3">
                                  <p className="mb-2 text-xs font-bold text-zinc-400">
                                    NEW TMDB DETAILS
                                  </p>

                                  <div className="flex gap-3">
                                    {item.movie.poster ? (
                                      <img
                                        src={item.movie.poster}
                                        alt={item.movie.title}
                                        className="h-24 w-16 rounded object-cover"
                                      />
                                    ) : (
                                      <div className="h-24 w-16 rounded bg-zinc-800" />
                                    )}

                                    <div className="min-w-0">
                                      <p className="text-sm font-bold text-white">
                                        {item.movie.title}
                                      </p>
                                      <p className="mt-1 text-xs text-zinc-400">
                                        Year: {item.movie.year || "N/A"}
                                      </p>
                                      <p className="mt-1 text-xs text-yellow-400">
                                        Rating: {item.movie.rating || "N/A"}
                                      </p>
                                      <p className="mt-1 text-xs text-zinc-500">
                                        {item.movie.genre || "Genre N/A"}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <p className="mt-3 break-all text-[11px] text-zinc-500">
                                Matching slug: {item.movie.slug}
                              </p>

                              <div className="mt-4 grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() =>
                                    setDuplicateAction(index, "UPDATE")
                                  }
                                  className={`rounded-lg p-3 text-xs font-black transition ${
                                    item.duplicateAction === "UPDATE"
                                      ? "bg-green-600 text-white"
                                      : "border border-green-700 text-green-400 hover:bg-green-950/40"
                                  }`}
                                >
                                  UPDATE EXISTING
                                </button>

                                <button
                                  type="button"
                                  disabled={saving || loading}
                                  onClick={() => skipDuplicate(index)}
                                  className="rounded-lg bg-yellow-600 p-3 text-xs font-black text-black transition hover:bg-yellow-500 disabled:opacity-50"
                                >
                                  SKIP
                                </button>
                              </div>

                              <p className="mt-2 text-center text-xs text-zinc-500">
                                Selected action:{" "}
                                <span
                                  className={
                                    item.duplicateAction === "UPDATE"
                                      ? "font-bold text-green-400"
                                      : "font-bold text-yellow-400"
                                  }
                                >
                                  {item.duplicateAction}
                                </span>
                              </p>
                            </div>
                          )}

                          {!item.existing && (
                            <div className="mb-3 flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={item.selected}
                                disabled={saving}
                                onChange={() => toggleMovie(index)}
                                className="h-5 w-5 accent-red-600"
                              />
                              <span className="rounded bg-green-950/40 px-2 py-1 text-[10px] font-bold text-green-400">
                                NEW MOVIE
                              </span>
                            </div>
                          )}

                          <div className="flex gap-3 md:gap-4">
                            {item.movie.poster ? (
                              <img
                                src={item.movie.poster}
                                alt={item.movie.title}
                                className="h-36 w-24 shrink-0 rounded-lg object-cover"
                              />
                            ) : (
                              <div className="flex h-36 w-24 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-xs text-zinc-400">
                                NO POSTER
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="font-bold text-white">
                                  {item.movie.title}
                                </h4>

                                <span className="rounded bg-red-600/15 px-2 py-1 text-[10px] font-bold text-red-400">
                                  {item.movie.content_type === "MOVIE"
                                    ? "MOVIE"
                                    : "WEB SERIES"}
                                </span>
                              </div>

                              {item.movie.tagline && (
                                <p className="mt-2 text-xs italic text-zinc-500">
                                  {item.movie.tagline}
                                </p>
                              )}

                              <p className="mt-2 text-xs text-zinc-400">
                                {item.movie.year || "Year N/A"} ·{" "}
                                {item.movie.genre || "Genre N/A"}
                              </p>

                              <p className="mt-2 text-sm text-yellow-400">
                                ★ {item.movie.rating || "N/A"}
                              </p>

                              <p className="mt-2 text-xs text-zinc-300">
                                {contentType === "MOVIE" ? "Director" : "Creator"}
                                : {item.movie.director || "N/A"}
                              </p>

                              <p className="mt-2 text-xs text-zinc-400">
                                Runtime: {item.movie.runtime || "N/A"} ·
                                Certification: {item.movie.certification || "N/A"}
                              </p>

                              <p className="mt-2 text-xs text-zinc-400">
                                Language: {item.movie.language || "N/A"}
                              </p>

                              <p className="mt-2 text-xs text-zinc-400">
                                Production:{" "}
                                {item.movie.production_companies || "N/A"}
                              </p>

                              <p className="mt-2 text-sm leading-6 text-zinc-400">
                                {item.movie.story || "Story not available from TMDB."}
                              </p>
                            </div>
                          </div>

                          {item.movie.backdrop && (
                            <div className="mt-5">
                              <p className="mb-2 text-xs font-bold text-zinc-300">
                                CINEMATIC BACKDROP
                              </p>
                              <img
                                src={item.movie.backdrop}
                                alt={`${item.movie.title} backdrop`}
                                className="aspect-video w-full rounded-lg object-cover"
                              />
                            </div>
                          )}

                          <div className="mt-5">
                            <p className="mb-3 text-xs font-bold tracking-wider text-zinc-300">
                              CAST & ACTORS ({item.movie.cast_members.length})
                            </p>

                            {item.movie.cast_members.length > 0 ? (
                              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                                {item.movie.cast_members.map((person, i) => (
                                  <div
                                    key={`${person.name}-${i}`}
                                    className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900"
                                  >
                                    {person.profile_path ? (
                                      <img
                                        src={person.profile_path}
                                        alt={person.name}
                                        className="aspect-[3/4] w-full object-cover"
                                      />
                                    ) : (
                                      <div className="flex aspect-[3/4] items-center justify-center bg-zinc-800 text-xs text-zinc-500">
                                        NO PHOTO
                                      </div>
                                    )}

                                    <div className="p-2">
                                      <p className="truncate text-xs font-bold text-white">
                                        {person.name}
                                      </p>
                                      <p className="mt-1 truncate text-[10px] text-zinc-500">
                                        {person.character || "Cast"}
                                      </p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-zinc-500">
                                Cast information not available.
                              </p>
                            )}
                          </div>

                          <div className="mt-5">
                            <p className="mb-3 text-xs font-bold tracking-wider text-zinc-300">
                              SCREENSHOTS ({item.movie.screenshots.length})
                            </p>

                            {item.movie.screenshots.length > 0 ? (
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                                {item.movie.screenshots.map((image, i) => (
                                  <a
                                    key={i}
                                    href={image}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <img
                                      src={image}
                                      alt={`${item.movie!.title} screenshot ${i + 1}`}
                                      className="h-24 w-full rounded-lg object-cover transition hover:opacity-80"
                                    />
                                  </a>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-zinc-500">
                                Screenshots not available.
                              </p>
                            )}
                          </div>

                          <div className="mt-5">
                            <p className="mb-3 text-xs font-bold tracking-wider text-zinc-300">
                              OFFICIAL TRAILER
                            </p>

                            {item.movie.trailer_url ? (
                              <a
                                href={item.movie.trailer_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-block rounded-lg bg-red-600 px-4 py-2 text-xs font-black transition hover:bg-red-700"
                              >
                                ▶ OPEN TRAILER
                              </a>
                            ) : (
                              <p className="text-xs text-zinc-500">
                                Trailer not available from TMDB.
                              </p>
                            )}
                          </div>

                          <div className="mt-5">
                            <p className="mb-3 text-xs font-bold tracking-wider text-zinc-300">
                              AVAILABLE OTT PLATFORMS
                            </p>

                            {item.movie.platform_links.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {item.movie.platform_links.map((platform) => (
                                  <a
                                    key={platform.name}
                                    href={platform.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-lg border border-red-600/70 px-3 py-2 text-xs font-bold text-red-400 transition hover:bg-red-600 hover:text-white"
                                  >
                                    {platform.label}
                                  </a>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-zinc-500">
                                OTT availability not listed for India.
                              </p>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="py-3">
                          <p className="font-bold text-white">{item.input}</p>
                          <p className="mt-2 text-sm text-red-400">
                            {item.error || "Details loading..."}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  onClick={addSelectedMovies}
                  disabled={loading || saving || selectedCount === 0}
                  className="mt-6 w-full rounded-xl bg-red-600 p-4 font-black tracking-wide transition hover:bg-red-700 disabled:opacity-50"
                >
                  {saving
                    ? "SAVING TO DATABASE..."
                    : `SAVE NEW / UPDATE SELECTED (${selectedCount})`}
                </button>
              </>
            )}
          </section>
        )}

        {(saved > 0 || skipped > 0 || failed > 0 || skippedDuplicateCount > 0) && (
          <section className="mt-5 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl border border-green-900/50 bg-green-950/30 p-4">
              <p className="text-2xl font-black text-green-400">{saved}</p>
              <p className="mt-1 text-xs text-zinc-400">SAVED / UPDATED</p>
            </div>

            <div className="rounded-xl border border-yellow-900/50 bg-yellow-950/30 p-4">
              <p className="text-2xl font-black text-yellow-400">
                {Math.max(skipped, skippedDuplicateCount)}
              </p>
              <p className="mt-1 text-xs text-zinc-400">DUPLICATES SKIPPED</p>
            </div>

            <div className="rounded-xl border border-red-900/50 bg-red-950/30 p-4">
              <p className="text-2xl font-black text-red-400">{failed}</p>
              <p className="mt-1 text-xs text-zinc-400">FAILED</p>
            </div>
          </section>
        )}

        {message && (
          <p className="mt-5 break-words rounded-xl border border-zinc-800 bg-[#151515] p-4 text-center text-sm text-zinc-300">
            {message}
          </p>
        )}

        <p className="mt-6 text-xs leading-6 text-zinc-500">
          Content details TMDB se aati hain. Duplicate matching slug ke basis
          par hoti hai. Update karne par TMDB details update hongi; Box Office
          jaise alag manual database fields preserve rahenge. Add karne se pehle
          preview check karo.
        </p>
      </div>
    </main>
  );
}
