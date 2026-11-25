
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  try {
    // ADMIN LOGIN CHECK
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.replace("Bearer ", "");

    if (!token) {
      return NextResponse.json(
        { error: "Login required" },
        { status: 401 }
      );
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false } }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (
      authError ||
      !user ||
      user.id !== "08a320da-e4f1-4a9a-aef3-ffab8a9b20df"
    ) {
      return NextResponse.json(
        { error: "Not authorized" },
        { status: 403 }
      );
    }

    // TMDB TOKEN
    const apiToken = process.env.TMDB_READ_ACCESS_TOKEN;

    if (!apiToken) {
      return NextResponse.json(
        { error: "TMDB token missing in .env.local" },
        { status: 500 }
      );
    }

    const body = await request.json();
    const title = String(body.title || "").trim();

    if (!title) {
      return NextResponse.json(
        { error: "Movie title required" },
        { status: 400 }
      );
    }

    const headers = {
      Authorization: `Bearer ${apiToken}`,
      accept: "application/json",
    };

    // SEARCH MOVIE
    const searchResponse = await fetch(
      `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(
        title
      )}&include_adult=false&language=en-US&page=1`,
      { headers, cache: "no-store" }
    );

    if (!searchResponse.ok) {
      throw new Error("TMDB movie search failed");
    }

    const searchData = await searchResponse.json();
    const results = searchData.results || [];

    if (results.length === 0) {
      return NextResponse.json(
        { error: `Movie not found: ${title}` },
        { status: 404 }
      );
    }

    // Prefer exact title match when available
    const normalize = (value: string) =>
      value.toLowerCase().replace(/[^a-z0-9]/g, "");

    const exactMatch = results.find(
      (item: { title?: string; original_title?: string }) =>
        normalize(item.title || "") === normalize(title) ||
        normalize(item.original_title || "") === normalize(title)
    );

    const movie = exactMatch || results[0];

    // MOVIE DETAILS
    const detailsResponse = await fetch(
      `https://api.themoviedb.org/3/movie/${movie.id}?append_to_response=credits`,
      { headers, cache: "no-store" }
    );

    if (!detailsResponse.ok) {
      throw new Error("TMDB details could not be fetched");
    }

    const details = await detailsResponse.json();

    // INDIA OTT PROVIDERS
    const providersResponse = await fetch(
      `https://api.themoviedb.org/3/movie/${movie.id}/watch/providers`,
      { headers, cache: "no-store" }
    );

    const providerData = providersResponse.ok
      ? await providersResponse.json()
      : { results: {} };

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

    if (
      providerNames.some((name: string) =>
        name.includes("netflix")
      )
    ) {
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
          name.includes("jiohotstar") ||
          name.includes("hotstar")
      )
    ) {
      platforms.push("JioHotstar");
    }

    if (
      providerNames.some((name: string) =>
        name.includes("zee5")
      )
    ) {
      platforms.push("ZEE5");
    }

    if (
      providerNames.some((name: string) =>
        name.includes("sonyliv")
      )
    ) {
      platforms.push("SonyLIV");
    }

    // DIRECTOR
    const director =
      details.credits?.crew?.find(
        (person: { job: string }) =>
          person.job === "Director"
      )?.name || "";

    // RELEASE YEAR
    const releaseDate = details.release_date || "";
    const year = releaseDate ? releaseDate.slice(0, 4) : "";

    // AUTOMATIC CATEGORY
    const today = new Date().toISOString().slice(0, 10);

    const category =
      releaseDate && releaseDate > today
        ? "UPCOMING MOVIES"
        : "MOVIES UPDATE";

    // MOVIE DATA
    const movieData = {
      title: details.title || title,

      slug: (details.title || title)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),

      year,
      category,

      poster: details.poster_path
        ? `https://image.tmdb.org/t/p/w500${details.poster_path}`
        : "",

      rating: details.vote_average
        ? details.vote_average.toFixed(1)
        : "",

      genre:
        details.genres
          ?.map((genre: { name: string }) => genre.name)
          .join(", ") || "",

      director,
      language: details.original_language || "",
      quality: "",
      story: details.overview || "",
      screenshots: [],
      trailer_url: "",
      viewing_url: india?.link || "",
      platforms,
    };

    return NextResponse.json({
      movie: movieData,
    });

  } catch (error) {
    console.error("TMDB API error:", error);

    return NextResponse.json(
      {
        error: "Movie information could not be fetched",
      },
      { status: 500 }
    );
  }
}
