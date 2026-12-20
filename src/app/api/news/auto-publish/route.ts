
import { NextRequest, NextResponse } from "next/server";

import {
  collectNewsSources,
  type NewsSourceItem,
} from "@/lib/news-sources";
import { createNewsServiceClient } from "@/lib/news-server";

export const maxDuration = 60;

const MODEL = "@cf/openai/gpt-oss-120b";
const MAX_ARTICLES_PER_RUN = 3;
const MAX_ARTICLE_AGE_HOURS = 36;

type GeneratedNews = {
  headline: string;
  summary: string;
};

function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;

  if (!secret) return false;

  const bearer = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "")
    .trim();

  const headerSecret = request.headers.get("x-cron-secret")?.trim();

  return bearer === secret || headerSecret === secret;
}

function isFresh(article: NewsSourceItem): boolean {
  if (!article.publishedAt) return false;

  const publishedTime = new Date(article.publishedAt).getTime();
  const age = Date.now() - publishedTime;

  return (
    Number.isFinite(publishedTime) &&
    age >= 0 &&
    age <= MAX_ARTICLE_AGE_HOURS * 60 * 60 * 1000
  );
}

function parseGeneratedNews(value: string): GeneratedNews | null {
  try {
    const cleaned = value
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    const parsed = JSON.parse(cleaned) as GeneratedNews;

    if (
      typeof parsed.headline !== "string" ||
      typeof parsed.summary !== "string"
    ) {
      console.error("Gemini returned invalid JSON fields.");
      return null;
    }

    const headline = parsed.headline.trim();
    const summary = parsed.summary.trim();

    if (!headline || headline.length > 250) {
      console.error("Gemini headline validation failed.");
      return null;
    }

    if (summary.length < 80 || summary.length > 3000) {
      console.error(
        "Gemini summary length validation failed:",
        summary.length
      );
      return null;
    }

    return { headline, summary };
  } catch (error) {
    console.error(
      "Gemini JSON parsing failed:",
      error instanceof Error ? error.message : String(error)
    );
    return null;
  }
}

