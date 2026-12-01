
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const ADMIN_ID = "08a320da-e4f1-4a9a-aef3-ffab8a9b20df";

function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function handleRequest(request: Request) {
  try {
    const authorization = request.headers.get("authorization") || "";
    const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
    const token = tokenMatch?.[1]?.trim();

    if (!token) return json({ error: "Unauthorized." }, 401);

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      return json({ error: "Authentication configuration missing." }, 500);
    }

    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });

    const { data: userData, error: authError } =
      await supabaseAuth.auth.getUser(token);

    if (authError || !userData.user) {
      return json({ error: "Invalid session. Please login again." }, 401);
    }

    if (userData.user.id !== ADMIN_ID) {
      return json({ error: "Forbidden. Admin access required." }, 403);
    }

    const apiKey = process.env.TMDB_API_KEY;

    if (!apiKey || apiKey === "your_api_key") {
      return json({ error: "TMDB API key missing. Check .env.local" }, 500);
    }

    let query = new URL(request.url).searchParams.get("query")?.trim() || "";

    if (!query && request.method === "POST") {
      try {
        const body = await request.json();
        query = String(body?.query || body?.title || "").trim();
      } catch {
        query = "";
      }
    }

    if (!query) return json({ error: "Movie title is required." }, 400);
    if (query.length > 150) {
      return json({ error: "Movie title is too long." }, 400);
    }

    const searchUrl = new URL("https://api.themoviedb.org/3/search/multi");
    searchUrl.searchParams.set("api_key", apiKey);
    searchUrl.searchParams.set("query", query);
    searchUrl.searchParams.set("include_adult", "false");

    const searchResponse = await fetch(searchUrl, { cache: "no-store" });

    if (!searchResponse.ok) {
      return json(
        { error: "TMDB search failed. Check API key." },
        searchResponse.status
      );
    }

    const searchData = await searchResponse.json();

    const movie = (searchData.results || []).find(
      (item: { media_type?: string }) =>
        item.media_type === "movie" || item.media_type === "tv"
    );

    if (!movie) return json({ error: "Movie not found." }, 404);

    const type = movie.media_type;
    const id = movie.id;

    const urls = [
      `https://api.themoviedb.org/3/${type}/${id}?api_key=${apiKey}`,
      `https://api.themoviedb.org/3/${type}/${id}/credits?api_key=${apiKey}`,
      `https://api.themoviedb.org/3/${type}/${id}/watch/providers?api_key=${apiKey}`,
      `https://api.themoviedb.org/3/${type}/${id}/release_dates?api_key=${apiKey}`,
    ];

    const [detailsRes, creditsRes, providersRes, releaseRes] =
      await Promise.all(
        urls.map((url) => fetch(url, { cache: "no-store" }))
      );

    if (!detailsRes.ok) {
      throw new Error("TMDB movie details fetch failed.");
    }

    const details = await detailsRes.json();
    const credits = creditsRes.ok ? await creditsRes.json() : {};
    const providers = providersRes.ok ? await providersRes.json() : {};
    const releaseData = releaseRes.ok ? await releaseRes.json() : {};

    const director =
      type === "movie"
        ? credits.crew?.find(
            (person: { job?: string }) => person.job === "Director"
          )?.name || ""
        : credits.crew?.find(
            (person: { job?: string }) => person.job === "Director"
          )?.name || "";

    const releaseDate = details.release_date || details.first_air_date || "";

    const indiaProviders = providers.results?.IN?.flatrate || [];

    const platforms = indiaProviders.map(
      (provider: { provider_name: string }) => provider.provider_name
    );

    const productionCountries =
      type === "movie"
        ? (details.production_countries || []).map(
            (country: { iso_3166_1: string; name: string }) => ({
              code: country.iso_3166_1,
              name: country.name,
            })
          )
        : (details.origin_country || []).map((code: string) => ({
            code,
            name: code,
          }));

    const selectedCountry =
      productionCountries.find(
        (country: { code: string }) => country.code === "IN"
      ) || productionCountries[0];

    const countryCode = selectedCountry?.code || "";
    const defaultLanguage = countryCode === "IN" ? "hi" : "en";

    const indiaRelease = (releaseData.results || []).find(
      (item: { iso_3166_1?: string }) => item.iso_3166_1 === "IN"
    );

    const certification =
      indiaRelease?.release_dates?.find(
        (item: { certification?: string }) => item.certification
      )?.certification || "";

    const productionCompanies = (details.production_companies || [])
      .map((company: { name?: string }) => company.name)
      .filter(Boolean)
      .join(", ");

    const castMembers = (credits.cast || []).slice(0, 10).map(
      (person: {
        name?: string;
        character?: string;
        profile_path?: string | null;
      }) => ({
        name: person.name || "",
        character: person.character || "",
        profile_path: person.profile_path
          ? `https://image.tmdb.org/t/p/w185${person.profile_path}`
          : "",
      })
    );

    return json({
      id,
      media_type: type,
      content_type: type === "movie" ? "MOVIE" : "WEB_SERIES",
      title: details.title || details.name || "",
      year: releaseDate ? releaseDate.slice(0, 4) : "",
      release_date: releaseDate,

      poster: details.poster_path
        ? `https://image.tmdb.org/t/p/w500${details.poster_path}`
        : "",

      backdrop: details.backdrop_path
        ? `https://image.tmdb.org/t/p/original${details.backdrop_path}`
        : "",

      tagline: details.tagline || "",
      rating:
        details.vote_average != null
          ? Number(details.vote_average).toFixed(1)
          : "",

      genre: (details.genres || [])
        .map((item: { name: string }) => item.name)
        .join(", "),

      director,
      language: defaultLanguage,
      country: countryCode,
      countries: productionCountries,
      story: details.overview || "",
      runtime: String(
        details.runtime || details.episode_run_time?.[0] || ""
      ),
      certification,
      production_companies: productionCompanies,
      cast_members: castMembers,
      platforms,
      platform_links: [],
    });
  } catch (error) {
    console.error("TMDB route error:", error);

    return json(
      {
        error:
          error instanceof Error ? error.message : "TMDB server error.",
      },
      500
    );
  }
}

export async function GET(request: Request) {
  return handleRequest(request);
}

export async function POST(request: Request) {
  return handleRequest(request);
}
