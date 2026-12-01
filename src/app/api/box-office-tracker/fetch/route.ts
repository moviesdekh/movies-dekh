
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const SOURCE_NAME = "Sacnilk";
const ADMIN_ID = "08a320da-e4f1-4a9a-aef3-ffab8a9b20df";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";

const MAX_429_RETRIES = 2;

type Movie = {
  id: string | number;
  title: string;
  year: number | string | null;
  release_date?: string | null;
};

type Tracking = {
  enabled: boolean;
  source_movie_url: string | null;
};

type BoxOfficeResult = {
  india_net: number;
  worldwide: number;
  collection_date: string;
};

class SacnilkRateLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SacnilkRateLimitError";
  }
}

class SacnilkNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SacnilkNotFoundError";
  }
}

class IncompleteFiguresError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IncompleteFiguresError";
  }
}

class MissingYearError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MissingYearError";
  }
}

function cleanText(value: string): string {
  return value
    .replace(/<!\[CDATA\[|\]\]>/gi, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) =>
      String.fromCharCode(Number(code))
    )
    .replace(/&#x([a-f0-9]+);/gi, (_, code) =>
      String.fromCharCode(parseInt(code, 16))
    )
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSlug(value: string): string {
  return cleanText(value)
    .toLowerCase()
    .replace(/https?:\/\/[^/]+/i, "")
    .replace(/[-_](19|20)\d{2}$/i, "")
    .replace(/[^a-z0-9]/g, "");
}

