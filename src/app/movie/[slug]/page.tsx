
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

function getOfficialSearchUrl(platform: string, title: string) {
  const query = encodeURIComponent(title);

  const urls: Record<string, string> = {
    Netflix: `https://www.netflix.com/search?q=${query}`,
    "Prime Video": `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${query}`,
    JioHotstar: `https://www.hotstar.com/in/explore?search_query=${query}`,
    ZEE5: `https://www.zee5.com/search?q=${query}`,
    SonyLIV: `https://www.sonyliv.com/search/${query}`,
  };

  return urls[platform] || "";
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

export default async function MovieDetails({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const { data: movie, error } = await supabase
    .from("movies")
    .select("id, title, slug, year, category, content_type, genre, language, story, poster, backdrop, tagline, rating, release_date, runtime, certification, director, production_companies, screenshots, trailer_url, platforms, platform_links, viewing_url, box_office_india_net, box_office_india_gross, box_office_worldwide, box_office_budget, box_office_status")
    .eq("slug", slug)
    .maybeSingle();

  if (error) {
    throw new Error("Movie load nahi hui: " + error.message);
  }

  if (!movie) notFound();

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

  // OTT LINKS
  const savedLinks: PlatformLink[] = Array.isArray(movie.platform_links)
    ? movie.platform_links
    : [];

  const availablePlatforms: string[] = Array.isArray(movie.platforms)
    ? movie.platforms
    : [];

  const directWatchLinks = savedLinks
    .filter(
      (item) =>
        item &&
        typeof item.name === "string" &&
        item.name.trim() &&
        typeof item.url === "string" &&
        isValidHttpUrl(item.url.trim())
    )
    .map((item) => ({
      name: item.name.trim(),
      label: item.label?.trim() || "WATCH NOW",
      url: item.url.trim(),
    }));

  const directPlatformNames = new Set(
    directWatchLinks.map((item) => item.name.toLowerCase())
  );

  const fallbackWatchLinks = availablePlatforms
    .filter(
      (platform) =>
        typeof platform === "string" &&
        platform.trim() &&
        !directPlatformNames.has(platform.trim().toLowerCase())
    )
    .map((platform) => ({
      name: platform.trim(),
      label: `FIND ON ${platform.trim().toUpperCase()}`,
      url: getOfficialSearchUrl(platform.trim(), movie.title),
    }))
    .filter((item) => item.url && isValidHttpUrl(item.url));

  const watchLinks = [...directWatchLinks, ...fallbackWatchLinks];

  const officialViewingUrl =
    typeof movie.viewing_url === "string" &&
    isValidHttpUrl(movie.viewing_url.trim())
      ? movie.viewing_url.trim()
      : "";

  if (
    officialViewingUrl &&
    !watchLinks.some((item) => item.url === officialViewingUrl)
  ) {
    watchLinks.unshift({
      name: availablePlatforms[0] || "Official Streaming",
      label: "WATCH NOW",
      url: officialViewingUrl,
    });
  }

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

      {/* CINEMATIC HERO */}
      <section
        className="relative border-b border-white/10 bg-cover bg-center"
        style={heroBackground}
      >
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-[280px_1fr] md:items-center md:gap-12 md:py-20">
          {/* POSTER */}
          <div className="mx-auto w-full max-w-[230px] md:max-w-[280px]">
            <div className="group relative overflow-hidden rounded-2xl border border-white/15 bg-[#151515] shadow-[0_20px_70px_rgba(0,0,0,.7)]">
              {posterIsValid ? (
                <img loading="eager" fetchPriority="high" decoding="async"
                  src={movie.poster}
                  alt={movie.title}
                  className="aspect-[2/3] w-full object-cover transition duration-700 group-hover:scale-105"
                />
              ) : (
                <div className="flex aspect-[2/3] items-center justify-center p-5 text-center text-sm text-gray-500">
                  Poster Not Available
                </div>
              )}

              <div className="absolute inset-0 border border-white/10" />
            </div>
          </div>

          {/* DETAILS */}
          <div className="flex flex-col justify-center">
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <span className="rounded bg-red-600 px-3 py-1 text-[10px] font-black uppercase tracking-widest">
                {movieType}
              </span>

              {movie.language && (
                <span className="rounded border border-white/20 bg-black/30 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-gray-300">
                  {movie.language}
                </span>
              )}

              {movie.certification && (
                <span className="rounded border border-yellow-500/40 bg-yellow-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-yellow-400">
                  {movie.certification}
                </span>
              )}
            </div>

            <h2 className="max-w-4xl text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              {movie.title}
            </h2>

            {movie.tagline && (
              <p className="mt-3 text-base italic text-gray-400">
                {movie.tagline}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <div className="flex items-center gap-2 rounded-lg border border-yellow-500/20 bg-yellow-500/10 px-4 py-3">
                <span className="text-xl text-yellow-400">★</span>
                <div>
                  <p className="text-lg font-black text-yellow-400">
                    {movie.rating || "N/A"}
                  </p>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400">
                    Rating
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-lg font-black">{movie.year || "N/A"}</p>
                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400">
                  Release Year
                </p>
              </div>

              <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-lg font-black">
                  {movie.runtime || "N/A"}
                </p>
                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400">
                  Runtime
                </p>
              </div>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 rounded-xl border border-white/10 bg-black/40 p-5 sm:grid-cols-3">
              <InfoItem
                label="Genre"
                value={movie.genre || movie.category || "Not added"}
              />

              <InfoItem
                label="Language"
                value={movie.language || "Not added"}
              />

              <InfoItem
                label="Director / Creator"
                value={movie.director || "Not added"}
              />

              <InfoItem
                label="Release Date"
                value={movie.release_date || "Not added"}
              />

              <InfoItem
                label="Certification"
                value={movie.certification || "Not added"}
              />

              <InfoItem
                label="Content Type"
                value={movieType}
              />
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#available-platforms"
                className="rounded-lg bg-red-600 px-6 py-3 text-sm font-black uppercase tracking-wide transition hover:bg-red-700"
              >
                Find Where to Watch ↗
              </a>

              <a
                href="#story"
                className="rounded-lg border border-white/20 px-6 py-3 text-sm font-bold transition hover:border-white hover:bg-white/10"
              >
                Explore Details ↓
              </a>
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

      {/* STORY */}
      <section
        id="story"
        className="mx-auto mt-12 max-w-7xl px-4 sm:px-6"
      >
        <SectionTitle eyebrow="About the title" title="Movie Story" />

        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#171717] to-[#0e0e0e] p-6 sm:p-8">
          <h3 className="mb-4 text-xl font-extrabold">{movie.title}</h3>

          <p className="whitespace-pre-line text-sm leading-8 text-gray-300 sm:text-base">
            {movie.story || "Movie story will be added soon."}
          </p>
        </div>
      </section>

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

      {/* SCREENSHOTS */}
      <section className="mx-auto mt-14 max-w-7xl px-4 sm:px-6">
        <SectionTitle
          eyebrow="Inside the title"
          title="Movie Screenshots"
        />

        {screenshots.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {screenshots.map((url, index) => (
              <div
                key={`${url}-${index}`}
                className="group overflow-hidden rounded-xl border border-white/10 bg-[#151515]"
              >
                <img loading="lazy" decoding="async"
                  src={url}
                  alt={`${movie.title} screenshot ${index + 1}`}
                  className="aspect-video w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#111] p-12 text-center">
            <p className="text-3xl">🎬</p>
            <p className="mt-3 text-sm text-gray-500">
              Screenshots will be added soon.
            </p>
          </div>
        )}
      </section>

      {/* TRAILER */}
      <section className="mx-auto mt-14 max-w-7xl px-4 sm:px-6">
        <SectionTitle
          eyebrow="Watch the preview"
          title="Official Trailer"
        />

        {trailerEmbed ? (
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#151515] shadow-2xl">
            <div className="aspect-video">
              <iframe
                src={trailerEmbed}
                title={`${movie.title} Trailer`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          </div>
        ) : (
          <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#111]">
            <span className="text-4xl">▶</span>
            <p className="mt-3 text-sm text-gray-500">
              Official trailer will be added soon.
            </p>
          </div>
        )}
      </section>

      {/* OTT PLATFORMS */}
      <section
        id="available-platforms"
        className="mx-auto mt-14 max-w-7xl px-4 sm:px-6"
      >
        <SectionTitle
          eyebrow="Streaming availability"
          title="Find Where to Watch"
        />

        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#191919] to-[#0d0d0d] p-6 sm:p-8">
          <h3 className="text-xl font-black">{movie.title}</h3>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-400">
            Explore the platforms listed below to find this title. MOVIES DEKH
            provides discovery information and links to external platforms.
          </p>

          {watchLinks.length > 0 ? (
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {watchLinks.map((item) => (
                <a
                  key={item.name}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`rounded-lg px-5 py-3 text-xs font-black tracking-wide transition ${getPlatformStyle(item.name)}`}
                >
                  {item.label} ↗
                </a>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-lg border border-white/10 bg-black/30 p-5 text-center">
              <p className="text-sm font-bold text-gray-300">
                OTT LINKS NOT AVAILABLE
              </p>

              <p className="mt-2 text-xs text-gray-500">
                Platform information will be updated when available.
              </p>
            </div>
          )}

          <p className="mt-6 border-t border-white/10 pt-4 text-[11px] leading-5 text-gray-500">
            Platform availability may change. External links open on their
            respective official platforms.
          </p>
        </div>
      </section>

      {/* YOU MAY ALSO LIKE */}
      <section className="mx-auto mb-20 mt-16 max-w-7xl px-4 sm:px-6">
        <SectionTitle
          eyebrow="Keep exploring"
          title="You May Also Like"
        />

        {(allMovies || []).length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {(allMovies || []).map((item) => (
              <Link
                key={item.id}
                href={`/movie/${item.slug}`}
                className="group overflow-hidden rounded-xl border border-white/10 bg-[#111] transition duration-300 hover:-translate-y-1 hover:border-red-600/60 hover:shadow-[0_10px_35px_rgba(229,9,20,.12)]"
              >
                <div className="relative overflow-hidden bg-[#202020]">
                  {item.poster ? (
                    <img loading="lazy" decoding="async"
                      src={item.poster}
                      alt={item.title}
                      className="aspect-[2/3] w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex aspect-[2/3] items-center justify-center text-xs text-gray-500">
                      No Poster
                    </div>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 transition group-hover:opacity-100" />
                </div>

                <div className="p-3">
                  <h3 className="truncate text-sm font-bold transition group-hover:text-red-500">
                    {item.title}
                  </h3>

                  <div className="mt-2 flex items-center justify-between gap-2 text-xs text-gray-500">
                    <span>{item.year || "Year N/A"}</span>
                    <span className="text-yellow-400">
                      ★ {item.rating || "N/A"}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-white/10 bg-[#111] p-8 text-center text-sm text-gray-500">
            More titles will be added soon.
          </p>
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
