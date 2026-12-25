
export const instant = false;

import { notFound } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import BoxOfficeArticle from "./BoxOfficeArticle";
import type { Metadata } from "next";

type PlatformLink = {
  name: string;
  label?: string;
  url: string;
};

function getYouTubeEmbed(url: string) {
  try {
    const parsed = new URL(url);
    let videoId = "";

    if (parsed.hostname.includes("youtu.be")) {
      videoId = parsed.pathname.slice(1);
    } else if (parsed.hostname.includes("youtube.com")) {
      videoId =
        parsed.searchParams.get("v") ||
        parsed.pathname.split("/embed/")[1]?.split("/")[0] ||
        parsed.pathname.split("/shorts/")[1]?.split("/")[0] ||
        "";
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

    return `https://www.youtube.com/embed/${videoId}`;
  } catch {
    return null;
  }
}

function isValidHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function getPlatformStyle(name: string) {
  const styles: Record<string, string> = {
    Netflix: "bg-[#B20710] hover:bg-[#8f0610]",
    "Prime Video": "bg-[#00A8E0] hover:bg-[#008cbd] text-black",
    JioHotstar: "bg-[#102b68] hover:bg-[#193d8c]",
    ZEE5: "bg-[#242424] hover:bg-[#383838] border border-purple-500/50",
    SonyLIV:
      "bg-gradient-to-r from-[#5d168c] to-[#b51e70] hover:opacity-90",
  };

  return styles[name] || "bg-[#252525] hover:bg-[#383838]";
}

function formatCollection(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return "N/A";
  }

  const number = typeof value === "number" ? value : Number(value);

  if (!Number.isFinite(number)) {
    return String(value).trim() || "N/A";
  }

  return `\u20B9${number.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })} Cr`;
}

function SectionTitle({
  eyebrow,
  title,
}: {
  eyebrow?: string;
  title: string;
}) {
  return (
    <div className="mb-6">
      {eyebrow && (
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.3em] text-red-500">
          {eyebrow}
        </p>
      )}

      <h2 className="border-l-4 border-red-600 pl-4 text-xl font-black uppercase tracking-wide sm:text-2xl">
        {title}
      </h2>
    </div>
  );
}

