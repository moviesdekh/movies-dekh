
import { NextResponse } from "next/server";

async function handleRequest(request: Request) {
  try {
    const apiKey = process.env.TMDB_API_KEY;

    if (!apiKey || apiKey === "your_api_key") {
      return NextResponse.json(
        { error: "TMDB API key missing. Check .env.local" },
        { status: 500 }
      );
    }

    let query = "";

    const url = new URL(request.url);
    query = url.searchParams.get("query")?.trim() || "";

    if (!query && request.method === "POST") {
      try {
        const body = await request.json();
        query = String(body?.query || body?.title || "").trim();
      } catch {
        query = "";
      }
    }

    if (!query) {
      return NextResponse.json(
        { error: "Movie title is required." },
        { status: 400 }
      );
    }

    const searchUrl = new URL(
      "https://api.themoviedb.org/3/search/multi"
    );

    searchUrl.searchParams.set("api_key", apiKey);
    searchUrl.searchParams.set("query", query);

    const searchResponse = await fetch(searchUrl);

    if (!searchResponse.ok) {
      return NextResponse.json(
        { error: "TMDB search failed. Check API key." },
        { status: searchResponse.status }
      );
    }

    const searchData = await searchResponse.json();

    const movie = (searchData.results || []).find(
      (item: { media_type?: string }) =>
        item.media_type === "movie" || item.media_type === "tv"
    );

    if (!movie) {
      return NextResponse.json(
        { error: "Movie not found." },
        { status: 404 }
      );
    }

    const type = movie.media_type;
    const id = movie.id;

    const urls = [
      `https://api.themoviedb.org/3/${type}/${id}?api_key=${apiKey}`,
      `https://api.themoviedb.org/3/${type}/${id}/credits?api_key=${apiKey}`,
      `https://api.themoviedb.org/3/${type}/${id}/watch/providers?api_key=${apiKey}`,
    ];

    const [detailsRes, creditsRes, providersRes] = await Promise.all(
      urls.map((itemUrl) => fetch(itemUrl))
    );

    if (!detailsRes.ok) {
      throw new Error("TMDB movie details fetch failed.");
    }

    const details = await detailsRes.json();
    const credits = creditsRes.ok ? await creditsRes.json() : {};
    const providers = providersRes.ok ? await providersRes.json() : {};

    const director =
      type === "movie"
        ? credits.crew?.find(
            (person: { job?: string }) => person.job === "Director"
          )?.name || ""
        : "";

    const releaseDate =
      details.release_date || details.first_air_date || "";

    const platforms = (providers.results?.IN?.flatrate || []).map(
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

    return NextResponse.json({
      id,
      media_type: type,
      title: details.title || details.name || "",
      year: releaseDate ? releaseDate.slice(0, 4) : "",
      poster: details.poster_path
        ? `https://image.tmdb.org/t/p/w500${details.poster_path}`
        : "",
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
      platforms,
    });
  } catch (error) {
    console.error("TMDB route error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "TMDB server error.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleRequest(request);
}

export async function POST(request: Request) {
  return handleRequest(request);
}
