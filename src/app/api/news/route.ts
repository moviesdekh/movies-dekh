import { connection, NextRequest, NextResponse } from "next/server";
import { createNewsServiceClient } from "@/lib/news-server";


const ALLOWED_CATEGORIES = [
  "Hollywood",
  "South Cinema",
  "OTT News",
  "Box Office",
  "Upcoming",
] as const;

export async function GET(request: NextRequest) {
  await connection();
  try {
    const supabase = createNewsServiceClient();
    const requestedCategory = request.nextUrl.searchParams.get("category");

    let query = supabase
      .from("news_articles")
      .select(
        "id,category,headline,summary,source_name,source_url,source_author,source_published_at,published_at,created_at"
      )
      .eq("status", "PUBLISHED")
      .order("published_at", { ascending: false })
      .limit(100);

    if (requestedCategory) {
      if (
        !ALLOWED_CATEGORIES.includes(
          requestedCategory as (typeof ALLOWED_CATEGORIES)[number]
        )
      ) {
        return NextResponse.json(
          { success: false, error: "Invalid news category." },
          { status: 400 }
        );
      }

      query = query.eq("category", requestedCategory);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Public news query failed:", error.message);

      return NextResponse.json(
        { success: false, error: "News could not be loaded." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        articles: data ?? [],
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error(
      "Public news API error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { success: false, error: "News service is temporarily unavailable." },
      { status: 500 }
    );
  }
}