function InfoItem({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-gray-500">
        {label}
      </p>

      <p className="break-words text-sm font-semibold text-gray-200">
        {value || "Not added"}
      </p>
    </div>
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  const { data: movie } = await supabase
    .from("movies")
    .select("title, slug, year, category, content_type, genre, language, story, poster, rating")
    .eq("slug", slug)
    .maybeSingle();

  if (!movie) {
    return {
      title: "Movie Not Found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const movieTitle = movie.title || "Movie";
  const year = movie.year ? ` (${movie.year})` : "";
  const type = movie.content_type || movie.category || "Movie";

  const descriptionText = [
    `${movieTitle}${year} -`,
    `Explore ${type.toLowerCase()} details, story, cast, rating,`,
    "reviews, box office collection and official OTT streaming platforms on MOVIES DEKH.",
  ].join(" ");

  const cleanStory = movie.story
  ? String(movie.story).replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim()
  : "";

const description = cleanStory
  ? cleanStory.length <= 160
    ? cleanStory
    : `${cleanStory.slice(0, 157).replace(/\s+\S*$/, "").trimEnd()}...`
  : descriptionText;

  const canonicalUrl = `https://www.moviesdekh.com/movie/${movie.slug}`;

  return {
    title: `${movieTitle}${year} - Cast, Story, Rating & Where to Watch`,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      url: canonicalUrl,
      title: `${movieTitle}${year} - MOVIES DEKH`,
      description,
      siteName: "MOVIES DEKH",
      images: movie.poster
        ? [
            {
              url: movie.poster,
              alt: `${movieTitle} poster`,
            },
          ]
        : [],
    },
    twitter: {
      card: "summary_large_image",
      title: `${movieTitle}${year} - MOVIES DEKH`,
      description,
      images: movie.poster ? [movie.poster] : [],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
      },
    },
  };
}


// Fetch verified season and episode information from TMDB.
async function getSeriesSeasons(tmdbId: number | null, isSeries: boolean) {
  if (!isSeries || !tmdbId || !Number.isInteger(Number(tmdbId))) {
    return [];
  }

  const accessToken =
    process.env.TMDB_READ_ACCESS_TOKEN ||
    process.env.TMDB_ACCESS_TOKEN;

  const apiKey = process.env.TMDB_API_KEY;

  if (!accessToken && !apiKey) return [];

  const headers: HeadersInit = accessToken
    ? {
        Authorization: `Bearer ${accessToken}`,
        accept: "application/json",
      }
    : {};

  const authQuery = !accessToken && apiKey
    ? `?api_key=${encodeURIComponent(apiKey)}`
    : "?language=en-US";

  const baseUrl = `https://api.themoviedb.org/3/tv/${tmdbId}`;

  try {
    const detailsResponse = await fetch(
      `${baseUrl}${authQuery}`,
      { headers, next: { revalidate: 3600 } }
    );

    if (!detailsResponse.ok) return [];

    const details = await detailsResponse.json();

    const seasons = (details.seasons || []).filter(
      (season: any) =>
        Number(season.season_number) > 0 &&
        Number(season.episode_count) > 0
    );

    return await Promise.all(
      seasons.map(async (season: any) => {
        try {
          const seasonResponse = await fetch(
            `${baseUrl}/season/${season.season_number}${authQuery}`,
            { headers, next: { revalidate: 3600 } }
          );

          if (!seasonResponse.ok) return null;

          const seasonData = await seasonResponse.json();

          return {
            season_number: seasonData.season_number,
            name: seasonData.name || `Season ${season.season_number}`,
            air_date: seasonData.air_date || "",
            episodes: (seasonData.episodes || []).map((episode: any) => ({
              id: episode.id,
              episode_number: episode.episode_number,
              name: episode.name || `Episode ${episode.episode_number}`,
              overview: episode.overview || "",
              air_date: episode.air_date || "",
              runtime: episode.runtime || null,
              still_path: episode.still_path
                ? `https://image.tmdb.org/t/p/w500${episode.still_path}`
                : "",
            })),
          };
        } catch {
          return null;
        }
      })
    ).then((items) => items.filter(Boolean));
  } catch (error) {
    console.error("TMDB season fetch error:", error);
    return [];
  }
}
export default async function MovieDetails({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const { data: movie, error } = await supabase
    .from("movies")
    .select("id, tmdb_id, title, slug, year, category, content_type, genre, language, story, poster, backdrop, tagline, rating, release_date, runtime, certification, director, production_companies, screenshots, trailer_url, platforms, platform_links, viewing_url, box_office_india_net, box_office_india_gross, box_office_worldwide, box_office_budget, box_office_status")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    throw new Error("Movie load nahi hui: " + error.message);
  }

  if (!movie) notFound();

  const isSeriesContent = /TV_SHOW|WEB_SERIES|TV SHOW|TV SERIES|SERIES/i.test(
    String(movie.content_type || movie.category || "")
  );

  const seriesSeasons = await getSeriesSeasons(
    movie.tmdb_id ? Number(movie.tmdb_id) : null,
    isSeriesContent
  );

  // Load independent movie-page data queries in parallel.
  const [
    dailyBoxOfficeResult,
    boxOfficeArticleResult,
    relatedMoviesResult,
  ] = await Promise.all([
    supabaseAdmin
      .from("box_office_daily")
      .select(`
        id,
        collection_date,
        day_number,
        india_net_daily,
        india_net_total,
        india_gross_total,
        worldwide_gross_total,
        source_name,
        source_url,
        fetched_at
      `)
      .eq("movie_id", movie.id)
      .order("collection_date", { ascending: false })
      .order("fetched_at", { ascending: false })
      .limit(10),

    supabase
      .from("box_office_articles")
      .select(
        "headline_hi, headline_en, headline, article_content_hi, article_content_en, article_content, content, release_year"
      )
      .eq("movie_id", movie.id)
      .eq("status", "PUBLISHED")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),

    supabase
      .from("movies")
      .select("id, title, slug, poster, year, rating, genre, content_type, category")
      .neq("slug", slug)
      .order("id", { ascending: false })
      .limit(40),
  ]);

  const {
    data: dailyBoxOfficeRows,
    error: dailyBoxOfficeError,
  } = dailyBoxOfficeResult;

  const {
    data: boxOfficeArticle,
    error: articleError,
  } = boxOfficeArticleResult;

  const relatedCandidates = relatedMoviesResult.data || [];

  const normalizeRelatedValue = (value: unknown) =>
    String(value || "").trim().toLowerCase();

  const currentContentType = normalizeRelatedValue(
    movie.content_type || movie.category
  );

  const currentGenres = new Set(
    String(movie.genre || "")
      .split(/[,|/]/)
      .map((genre) => normalizeRelatedValue(genre))
      .filter(Boolean)
  );

  const allMovies = relatedCandidates
    .map((item) => {
      const itemContentType = normalizeRelatedValue(
        item.content_type || item.category
      );

      const itemGenres = String(item.genre || "")
        .split(/[,|/]/)
        .map((genre) => normalizeRelatedValue(genre))
        .filter(Boolean);

      const sameContentType =
        currentContentType && itemContentType === currentContentType;

      const sharedGenres = itemGenres.filter((genre) =>
        currentGenres.has(genre)
      ).length;

      return {
        ...item,
        relevanceScore: (sameContentType ? 4 : 0) + sharedGenres * 2,
      };
    })
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, 8);

  if (dailyBoxOfficeError) {
    console.error(
      "Daily Box Office Error:",
      dailyBoxOfficeError.message
    );
  }

  const latestDailyBoxOffice = dailyBoxOfficeRows?.[0] || null;

  if (articleError) {
    console.error("Box Office Article Error:", articleError.message);
  }
  // SCREENSHOTS
  const screenshots: string[] = Array.isArray(movie.screenshots)
    ? movie.screenshots.filter(
        (url: unknown): url is string =>
          typeof url === "string" && isValidHttpUrl(url)
      )
    : [];

  // TRAILER
  const trailerEmbed =
    typeof movie.trailer_url === "string"
      ? getYouTubeEmbed(movie.trailer_url)
      : null;

  // OTT LINKS - VERIFIED DIRECT LINKS + OFFICIAL SEARCH FALLBACKS
  const savedLinks: PlatformLink[] = Array.isArray(movie.platform_links)
    ? movie.platform_links
    : [];

  const verifiedSavedLinks = savedLinks.filter((item) => {
    if (
      !item ||
      typeof item.name !== "string" ||
      typeof item.url !== "string"
    ) return false;

    try {
      const url = new URL(item.url.trim());
      if (url.protocol !== "https:") return false;

      const host = url.hostname.toLowerCase();
      const path = url.pathname.toLowerCase();

      const isNetflix =
        host === "netflix.com" && /^\/title\/\d+/.test(path);

      const isPrime =
        (host === "primevideo.com" || host === "amazon.com") &&
        (/\/detail\//.test(path) || /\/gp\/video\/detail\//.test(path));

      const isHotstar =
        host === "hotstar.com" && /^\/in\/(movies|shows)\//.test(path);

      const isZee5 =
        host === "zee5.com" &&
        /^\/(movies|tvshows|web-series)\/details\//.test(path);

      const isSonyLIV =
        host === "sonyliv.com" && /^\/(movies|shows)\//.test(path);

      const hasSearchQuery = [
        "q",
        "phrase",
        "search_query"
      ].some((key) => url.searchParams.has(key));

      return (
        !hasSearchQuery &&
        (isNetflix || isPrime || isHotstar || isZee5 || isSonyLIV)
      );
    } catch {
      return false;
    }
  });

  const titleQuery = encodeURIComponent(String(movie.title || "").trim());

  const platformSearches = [
    {
      name: "Netflix",
      label: "SEARCH ON NETFLIX",
      url: `https://www.netflix.com/search?q=${titleQuery}`,
    },
    {
      name: "Prime Video",
      label: "SEARCH ON PRIME VIDEO",
      url: `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${titleQuery}`,
    },
    {
      name: "JioHotstar",
      label: "SEARCH ON JIOHOTSTAR",
      url: `https://www.hotstar.com/in/explore?search_query=${titleQuery}`,
    },
    {
      name: "ZEE5",
      label: "SEARCH ON ZEE5",
      url: `https://www.zee5.com/search?q=${titleQuery}`,
    },
    {
      name: "SonyLIV",
      label: "SEARCH ON SONYLIV",
      url: `https://www.sonyliv.com/search/${titleQuery}`,
    },
  ];

  const availablePlatformNames = Array.isArray(movie.platforms)
    ? movie.platforms.map((name: unknown) => String(name).trim().toLowerCase())
    : [];

  const watchLinks = platformSearches
    .filter((platform) =>
      availablePlatformNames.includes(platform.name.toLowerCase())
    )
    .map((platform) => {
      const directLink = verifiedSavedLinks.find(
        (item) =>
          item.name.trim().toLowerCase() === platform.name.toLowerCase()
      );

      return directLink
        ? {
            name: platform.name,
            label: directLink.label?.trim() || "WATCH NOW",
            url: directLink.url.trim(),
          }
        : platform;
    });
  // POSTER AND BACKDROP
  const posterIsValid =
    typeof movie.poster === "string" && isValidHttpUrl(movie.poster);

  const backdropIsValid =
    typeof movie.backdrop === "string" &&
    isValidHttpUrl(movie.backdrop);

  const heroImage = backdropIsValid
    ? movie.backdrop
    : posterIsValid
      ? movie.poster
      : "";

  const heroBackground = heroImage
    ? {
        backgroundImage: `linear-gradient(to right, #080808 5%, rgba(8,8,8,.94) 35%, rgba(8,8,8,.65) 70%, #080808 100%), linear-gradient(to top, #080808 0%, transparent 65%), url("${heroImage}")`,
      }
    : {};

  const movieType = movie.content_type || movie.category || "Movie";

  const isSeries = /TV_SHOW|WEB_SERIES|TV SHOW|TV SERIES|SERIES/i.test(
    String(movie.content_type || movie.category || "")
  );

  const structuredData = {
    "@context": "https://schema.org",
    "@type": isSeries ? "TVSeries" : "Movie",
    name: movie.title,
    url: `https://www.moviesdekh.com/movie/${movie.slug}`,
    ...(movie.poster ? { image: movie.poster } : {}),
    ...(movie.genre ? { genre: String(movie.genre).split(",").map((item: string) => item.trim()).filter(Boolean) } : {}),
    ...(movie.language ? { inLanguage: movie.language } : {}),
    ...(movie.release_date ? (isSeries ? { startDate: movie.release_date } : { datePublished: movie.release_date }) : {}),
    ...(movie.story ? { description: String(movie.story).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 500) } : {}),
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[#080808] text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      {/* HEADER */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-black/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="shrink-0">
            <h1
              className="movie-logo text-2xl sm:text-3xl"
              style={{ fontFamily: "Nosifer, cursive" }}
            >
              <span className="text-red-600">MOV</span>
              <span className="text-white">IES</span>
              <span className="ml-2 text-red-600">DE</span>
              <span className="text-white">KH</span>
            </h1>
          </Link>

          <Link
            href="/"
            className="rounded-full border border-white/15 px-5 py-2 text-xs font-bold uppercase tracking-wider transition hover:border-red-500 hover:bg-red-600"
          >
            ← Home
          </Link>
        </div>
      </header>

      {/* CINEMATIC HERO - REDESIGNED */}
      <section
        className="relative isolate overflow-hidden border-b border-white/10 bg-[#080808]"
        style={heroBackground}
      >
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#080808] via-[#080808]/95 to-[#080808]/60" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#080808] via-transparent to-black/30" />

        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-[300px_1fr] md:gap-14 md:py-20">
          <div className="mx-auto w-full max-w-[245px] md:max-w-[300px]">
            <div className="group relative overflow-hidden rounded-2xl border border-white/15 bg-[#151515] shadow-[0_25px_90px_rgba(0,0,0,.8)]">
              {posterIsValid ? (
                <img
                  src={movie.poster}
                  alt={movie.title}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  className="aspect-[2/3] w-full object-cover transition duration-700 group-hover:scale-105"
                />
              ) : (
                <div className="flex aspect-[2/3] items-center justify-center p-5 text-center text-sm text-gray-500">
                  Poster Not Available
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/10" />
              <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-black/60 to-transparent" />
            </div>
            <p className="mt-4 text-center text-[10px] font-bold uppercase tracking-[0.3em] text-gray-500">
              MOVIES DEKH EXCLUSIVE
            </p>
          </div>

          <div className="min-w-0">
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-red-600 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] shadow-lg shadow-red-950/40">
                {movieType}
              </span>
              {movie.language && (
                <span className="rounded-md border border-white/20 bg-black/40 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-300">
                  {movie.language}
                </span>
              )}
              {movie.certification && (
                <span className="rounded-md border border-yellow-500/40 bg-yellow-500/10 px-3 py-1.5 text-[10px] font-bold text-yellow-400">
                  {movie.certification}
                </span>
              )}
            </div>

            <h2 className="max-w-4xl text-4xl font-black leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-7xl">
              {movie.title}
            </h2>

            {movie.tagline && (
              <p className="mt-4 text-base italic text-gray-300 sm:text-lg">
                {movie.tagline}
              </p>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-3 rounded-xl border border-yellow-500/25 bg-yellow-500/10 px-4 py-3">
                <span className="text-2xl text-yellow-400">★</span>
                <div>
                  <p className="text-xl font-black text-yellow-400">{movie.rating || "N/A"}</p>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400">Rating</p>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/40 px-4 py-3">
                <p className="text-lg font-black text-white">{movie.year || "N/A"}</p>
                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500">Release Year</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/40 px-4 py-3">
                <p className="text-lg font-black text-white">{movie.runtime ? `${movie.runtime} min` : "N/A"}</p>
                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500">Runtime</p>
              </div>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-x-5 gap-y-5 rounded-2xl border border-white/10 bg-black/45 p-5 backdrop-blur-md sm:grid-cols-3 sm:p-6">
              <InfoItem label="Genre" value={movie.genre || movie.category || "Not added"} />
              <InfoItem label="Language" value={movie.language || "Not added"} />
              <InfoItem label="Director / Creator" value={movie.director || "Not added"} />
              <InfoItem label="Release Date" value={movie.release_date || "Not added"} />
              <InfoItem label="Certification" value={movie.certification || "Not added"} />
              <InfoItem label="Content Type" value={movieType} />
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#available-platforms"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-6 py-3.5 text-xs font-black uppercase tracking-wider text-white shadow-lg shadow-red-950/40 transition hover:-translate-y-0.5 hover:bg-red-700"
              >
                Watch Now <span>↗</span>
              </a>
              {trailerEmbed && (
                <a
                  href="#official-trailer"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/5 px-6 py-3.5 text-xs font-black uppercase tracking-wider text-white transition hover:border-white/50 hover:bg-white/10"
                >
                  ▶ Watch Trailer
                </a>
              )}
              {isSeries && seriesSeasons.length > 0 && (
                <a
                  href="#series-seasons"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-6 py-3.5 text-xs font-black uppercase tracking-wider text-red-300 transition hover:bg-red-500/20"
                >
                  View Episodes ↓
                </a>
              )}
            </div>
          </div>
        </div>
      </section>
      {/* BREADCRUMB */}
      <div className="mx-auto max-w-7xl px-4 pt-7 sm:px-6">
        <p className="text-xs text-gray-500">
          <Link href="/" className="transition hover:text-red-500">
            Home
          </Link>
          <span className="mx-2">/</span>
          <span className="text-gray-300">{movie.title}</span>
        </p>
      </div>

      {/* STORY - PREMIUM EDITORIAL REDESIGN */}
      <section
        id="story"
        className="mx-auto mt-16 max-w-7xl px-4 sm:px-6"
      >
        <div className="mb-7 flex items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="mb-2 text-[10px] font-black uppercase tracking-[0.35em] text-red-500">
              Inside the story
            </p>
            <h2 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
              The <span className="text-red-500">Story</span>
            </h2>
          </div>
          <span className="hidden text-xs font-bold uppercase tracking-widest text-gray-600 sm:block">
            MOVIES DEKH ORIGINAL
          </span>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#101010]">
          <div className="absolute left-0 top-0 h-full w-1 bg-red-600" />
          <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[220px_1fr] lg:gap-12 lg:p-12">
            <div className="hidden lg:block">
              <p className="text-7xl font-black leading-none text-white/[0.06]">
                MD
              </p>
              <div className="mt-5 h-1 w-12 rounded-full bg-red-600" />
              <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.25em] text-gray-500">
                {isSeries ? "Series Story" : "Movie Story"}
              </p>
            </div>

            <div className="min-w-0">
              <h3 className="mb-5 text-xl font-extrabold text-white sm:text-2xl">
                {movie.title}
              </h3>
              <p className="whitespace-pre-line text-sm leading-8 text-gray-300 sm:text-base sm:leading-9">
                {movie.story || "The story and details will be added soon."}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SERIES SEASONS AND EPISODES - CINEMATIC REDESIGN */}
      {isSeries && seriesSeasons.length > 0 && (
        <section
          id="series-seasons"
          className="mx-auto mt-20 max-w-7xl px-4 sm:px-6"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <p className="mb-2 text-[10px] font-black uppercase tracking-[0.35em] text-red-500">
                Your episode guide
              </p>
              <h2 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                Seasons <span className="text-red-500">&</span> Episodes
              </h2>
              <p className="mt-2 text-xs text-gray-500">
                Explore every season and discover every episode.
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
              <p className="text-xl font-black text-white">
                {seriesSeasons.length}
              </p>
              <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500">
                Seasons
              </p>
            </div>
          </div>

          <div className="space-y-5">
            {seriesSeasons.map((season: any, index: number) => (
              <details
                key={season.season_number}
                open={index === 0}
                className="group overflow-hidden rounded-2xl border border-white/10 bg-[#101010] transition-colors duration-300 hover:border-red-600/40"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-7">
                  <div className="flex min-w-0 items-center gap-4 sm:gap-6">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-red-600/30 bg-red-600/10 text-xl font-black text-red-500 sm:h-16 sm:w-16">
                      {String(season.season_number).padStart(2, "0")}
                    </div>

                    <div className="min-w-0">
                      <p className="text-lg font-black text-white sm:text-xl">
                        {season.name}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {season.episodes.length} Episodes
                        {season.air_date
                          ? ` • ${season.air_date.slice(0, 4)}`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 text-lg text-red-500 transition duration-300 group-open:rotate-180 group-open:border-red-500">
                    ↓
                  </span>
                </summary>

                <div className="border-t border-white/10 bg-black/20 p-4 sm:p-6">
                  <div className="grid gap-4 md:grid-cols-2">
                    {season.episodes.map((episode: any) => (
                      <article
                        key={episode.id}
                        className="group/episode overflow-hidden rounded-xl border border-white/10 bg-[#151515] transition duration-300 hover:-translate-y-1 hover:border-red-600/50"
                      >
                        <div className="relative overflow-hidden bg-[#202020]">
                          {episode.still_path ? (
                            <img
                              src={episode.still_path}
                              alt={episode.name}
                              loading="lazy"
                              className="aspect-video w-full object-cover transition duration-500 group-hover/episode:scale-105"
                            />
                          ) : (
                            <div className="flex aspect-video w-full items-center justify-center text-xs font-bold tracking-widest text-gray-600">
                              EPISODE {episode.episode_number}
                            </div>
                          )}

                          <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-black/90 to-transparent" />

                          <span className="absolute bottom-3 left-4 rounded-md bg-red-600 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-white">
                            Episode {episode.episode_number}
                          </span>
                        </div>

                        <div className="p-4 sm:p-5">
                          <h4 className="text-base font-extrabold text-white transition group-hover/episode:text-red-400">
                            {episode.name}
                          </h4>

                          <p className="mt-2 text-xs leading-6 text-gray-400">
                            {episode.overview || "Episode description not available."}
                          </p>

                          <div className="mt-4 flex flex-wrap gap-3 border-t border-white/10 pt-3 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                            {episode.air_date && (
                              <span>{episode.air_date}</span>
                            )}
                            {episode.runtime && (
                              <span>{episode.runtime} min</span>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              </details>
            ))}
          </div>
        </section>
      )}

      {/* DAILY BOX OFFICE TRACKER */}
      <section className="mx-auto mt-14 max-w-7xl px-4 sm:px-6">
        <SectionTitle
          eyebrow="Daily Collection Updates"
          title="Daily Box Office Tracker"
        />

        {latestDailyBoxOffice ? (
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#151515] to-[#090909] p-5 sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
                  Latest Report
                </p>

                <p className="mt-2 text-lg font-black text-white">
                  {latestDailyBoxOffice.collection_date || "Date unavailable"}
                  {latestDailyBoxOffice.day_number
                    ? ` • Day ${latestDailyBoxOffice.day_number}`
                    : ""}
                </p>
              </div>

              <span className="rounded-full border border-green-500/30 bg-green-500/10 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-green-400">
                Updated Data
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                {
                  label: "Today's India Net",
                  value: latestDailyBoxOffice.india_net_daily,
                },
                {
                  label: "India Net Total",
                  value: latestDailyBoxOffice.india_net_total,
                },
                {
                  label: "India Gross Total",
                  value: latestDailyBoxOffice.india_gross_total,
                },
                {
                  label: "Worldwide Gross",
                  value: latestDailyBoxOffice.worldwide_gross_total,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-white/10 bg-black/40 p-4"
                >
                  <p className="text-xs leading-5 text-gray-400">
                    {item.label}
                  </p>

                  <p className="mt-3 break-words text-lg font-black text-green-400 sm:text-xl">
                    {formatCollection(item.value)}
                  </p>
                </div>
              ))}
            </div>

            {dailyBoxOfficeRows && dailyBoxOfficeRows.length > 1 && (
              <div className="mt-8">
                <h3 className="mb-4 text-sm font-black uppercase tracking-wider text-white">
                  Previous Collection Updates
                </h3>

                <div className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full min-w-[600px] text-left text-xs">
                    <thead className="bg-white/5 text-gray-400">
                      <tr>
                        <th className="p-4">Date</th>
                        <th className="p-4">Day</th>
                        <th className="p-4">India Net Daily</th>
                        <th className="p-4">India Net Total</th>
                        <th className="p-4">Worldwide</th>
                      </tr>
                    </thead>

                    <tbody>
                      {dailyBoxOfficeRows.slice(0, 10).map((row) => (
                        <tr
                          key={row.id}
                          className="border-t border-white/10 text-gray-300"
                        >
                          <td className="p-4">
                            {row.collection_date || "N/A"}
                          </td>

                          <td className="p-4">
                            {row.day_number ? `Day ${row.day_number}` : "—"}
                          </td>

                          <td className="p-4 font-bold text-green-400">
                            {formatCollection(row.india_net_daily)}
                          </td>

                          <td className="p-4">
                            {formatCollection(row.india_net_total)}
                          </td>

                          <td className="p-4">
                            {formatCollection(row.worldwide_gross_total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <p className="text-[11px] text-gray-500">
                Source: {latestDailyBoxOffice.source_name || "Box Office Tracker"}
              </p>

              {latestDailyBoxOffice.source_url && (
                <a
                  href={latestDailyBoxOffice.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-red-400 transition hover:text-red-300"
                >
                  View Source ↗
                </a>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#111] p-8 text-center">
            <p className="text-sm text-gray-400">
              Daily Box Office Updates Not Available Yet.
            </p>
          </div>
        )}
      </section>

      {/* MANUAL BOX OFFICE FINANCIAL REPORT */}
      {(
        movie.box_office_india_net != null ||
        movie.box_office_india_gross != null ||
        movie.box_office_worldwide != null ||
        movie.box_office_budget != null ||
        movie.box_office_status
      ) && (
        <section className="mx-auto mt-14 max-w-7xl px-4 sm:px-6">
          <SectionTitle
            eyebrow="Movie financial performance"
            title="Box Office Collection & Report"
          />
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-white/10 bg-[#121212] p-6 sm:grid-cols-3 lg:grid-cols-5">
            <InfoItem
              label="India Net"
              value={formatCollection(movie.box_office_india_net)}
            />
            <InfoItem
              label="India Gross"
              value={formatCollection(movie.box_office_india_gross)}
            />
            <InfoItem
              label="Worldwide Collection"
              value={formatCollection(movie.box_office_worldwide)}
            />
            <InfoItem
              label="Budget"
              value={formatCollection(movie.box_office_budget)}
            />
            <InfoItem
              label="Box Office Verdict"
              value={movie.box_office_status || "Not added"}
            />
          </div>
        </section>
      )}
      {/* BOX OFFICE ARTICLE */}
      {boxOfficeArticle && (
        <BoxOfficeArticle
          article={boxOfficeArticle}
          movieTitle={movie.title}
        />
      )}

      {/* PRODUCTION DETAILS */}
      {(movie.production_companies || movie.runtime || movie.certification) && (
        <section className="mx-auto mt-14 max-w-7xl px-4 sm:px-6">
          <SectionTitle
            eyebrow="More information"
            title="Production Details"
          />

          <div className="grid grid-cols-2 gap-5 rounded-2xl border border-white/10 bg-[#121212] p-6 sm:grid-cols-3">
            <InfoItem
              label="Runtime"
              value={movie.runtime || "Not added"}
            />

            <InfoItem
              label="Certification"
              value={movie.certification || "Not added"}
            />

            <InfoItem
              label="Production Companies"
              value={movie.production_companies || "Not added"}
            />
          </div>
        </section>
      )}

      {/* CINEMATIC SCREENSHOTS GALLERY */}
      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
        <div className="mb-7 flex items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="mb-2 text-[10px] font-black uppercase tracking-[0.35em] text-red-500">
              Visual experience
            </p>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              Inside <span className="text-red-500">the Frame</span>
            </h2>
          </div>
          <span className="text-xs font-bold text-gray-500">
            {screenshots.length} Images
          </span>
        </div>

        {screenshots.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {screenshots.map((url, index) => (
              <div
                key={`${url}-${index}`}
                className="group relative overflow-hidden rounded-2xl border border-white/10 bg-[#111]"
              >
                <img
                  loading="lazy"
                  decoding="async"
                  src={url}
                  alt={`${movie.title} screenshot ${index + 1}`}
                  className="aspect-video w-full object-cover transition duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-70" />
                <span className="absolute bottom-4 left-4 rounded-md border border-white/20 bg-black/60 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-white">
                  Frame {String(index + 1).padStart(2, "0")}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#101010] p-12 text-center">
            <p className="text-4xl">🎬</p>
            <p className="mt-4 text-sm font-bold text-gray-400">
              Visuals coming soon
            </p>
            <p className="mt-2 text-xs text-gray-600">
              Screenshots will appear here when available.
            </p>
          </div>
        )}
      </section>

      {/* THEATRE STYLE TRAILER */}
      <section
        id="official-trailer"
        className="mx-auto mt-20 max-w-7xl px-4 sm:px-6"
      >
        <div className="mb-7">
          <p className="mb-2 text-[10px] font-black uppercase tracking-[0.35em] text-red-500">
            Official preview
          </p>
          <h2 className="text-2xl font-black text-white sm:text-3xl">
            Watch the <span className="text-red-500">Trailer</span>
          </h2>
          <p className="mt-2 text-xs text-gray-500">
            {movie.title} · Official Video
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#090909] shadow-2xl shadow-black/50">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-red-600" />
              <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                MOVIES DEKH THEATRE
              </span>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-600">
              {isSeries ? "Series Trailer" : "Movie Trailer"}
            </span>
          </div>

          {trailerEmbed ? (
            <div className="aspect-video bg-black">
              <iframe
                src={trailerEmbed}
                title={`${movie.title} Trailer`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          ) : (
            <div className="flex aspect-video flex-col items-center justify-center bg-gradient-to-br from-[#171717] to-black px-5 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full border border-red-500/40 bg-red-600/10 text-2xl text-red-500">
                ▶
              </span>
              <p className="mt-5 text-sm font-black text-white">
                Trailer Coming Soon
              </p>
              <p className="mt-2 text-xs text-gray-500">
                The official preview will appear here when available.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* PREMIUM OTT AVAILABILITY */}
      <section
        id="available-platforms"
        className="mx-auto mt-20 max-w-7xl px-4 sm:px-6"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="mb-2 text-[10px] font-black uppercase tracking-[0.35em] text-red-500">
              Streaming availability
            </p>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              Where to <span className="text-red-500">Watch</span>
            </h2>
            <p className="mt-2 text-xs text-gray-500">
              Find {movie.title} on its available streaming platforms.
            </p>
          </div>
          <span className="rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-gray-400">
            India Availability
          </span>
        </div>

        <div className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#151515] to-[#080808] p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
            <div>
              <h3 className="text-xl font-black text-white">
                {movie.title}
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                {isSeries ? "Stream this series" : "Stream this movie"}
              </p>
            </div>
            <span className="rounded-full border border-green-500/20 bg-green-500/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-green-400">
              Official Platforms
            </span>
          </div>

          {watchLinks.length > 0 ? (
            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {watchLinks.map((item) => (
                <a
                  key={item.name}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative flex min-h-[110px] items-center gap-4 overflow-hidden rounded-2xl border border-white/10 bg-[#111] p-5 transition duration-300 hover:-translate-y-1 hover:border-red-500/50 hover:bg-[#191919]"
                >
                  <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-xl text-sm font-black tracking-tight shadow-xl ${getPlatformStyle(item.name)}`}>
                    {item.name === "Netflix"
                      ? "N"
                      : item.name === "Prime Video"
                        ? "prime"
                        : item.name === "JioHotstar"
                          ? "Jio"
                          : item.name === "ZEE5"
                            ? "ZEE5"
                            : item.name === "SonyLIV"
                              ? "SONY"
                              : item.name}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-base font-black text-white">
                      {item.name}
                    </p>
                    <p className="mt-2 text-[9px] font-black uppercase tracking-widest text-gray-500 transition group-hover:text-red-400">
                      {item.label}
                    </p>
                  </div>

                  <span className="text-lg text-gray-600 transition group-hover:translate-x-1 group-hover:text-red-500">
                    ↗
                  </span>

                  <div className="absolute bottom-0 left-0 h-[2px] w-0 bg-red-600 transition-all duration-500 group-hover:w-full" />
                </a>
              ))}
            </div>
          ) : (
            <div className="mt-7 rounded-2xl border border-dashed border-white/15 bg-black/30 px-5 py-10 text-center">
              <p className="text-sm font-black text-gray-300">
                Streaming links unavailable
              </p>
              <p className="mt-2 text-xs text-gray-500">
                Platform information will be updated when available.
              </p>
            </div>
          )}

          <p className="mt-7 border-t border-white/10 pt-5 text-[10px] leading-6 text-gray-600">
            Platform availability may change. External links open on their respective official platforms. MOVIES DEKH is a discovery service and does not host streaming content.
          </p>
        </div>
      </section>
      {/* YOU MAY ALSO LIKE - PREMIUM REDESIGN */}
      <section className="mx-auto mb-24 mt-24 max-w-7xl px-4 sm:px-6">
        <div className="mb-8 flex items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="mb-2 text-[10px] font-black uppercase tracking-[0.35em] text-red-500">
              Your next obsession
            </p>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              You May Also <span className="text-red-500">Like</span>
            </h2>
            <p className="mt-2 text-xs text-gray-500">
              More titles worth adding to your watchlist.
            </p>
          </div>
          <span className="hidden rounded-lg border border-white/10 bg-white/[0.04] px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-gray-500 sm:block">
            Keep Exploring
          </span>
        </div>

        {(allMovies || []).length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {(allMovies || []).map((item) => (
              <Link
                key={item.id}
                href={`/movie/${item.slug}`}
                className="group relative overflow-hidden rounded-2xl border border-white/10 bg-[#101010] transition duration-500 hover:-translate-y-2 hover:border-red-600/60 hover:shadow-[0_15px_45px_rgba(229,9,20,.16)]"
              >
                <div className="relative overflow-hidden bg-[#1b1b1b]">
                  {item.poster ? (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={item.poster}
                      alt={item.title}
                      className="aspect-[2/3] w-full object-cover transition duration-700 group-hover:scale-110"
                    />
                  ) : (
                    <div className="flex aspect-[2/3] items-center justify-center text-xs font-bold text-gray-500">
                      No Poster
                    </div>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/10 to-transparent opacity-70 transition duration-500 group-hover:opacity-100" />

                  <div className="absolute left-3 top-3 rounded-md border border-white/15 bg-black/70 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white backdrop-blur-sm">
                    MOVIES DEKH
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 translate-y-2 opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                    <span className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white">
                      Explore Title <span>↗</span>
                    </span>
                  </div>
                </div>

                <div className="p-3.5">
                  <h3 className="truncate text-sm font-black text-white transition group-hover:text-red-500">
                    {item.title}
                  </h3>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-[10px] font-bold text-gray-500">
                    <span>{item.year || "Year N/A"}</span>
                    <span className="flex items-center gap-1 text-yellow-400">
                      <span>★</span>
                      {item.rating || "N/A"}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#101010] p-10 text-center">
            <p className="text-sm font-bold text-gray-400">
              More titles coming soon
            </p>
            <p className="mt-2 text-xs text-gray-600">
              Keep exploring MOVIES DEKH.
            </p>
          </div>
        )}
      </section>
      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-[#050505] px-4 py-9 text-center">
        <Link href="/">
          <span
            className="movie-logo text-xl text-red-600"
            style={{ fontFamily: "Nosifer, cursive" }}
          >
            MOVIES <span className="text-white">DEKH</span>
          </span>
        </Link>

        <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.25em] text-gray-500">
          Discover • Explore • Find Where to Watch
        </p>

        <p className="mt-5 text-xs text-gray-600">
          © 2026 MOVIES DEKH. All Rights Reserved.
        </p>
      </footer>
    </main>
  );
}