function makeMovieSlug(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function titleMatches(pageTitle: string, movieTitle: string): boolean {
  const page = normalizeSlug(pageTitle);
  const movie = normalizeSlug(movieTitle);

  return (
    page.length > 0 &&
    movie.length > 0 &&
    (page === movie || page.startsWith(movie) || movie.startsWith(page))
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getRetryAfterMs(response: Response): number | null {
  const value = response.headers.get("retry-after");

  if (!value) return null;

  const seconds = Number(value);

  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }

  const date = new Date(value).getTime();

  return Number.isFinite(date)
    ? Math.max(0, date - Date.now())
    : null;
}

async function fetchPage(url: string): Promise<string> {
  const parsedUrl = new URL(url);

  if (
    parsedUrl.protocol !== "https:" ||
    !["www.sacnilk.com", "sacnilk.com"].includes(parsedUrl.hostname)
  ) {
    throw new Error("Invalid Sacnilk source URL.");
  }

  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/xhtml+xml,*/*",
      "Accept-Language": "en-US,en;q=0.9",
    },
    cache: "no-store",
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
  });

  if (response.status === 429) {
    const retryAfterMs = getRetryAfterMs(response);

    throw new SacnilkRateLimitError(
      `Sacnilk HTTP 429. ${
        retryAfterMs !== null
          ? `Retry after ${Math.ceil(retryAfterMs / 1000)} seconds.`
          : "Sacnilk is temporarily limiting requests."
      }`
    );
  }

  if (response.status === 404) {
    throw new SacnilkNotFoundError(
      "Sacnilk page HTTP 404: page not found."
    );
  }

  if (!response.ok) {
    throw new Error(`Sacnilk returned HTTP ${response.status}`);
  }

  const html = await response.text();

  if (!html || html.length < 500) {
    throw new Error("Sacnilk returned an incomplete page.");
  }

  return html;
}

async function fetchPageWithRetry(url: string): Promise<string> {
  for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt++) {
    try {
      return await fetchPage(url);
    } catch (error) {
      if (!(error instanceof SacnilkRateLimitError)) {
        throw error;
      }

      if (attempt === MAX_429_RETRIES) {
        throw error;
      }

      const retryMatch = error.message.match(/Retry after (\d+) seconds/i);
      const retryAfterMs = retryMatch
        ? Number(retryMatch[1]) * 1000
        : 0;

      const backoffMs = attempt === 0 ? 10000 : 20000;
      const waitMs = Math.max(backoffMs, retryAfterMs);

      console.warn(
        `Sacnilk rate limit. Retry ${attempt + 1}/${MAX_429_RETRIES} after ${waitMs}ms`,
        url
      );

      await sleep(waitMs);
    }
  }

  throw new Error("Sacnilk request failed after retries.");
}

function extractPageTitle(html: string): string {
  const match =
    html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) ||
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);

  return match ? cleanText(match[1]) : "";
}

function extractUpdatedDate(text: string): string {
  const patterns = [
    /Updated:\s*([A-Za-z]+\s+\d{1,2},?\s+20\d{2})/i,
    /updated\s+([A-Za-z]+\s+\d{1,2},?\s+20\d{2})/i,
    /Figures\s+till\s+([A-Za-z]+\s+\d{1,2},?\s+20\d{2})/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);

    if (match) {
      const date = new Date(match[1]);

      if (!Number.isNaN(date.getTime())) {
        return [
          date.getFullYear(),
          String(date.getMonth() + 1).padStart(2, "0"),
          String(date.getDate()).padStart(2, "0"),
        ].join("-");
      }
    }
  }

  return new Date().toISOString().slice(0, 10);
}

function parseAmount(amount: string, unit: string): number | null {
  const value = Number(amount.replace(/,/g, ""));

  if (!Number.isFinite(value) || value <= 0) return null;

  const normalizedUnit = unit.toLowerCase();

  if (
    normalizedUnit === "l" ||
    normalizedUnit === "lac" ||
    normalizedUnit === "lakh"
  ) {
    return value / 100;
  }

  return value;
}

function findIndiaNet(text: string): number | null {
  const patterns = [
    /\bIndia\s+net\b[\s\S]{0,120}?([\d,]+(?:\.\d+)?)\s*(Cr|Crores?|Lakh|L)\b/i,
    /\bIndia\s+net\s+collection\b[\s\S]{0,120}?([\d,]+(?:\.\d+)?)\s*(Cr|Crores?|Lakh|L)\b/i,
    /\bNet\s+collection\s+in\s+India\b[\s\S]{0,120}?([\d,]+(?:\.\d+)?)\s*(Cr|Crores?|Lakh|L)\b/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const amount = parseAmount(match[1], match[2]);
      if (amount !== null) return amount;
    }
  }

  return null;
}

function findWorldwide(text: string): number | null {
  const patterns = [
    /\bWorldwide\s+gross(?:\s+collection)?\b[\s\S]{0,180}?([\d,]+(?:\.\d+)?)\s*(Cr|Crores?|Lakh|L)\b/i,
    /\bWorldwide\s+collection\b[\s\S]{0,180}?([\d,]+(?:\.\d+)?)\s*(Cr|Crores?|Lakh|L)\b/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const amount = parseAmount(match[1], match[2]);
      if (amount !== null) return amount;
    }
  }

  return null;
}

function parseSacnilkPage(html: string, movie: Movie, searchVerified = false): BoxOfficeResult {
  const pageTitle = extractPageTitle(html);

  if (!searchVerified && !titleMatches(pageTitle, movie.title)) {
    throw new Error(
      `Wrong Sacnilk page. Found: ${pageTitle || "No title"}`
    );
  }

  const text = cleanText(html);
  const indiaNet = findIndiaNet(text);
  const worldwide = findWorldwide(text);

  if (indiaNet === null || worldwide === null) {
    throw new IncompleteFiguresError(
      `Collection figures incomplete. India Net: ${indiaNet}, Worldwide: ${worldwide}. Sacnilk page par dono figures nahi mile.`
    );
  }

  return {
    india_net: indiaNet,
    worldwide,
    collection_date: extractUpdatedDate(text),
  };
}

function getSacnilkUrls(movie: Movie): string[] {
  const slug = makeMovieSlug(movie.title);
  const movieYear = movie.year ? String(movie.year).trim() : "";
  const releaseYear = movie.release_date
    ? String(movie.release_date).trim().slice(0, 4)
    : "";

  const year = /^\d{4}$/.test(movieYear)
    ? movieYear
    : releaseYear;

  if (!/^\d{4}$/.test(year)) return [];

  const years = [year, String(Number(year) - 1)];

  return years.flatMap((candidateYear) => [
    `https://www.sacnilk.com/movie/${slug}_${candidateYear}`,
    `https://www.sacnilk.com/news/${slug}_${candidateYear}_Box_Office_Collection_Day_Wise_Worldwide`,
  ]);
}


// Search Sacnilk for the actual movie URL instead of relying only on guessed slugs.
async function searchSacnilkMovieUrls(movie: Movie): Promise<string[]> {
  const searchUrl = `https://www.sacnilk.com/search?q=${encodeURIComponent(movie.title)}`;

  let html: string;

  try {
    html = await fetchPageWithRetry(searchUrl);
  } catch (error) {
    if (error instanceof SacnilkRateLimitError) throw error;

    console.warn("Sacnilk search failed:", movie.title, error);
    return [];
  }

  const urls: string[] = [];
  const anchorPattern = /<a\b[^>]*href=["']([^"']*\/movie\/[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match: RegExpExecArray | null;

  while ((match = anchorPattern.exec(html)) !== null) {
    const linkTitle = cleanText(match[2]);

    if (!titleMatches(linkTitle, movie.title)) continue;

    try {
      const parsedUrl = new URL(
        cleanText(match[1]),
        "https://www.sacnilk.com"
      );

      if (
        parsedUrl.protocol === "https:" &&
        ["www.sacnilk.com", "sacnilk.com"].includes(parsedUrl.hostname) &&
        parsedUrl.pathname.startsWith("/movie/")
      ) {
        urls.push(parsedUrl.toString());
      }
    } catch {
      continue;
    }
  }

  return [...new Set(urls)];
}
async function searchSacnilkMovieUrlsForBulk(
  movie: Movie
): Promise<string[]> {
  const searchUrl = `https://www.sacnilk.com/search?q=${encodeURIComponent(movie.title)}`;
  let html: string;

  try {
    html = await fetchPageWithRetry(searchUrl);
  } catch (error) {
    if (error instanceof SacnilkRateLimitError) throw error;
    console.warn("Bulk Sacnilk search failed:", movie.title, error);
    return [];
  }

  const urls: string[] = [];
  const anchorPattern =
    /<a\b[^>]*href=["']([^"']*\/movie\/[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match: RegExpExecArray | null;

  while ((match = anchorPattern.exec(html)) !== null) {
    const linkTitle = cleanText(match[2]);
    if (!titleMatches(linkTitle, movie.title)) continue;

    try {
      const parsedUrl = new URL(cleanText(match[1]), "https://www.sacnilk.com");
      if (
        parsedUrl.protocol === "https:" &&
        ["www.sacnilk.com", "sacnilk.com"].includes(parsedUrl.hostname) &&
        parsedUrl.pathname.startsWith("/movie/")
      ) {
        urls.push(parsedUrl.toString());
      }
    } catch {
      continue;
    }
  }

  return [...new Set(urls)];
}
async function findAndFetchMovie(
  movie: Movie,
  savedUrl: string | null,
  bulkMode = false
): Promise<{ result: BoxOfficeResult; sourceUrl: string }> {
  const discoveredUrls = bulkMode
    ? await searchSacnilkMovieUrlsForBulk(movie)
    : await searchSacnilkMovieUrls(movie);

  const urls = [
    ...(savedUrl ? [savedUrl] : []),
    ...discoveredUrls,
    ...getSacnilkUrls(movie),
  ];

  const searchUrlSet = new Set(discoveredUrls);

  const uniqueUrls = [...new Set(urls)];
  const errors: string[] = [];

  let allNotFound = true;
  let incompleteFigures = false;

  if (uniqueUrls.length === 0) {
    throw new MissingYearError(
      `${movie.title}: Movie year is missing. Sacnilk URL cannot be generated.`
    );
  }

  for (const url of uniqueUrls) {
    try {
      const html = await fetchPageWithRetry(url);
      allNotFound = false;

      const result = parseSacnilkPage(html, movie, searchUrlSet.has(url));

      return {
        result,
        sourceUrl: url,
      };
    } catch (error) {
      if (error instanceof SacnilkRateLimitError) {
        throw error;
      }

      if (error instanceof SacnilkNotFoundError) {
        errors.push(`${url}: ${error.message}`);
        continue;
      }

      allNotFound = false;

      if (error instanceof IncompleteFiguresError) {
        incompleteFigures = true;
      }

      errors.push(
        `${url}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  if (allNotFound) {
    throw new SacnilkNotFoundError(
      `${movie.title}: Sacnilk par page nahi mila. Available URLs par 404 aaya.`
    );
  }

  if (incompleteFigures) {
    throw new IncompleteFiguresError(
      `${movie.title}: Sacnilk page mil gaya, lekin collection figures incomplete hain. ${errors.join(" | ")}`
    );
  }

  throw new Error(
    `${movie.title}: Sacnilk data fetch nahi hua. ${errors.join(" | ")}`
  );
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;

  if (typeof error === "object" && error !== null) {
    const err = error as {
      message?: string;
      details?: string;
      hint?: string;
      code?: string;
    };

    return [
      err.message,
      err.details,
      err.hint,
      err.code ? `Code: ${err.code}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
  }

  return String(error);
}

export async function POST(request: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !serviceKey || !anonKey) {
      return NextResponse.json(
        {
          success: false,
          error: "Supabase environment variables missing.",
        },
        { status: 500 }
      );
    }

    const authorization = request.headers.get("authorization");

    if (!authorization) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized.",
        },
        { status: 401 }
      );
    }

    const token = authorization.replace(/^Bearer\s+/i, "");
    const authClient = createClient(supabaseUrl, anonKey);

    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser(token);

    if (authError || !user || user.id !== ADMIN_ID) {
      return NextResponse.json(
        {
          success: false,
          error: "Admin access required.",
        },
        { status: 403 }
      );
    }

    const supabase = createClient(supabaseUrl, serviceKey);
    const body = await request.json().catch(() => ({}));
    const movieId = body.movieId ?? body.movie_id;
    const bulkMode = body.bulkMode === true;

    if (!movieId) {
      return NextResponse.json(
        {
          success: false,
          error: "Movie ID is required.",
        },
        { status: 400 }
      );
    }

    const { data: movie, error: movieError } = await supabase
      .from("movies")
      .select("id,title,year,release_date")
      .eq("id", movieId)
      .maybeSingle();

    if (movieError) throw movieError;

    if (!movie) {
      return NextResponse.json(
        {
          success: false,
          error: "Movie not found.",
        },
        { status: 404 }
      );
    }

    const { data: tracking, error: trackingError } = await supabase
      .from("box_office_tracking")
      .select("enabled,source_movie_url")
      .eq("movie_id", movieId)
      .maybeSingle();

    if (trackingError) throw trackingError;

    if (!tracking || !tracking.enabled) {
      return NextResponse.json(
        {
          success: false,
          error: "Box office tracking is not enabled for this movie.",
        },
        { status: 400 }
      );
    }

    const { result, sourceUrl } = await findAndFetchMovie(
      movie as Movie,
      (tracking as Tracking).source_movie_url,
      bulkMode
    );

    const fetchedAt = new Date().toISOString();

    const { error: saveError } = await supabase
      .from("box_office_daily")
      .upsert(
        {
          movie_id: movieId,
          collection_date: result.collection_date,
          source_name: SOURCE_NAME,
          india_net_total: result.india_net,
          worldwide_gross_total: result.worldwide,
          source_url: sourceUrl,
          fetched_at: fetchedAt,
        },
        {
          onConflict: "movie_id,collection_date,source_name",
        }
      );

    if (saveError) throw saveError;

    const { error: updateError } = await supabase
      .from("box_office_tracking")
      .update({
        last_fetched_at: fetchedAt,
        last_error: null,
        source_movie_url: sourceUrl,
      })
      .eq("movie_id", movieId);

    if (updateError) throw updateError;

    return NextResponse.json({
      success: true,
      message: `${movie.title} ka Sacnilk box office data save ho gaya.`,
      data: result,
      source_url: sourceUrl,
    });
  } catch (error: unknown) {
    console.error("BOX OFFICE TRACKER ERROR:", error);

    const message = getErrorMessage(error);

    if (error instanceof SacnilkRateLimitError) {
      return NextResponse.json(
        {
          success: false,
          error: message,
          code: "RATE_LIMIT",
        },
        { status: 429 }
      );
    }

    if (error instanceof SacnilkNotFoundError) {
      return NextResponse.json(
        {
          success: false,
          error: message,
          code: "NOT_FOUND",
        },
        { status: 404 }
      );
    }

    if (error instanceof IncompleteFiguresError) {
      return NextResponse.json(
        {
          success: false,
          error: message,
          code: "INCOMPLETE_FIGURES",
        },
        { status: 422 }
      );
    }

    if (error instanceof MissingYearError) {
      return NextResponse.json(
        {
          success: false,
          error: message,
          code: "MISSING_YEAR",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: message || "Unknown box office error",
        code: "FETCH_ERROR",
      },
      { status: 500 }
    );
  }
}
