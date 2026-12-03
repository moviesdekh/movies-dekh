import { NextRequest, NextResponse } from "next/server";
import {
  getNewsAdminContext,
} from "@/lib/news-server";


const ALLOWED_CATEGORIES = [
  "Hollywood",
  "South Cinema",
  "OTT News",
  "Box Office",
  "Upcoming",
] as const;

const ALLOWED_STATUSES = ["DRAFT", "PUBLISHED", "REJECTED"] as const;

function getIndiaDayRange() {
  const now = new Date();
  const indiaDate = new Date(now.getTime() + 330 * 60 * 1000);

  const year = indiaDate.getUTCFullYear();
  const month = indiaDate.getUTCMonth();
  const day = indiaDate.getUTCDate();

  const start = new Date(
    Date.UTC(year, month, day) - 330 * 60 * 1000
  );

  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  return {
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

function isValidId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
  );
}

export async function GET(request: NextRequest) {
  const context = await getNewsAdminContext(request);

  if ("error" in context) {
    return NextResponse.json(
      { success: false, error: context.error },
      { status: context.status }
    );
  }

  const status = request.nextUrl.searchParams.get("status");
  let query = context.supabase
    .from("news_articles")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (status && ALLOWED_STATUSES.includes(status as (typeof ALLOWED_STATUSES)[number])) {
    query = query.eq("status", status);
  } else if (status) {
    return NextResponse.json(
      { success: false, error: "Invalid article status." },
      { status: 400 }
    );
  }

  const { data, error } = await query;

  if (error) {
    console.error("Admin news list failed:", error.message);

    return NextResponse.json(
      { success: false, error: "News articles could not be loaded." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    articles: data ?? [],
  });
}

export async function PATCH(request: NextRequest) {
  const context = await getNewsAdminContext(request);

  if ("error" in context) {
    return NextResponse.json(
      { success: false, error: context.error },
      { status: context.status }
    );
  }

  try {
    const body = await request.json();
    const { id, action } = body ?? {};

    if (!isValidId(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid article ID." },
        { status: 400 }
      );
    }

    if (!["edit", "approve", "reject"].includes(action)) {
      return NextResponse.json(
        { success: false, error: "Invalid review action." },
        { status: 400 }
      );
    }

    if (action === "edit") {
      const updates: Record<string, string> = {};

      if (typeof body.headline === "string") {
        const headline = body.headline.trim();

        if (!headline || headline.length > 250) {
          return NextResponse.json(
            { success: false, error: "Headline must be 1–250 characters." },
            { status: 400 }
          );
        }

        updates.headline = headline;
      }

      if (typeof body.summary === "string") {
        const summary = body.summary.trim();

        if (summary.length > 5000) {
          return NextResponse.json(
            { success: false, error: "Summary is too long." },
            { status: 400 }
          );
        }

        updates.summary = summary;
      }

      if (typeof body.category === "string") {
        if (!ALLOWED_CATEGORIES.includes(body.category)) {
          return NextResponse.json(
            { success: false, error: "Invalid news category." },
            { status: 400 }
          );
        }

        updates.category = body.category;
      }

      if (Object.keys(updates).length === 0) {
        return NextResponse.json(
          { success: false, error: "No valid changes were supplied." },
          { status: 400 }
        );
      }

      updates.updated_at = new Date().toISOString();

      const { data, error } = await context.supabase
        .from("news_articles")
        .update(updates)
        .eq("id", id)
        .select("*")
        .maybeSingle();

      if (error) {
        console.error("News edit failed:", error.message);

        return NextResponse.json(
          { success: false, error: "Article could not be updated." },
          { status: 500 }
        );
      }

      if (!data) {
        return NextResponse.json(
          { success: false, error: "Article not found." },
          { status: 404 }
        );
      }

      return NextResponse.json({ success: true, article: data });
    }

    const { data: existing, error: lookupError } = await context.supabase
      .from("news_articles")
      .select("id,status")
      .eq("id", id)
      .maybeSingle();

    if (lookupError || !existing) {
      return NextResponse.json(
        { success: false, error: "Article not found." },
        { status: 404 }
      );
    }

    if (existing.status !== "DRAFT") {
      return NextResponse.json(
        { success: false, error: "Only draft articles can be approved or rejected." },
        { status: 409 }
      );
    }

    if (action === "approve") {
      const { data, error } = await context.supabase.rpc(
        "approve_news_article",
        { p_article_id: id }
      );

      if (error) {
        console.error("Atomic news approval failed:", error.message);

        return NextResponse.json(
          { success: false, error: "Article approval could not be completed." },
          { status: 500 }
        );
      }

      const result = data as {
        success?: boolean;
        code?: string;
        error?: string;
        article?: unknown;
        message?: string;
      };

      if (!result || result.success !== true) {
        const status =
          result?.code === "DAILY_LIMIT" ? 429 :
          result?.code === "NOT_DRAFT" ? 409 : 500;

        return NextResponse.json(
          {
            success: false,
            error: result?.error || "Article approval failed.",
          },
          { status }
        );
      }

      return NextResponse.json({
        success: true,
        article: result.article,
        message: result.message || "Article published.",
      });
    }

    const now = new Date().toISOString();
    const updates =
      action === "approve"
        ? {
            status: "PUBLISHED",
            published_at: now,
            reviewed_at: now,
            updated_at: now,
          }
        : {
            status: "REJECTED",
            reviewed_at: now,
            updated_at: now,
          };

    const { data, error } = await context.supabase
      .from("news_articles")
      .update(updates)
      .eq("id", id)
      .eq("status", "DRAFT")
      .select("*")
      .maybeSingle();

    if (error) {
      console.error("News review update failed:", error.message);

      return NextResponse.json(
        { success: false, error: "Article review could not be saved." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { success: false, error: "Article was already reviewed or no longer exists." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      article: data,
      message: action === "approve" ? "Article published." : "Article rejected.",
    });
  } catch (error) {
    console.error(
      "Admin news review error:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { success: false, error: "News review request failed." },
      { status: 400 }
    );
  }
}

