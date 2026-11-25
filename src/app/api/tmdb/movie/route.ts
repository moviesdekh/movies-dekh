
import { NextResponse } from "next/server";

const TMDB_BASE = "https://api.themoviedb.org/3";

export async function GET(request: Request) {
  try {
    const apiKey = process.env.TMDB_API_KEY;

    if (!apiKey || apiKey === "your_api_key") {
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

    const detailsUrl = new URL(
      `${TMDB_BASE}/${mediaType}/${id}`
    );
    detailsUrl.searchParams.set("api_key", apiKey);

    const creditsUrl = new URL(
      `${TMDB_BASE}/${mediaType}/${id}/credits`
    );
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
        : (credits.crew || []).find(
            (person: { job?: string }) => person.job === "Executive Producer"
          )?.name || "";

    const releaseDate =
      details.release_date || details.first_air_date || "";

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
    console.error("TMDB API error:", error);

    return NextResponse.json(
      { error: "Something went wrong while fetching TMDB details." },
      { status: 500 }
    );
  }
}
