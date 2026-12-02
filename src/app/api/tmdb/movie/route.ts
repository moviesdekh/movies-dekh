
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const TMDB_BASE = "https://api.themoviedb.org/3";
const ADMIN_ID = "08a320da-e4f1-4a9a-aef3-ffab8a9b20df";

// भारत की आज की तारीख
function getIndiaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

// EXISTING GET API
export async function GET(request: Request) {
  try {
    const apiKey = process.env.TMDB_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "TMDB API key missing. Check .env.local" },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("query")?.trim();

    if (!query) {
      return NextResponse.json(
        { error: "Movie title is required." },
        { status: 400 }
      );
    }

    const searchUrl = new URL(`${TMDB_BASE}/search/multi`);
    searchUrl.searchParams.set("api_key", apiKey);
    searchUrl.searchParams.set("query", query);
    searchUrl.searchParams.set("include_adult", "false");

    const searchResponse = await fetch(searchUrl.toString(), {
      cache: "no-store",
    });

    if (!searchResponse.ok) {
      return NextResponse.json(
        { error: "TMDB search failed. Check your API key." },
        { status: searchResponse.status }
      );
    }

    const searchData = await searchResponse.json();

    const result = (searchData.results || []).find(
      (item: { media_type?: string }) =>
        item.media_type === "movie" || item.media_type === "tv"
    );

    if (!result) {
      return NextResponse.json(
        { error: "Movie or series not found on TMDB." },
        { status: 404 }
      );
    }

    const mediaType = result.media_type;
    const id = result.id;

    const detailsUrl = new URL(`${TMDB_BASE}/${mediaType}/${id}`);
    detailsUrl.searchParams.set("api_key", apiKey);

    const creditsUrl = new URL(`${TMDB_BASE}/${mediaType}/${id}/credits`);
    creditsUrl.searchParams.set("api_key", apiKey);

    const providersUrl = new URL(
      `${TMDB_BASE}/${mediaType}/${id}/watch/providers`
    );
    providersUrl.searchParams.set("api_key", apiKey);

    const [detailsResponse, creditsResponse, providersResponse] =
      await Promise.all([
        fetch(detailsUrl.toString(), { cache: "no-store" }),
        fetch(creditsUrl.toString(), { cache: "no-store" }),
        fetch(providersUrl.toString(), { cache: "no-store" }),
      ]);

    if (!detailsResponse.ok) {
      return NextResponse.json(
        { error: "Could not load movie details." },
        { status: 502 }
      );
    }

    const details = await detailsResponse.json();

    const credits = creditsResponse.ok
      ? await creditsResponse.json()
      : {};

    const providersData = providersResponse.ok
      ? await providersResponse.json()
      : {};

    const director =
      mediaType === "movie"
        ? (credits.crew || []).find(
            (person: { job?: string }) => person.job === "Director"
          )?.name || ""
        : details.created_by
            ?.map((person: { name: string }) => person.name)
            .join(", ") || "";

    const releaseDate =
      details.release_date ||
      details.first_air_date ||
      result.release_date ||
      result.first_air_date ||
      "";

    const indiaProviders = providersData.results?.IN;

    const platforms = [
      ...(indiaProviders?.flatrate || []),
    ]
      .map((provider: { provider_name: string }) => provider.provider_name)
      .filter((name: string, index: number, list: string[]) =>
        list.indexOf(name) === index
      );

    return NextResponse.json({
      id,
      media_type: mediaType,
      title: details.title || details.name || "",
      year: releaseDate ? releaseDate.slice(0, 4) : "",
      release_date: releaseDate || null,
      poster: details.poster_path
        ? `https://image.tmdb.org/t/p/w500${details.poster_path}`
        : "",
      rating:
        details.vote_average !== undefined
          ? String(Number(details.vote_average).toFixed(1))
          : "",
      genre: (details.genres || [])
        .map((genre: { name: string }) => genre.name)
        .join(", "),
      director,
      language: details.original_language || "",
      story: details.overview || "",
      platforms,
    });
  } catch (error) {
    console.error("TMDB GET API error:", error);

    return NextResponse.json(
      { error: "Something went wrong while fetching TMDB details." },
      { status: 500 }
    );
  }
}