async function generateEnglishArticle(
  accountId: string,
  apiToken: string,
  article: NewsSourceItem
): Promise<GeneratedNews | null> {
  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            {
              role: "system",
              content: `You are the English-language entertainment news editor for MOVIES DEKH.
Write original, clear and professional entertainment news.
Use only facts explicitly present in the supplied source information.
Never invent dates, figures, quotes, announcements, cast details or developments.
Do not add speculation or unsupported claims.
Do not copy the publisher's wording.
Write entirely in natural English.
Return only valid JSON with exactly two string fields: headline and summary.
The summary should be factual and approximately 100-180 words.
If information is insufficient, do not invent missing details.`,
            },
            {
              role: "user",
              content: `Prepare an original news report using these source details:

Category: ${article.category}
Original headline: ${article.headline}
Original source summary: ${article.summary}
Publisher: ${article.sourceName}

Return JSON only:
{"headline":"English headline","summary":"English news report"}`,
            },
          ],
          response_format: { type: "json_object" },
          max_tokens: 1200,
          temperature: 0.2,
        }),
      }
    );

    const responseText = await response.text();

    if (!response.ok) {
      console.error("Cloudflare AI request failed:", response.status, responseText.slice(0, 1000));
      return null;
    }

    const payload = JSON.parse(responseText) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };

    const generatedText = payload.choices?.[0]?.message?.content;

    if (!generatedText) {
      console.error("Cloudflare AI returned empty content.");
      return null;
    }

    const generated = parseGeneratedNews(generatedText);

    if (!generated) {
      console.error("Cloudflare AI content validation failed:", generatedText.slice(0, 1000));
    }

    return generated;
  } catch (error) {
    console.error(
      "Cloudflare AI generation error:",
      error instanceof Error ? error.message : String(error)
    );
    return null;
  }
}
export async function GET() {
  return NextResponse.json(
    { success: false, error: "Use POST for this endpoint." },
    { status: 405 }
  );
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized." },
      { status: 401 }
    );
  }

  try {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (!accountId || !apiToken) {
      return NextResponse.json(
        { success: false, error: "Cloudflare AI credentials are missing." },
        { status: 500 }
      );
    }
    const publishRequested =
      request.nextUrl.searchParams.get("mode") === "publish";

    const publishingEnabled =
      process.env.NEWS_AUTO_PUBLISH_ENABLED === "true";

    const publishMode = publishRequested && publishingEnabled;

    const supabase = createNewsServiceClient();


    const collected = await collectNewsSources();

    const freshArticles = collected.articles
      .filter(isFresh)
      .sort((a, b) => {
        return (
          new Date(b.publishedAt!).getTime() -
          new Date(a.publishedAt!).getTime()
        );
      });

    const candidates = freshArticles.slice(0, 30);
    const candidateUrls = candidates.map((item) => item.sourceUrl);

    let existingUrls = new Set<string>();

    if (candidateUrls.length > 0) {
      const { data, error } = await supabase
        .from("news_articles")
        .select("source_url")
        .in("source_url", candidateUrls);

      if (error) {
        throw new Error("Could not check existing news URLs.");
      }

      existingUrls = new Set(
        (data ?? []).map((item) => item.source_url)
      );
    }

    const newArticles = candidates.filter(
      (item) => !existingUrls.has(item.sourceUrl)
    );

    let published = 0;
    let duplicates = 0;
    let skipped = 0;
    let dailyLimitReached = false;

    const previews: Array<{
      source: string;
      originalHeadline: string;
      generatedHeadline: string;
      generatedSummary: string;
      sourceUrl: string;
      result: string;
    }> = [];

    for (const article of newArticles.slice(0, MAX_ARTICLES_PER_RUN)) {
      try {
        if (!article.summary || article.summary.length < 40) {
          console.error(
            "Article skipped: source summary too short:",
            article.headline
          );
          skipped++;
          continue;
        }

        const generated = await generateEnglishArticle(accountId, apiToken, article);

        if (!generated) {
          skipped++;
          continue;
        }

        if (!publishMode) {
          previews.push({
            source: article.sourceName,
            originalHeadline: article.headline,
            generatedHeadline: generated.headline,
            generatedSummary: generated.summary,
            sourceUrl: article.sourceUrl,
            result: "DRY_RUN_ONLY_NOT_PUBLISHED",
          });
          continue;
        }

        const { data, error } = await supabase.rpc(
          "auto_publish_news_article",
          {
            p_category: article.category,
            p_headline: generated.headline,
            p_summary: generated.summary,
            p_source_name: article.sourceName,
            p_source_url: article.sourceUrl,
            p_source_author: null,
            p_source_published_at: article.publishedAt,
          }
        );

        if (error) {
          console.error(
            "Automatic publishing database error:",
            error.message
          );
          skipped++;
          continue;
        }

        const result = data as {
          success?: boolean;
          code?: string;
          error?: string;
        };

        if (result.success) {
          published++;
        } else if (result.code === "DUPLICATE") {
          duplicates++;
        } else if (result.code === "DAILY_LIMIT") {
          dailyLimitReached = true;
          break;
        } else {
          console.error("Publishing RPC rejected article:", result);
          skipped++;
        }
      } catch (error) {
        console.error(
          "Article processing failed:",
          error instanceof Error ? error.message : "Unknown error"
        );
        skipped++;
      }
    }

    return NextResponse.json({
      success: true,
      mode: publishMode ? "PUBLISH" : "DRY_RUN",
      collected: collected.articles.length,
      fresh: freshArticles.length,
      newCandidates: newArticles.length,
      published,
      duplicates,
      skipped,
      dailyLimitReached,
      previews,
      feedErrors: collected.errors,
      message: publishMode
        ? "Automatic publishing run completed."
        : "Dry run completed. No articles were published.",
    });
  } catch (error) {
    console.error(
      "News automation failed:",
      error instanceof Error ? error.message : "Unknown error"
    );

    return NextResponse.json(
      { success: false, error: "News automation failed." },
      { status: 500 }
    );
  }
}