// BULK MOVIE IMPORT API — POST
export async function POST(request: NextRequest) {
  try {
    // ADMIN LOGIN CHECK
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.replace(/^Bearer\s+/i, "");

    if (!token) {
      return NextResponse.json(
        { error: "Login required" },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Supabase environment variables missing." },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user || user.id !== ADMIN_ID) {
      return NextResponse.json(
        { error: "Not authorized" },
        { status: 403 }
      );
    }

    // TMDB API KEY
    const apiKey = process.env.TMDB_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "TMDB_API_KEY missing in .env.local" },
        { status: 500 }
      );
    }

    const body = await request.json();
    const title = String(body.title || "").trim();
    const contentType = String(body.type || "MOVIE").toUpperCase();

    if (!title) {
      return NextResponse.json(
        { error: "Movie title required" },
        { status: 400 }
      );
    }

    const mediaType = contentType === "TV_SHOW" ? "tv" : "movie";

    // SEARCH TMDB
    const searchUrl = new URL(`${TMDB_BASE}/search/${mediaType}`);
    searchUrl.searchParams.set("api_key", apiKey);
    searchUrl.searchParams.set("query", title);
    searchUrl.searchParams.set("include_adult", "false");
    searchUrl.searchParams.set("language", "en-US");
    searchUrl.searchParams.set("page", "1");

    const searchResponse = await fetch(searchUrl.toString(), {
      cache: "no-store",
    });

    if (!searchResponse.ok) {
      throw new Error("TMDB search failed");
    }

    const searchData = await searchResponse.json();
    const results = searchData.results || [];

    if (results.length === 0) {
      return NextResponse.json(
        { error: `Movie or series not found: ${title}` },
        { status: 404 }
      );
    }

    // EXACT TITLE MATCH
    const normalize = (value: string) =>
      value.toLowerCase().replace(/[^a-z0-9]/g, "");

    const exactMatch = results.find(
      (item: {
        title?: string;
        original_title?: string;
        name?: string;
        original_name?: string;
      }) =>
        normalize(item.title || item.name || "") === normalize(title) ||
        normalize(item.original_title || item.original_name || "") ===
          normalize(title)
    );

    const selected = exactMatch || results[0];

    // MOVIE / SERIES DETAILS
    const detailsUrl = new URL(
      `${TMDB_BASE}/${mediaType}/${selected.id}`
    );

    detailsUrl.searchParams.set("api_key", apiKey);
    detailsUrl.searchParams.set("append_to_response", "credits,videos,images");

    const providersUrl = new URL(
      `${TMDB_BASE}/${mediaType}/${selected.id}/watch/providers`
    );

    providersUrl.searchParams.set("api_key", apiKey);

    const [detailsResponse, providersResponse] = await Promise.all([
      fetch(detailsUrl.toString(), { cache: "no-store" }),
      fetch(providersUrl.toString(), { cache: "no-store" }),
    ]);

    if (!detailsResponse.ok) {
      throw new Error("TMDB details could not be fetched");
    }

    const details = await detailsResponse.json();

    const providerData = providersResponse.ok
      ? await providersResponse.json()
      : { results: {} };

    // INDIA OTT PROVIDERS
    const india = providerData.results?.IN;

    const available = [
      ...(india?.flatrate || []),
      ...(india?.free || []),
    ];

    const providerNames = available.map(
      (provider: { provider_name: string }) =>
        provider.provider_name.toLowerCase()
    );

    const platforms: string[] = [];

    if (providerNames.some((name: string) => name.includes("netflix"))) {
      platforms.push("Netflix");
    }

    if (
      providerNames.some(
        (name: string) =>
          name.includes("prime video") ||
          name.includes("amazon video") ||
          name.includes("amazon prime")
      )
    ) {
      platforms.push("Prime Video");
    }

    if (
      providerNames.some(
        (name: string) =>
          name.includes("jiohotstar") || name.includes("hotstar")
      )
    ) {
      platforms.push("JioHotstar");
    }

    if (providerNames.some((name: string) => name.includes("zee5"))) {
      platforms.push("ZEE5");
    }

    if (providerNames.some((name: string) => name.includes("sonyliv"))) {
      platforms.push("SonyLIV");
    }

    // DIRECTOR / CREATOR
    const director =
      mediaType === "movie"
        ? details.credits?.crew?.find(
            (person: { job?: string }) => person.job === "Director"
          )?.name || ""
        : details.created_by
            ?.map((person: { name: string }) => person.name)
            .join(", ") || "";

    // RELEASE DATE
    // पहले details API, फिर search result से तारीख ली जाएगी।
    const releaseDate =
      details.release_date ||
      details.first_air_date ||
      selected.release_date ||
      selected.first_air_date ||
      "";

    const year = releaseDate ? releaseDate.slice(0, 4) : "";

    // INDIA DATE CHECK
    const today = getIndiaToday();

    const category =
      releaseDate && releaseDate > today
        ? "UPCOMING MOVIES"
        : "MOVIES UPDATE";

    // TRAILER
    const trailer =
      details.videos?.results?.find(
        (video: {
          site?: string;
          type?: string;
          official?: boolean;
          key?: string;
        }) =>
          video.site === "YouTube" &&
          video.type === "Trailer" &&
          video.official
      ) ||
      details.videos?.results?.find(
        (video: { site?: string; type?: string; key?: string }) =>
          video.site === "YouTube" && video.type === "Trailer"
      );

    // FINAL MOVIE DATA
    const movieTitle = details.title || details.name || title;

    const movieData = {
      title: movieTitle,

      slug: movieTitle
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),

      year,
      category,
      content_type: contentType,

      poster: details.poster_path
        ? `https://image.tmdb.org/t/p/w500${details.poster_path}`
        : "",

      rating: details.vote_average
        ? details.vote_average.toFixed(1)
        : "",

      genre: (details.genres || [])
        .map((genre: { name: string }) => genre.name)
        .join(", "),

      director,
      language: details.original_language || "",
      quality: "",
      story: details.overview || "",
      screenshots: (details.images?.backdrops || [])
        .filter((image: { file_path?: string }) => Boolean(image.file_path))
        .slice(0, 8)
        .map((image: { file_path: string }) =>
          `https://image.tmdb.org/t/p/w1280${image.file_path}`
        ),

      trailer_url: trailer?.key
        ? `https://www.youtube.com/watch?v=${trailer.key}`
        : "",

      viewing_url: "",
      platforms,

      // यह तारीख Supabase में सेव होगी।
      release_date: releaseDate || null,
    };

    return NextResponse.json({
      movie: movieData,
    });
  } catch (error) {
    console.error("TMDB POST API error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Movie information could not be fetched",
      },
      { status: 500 }
    );
  }
}
