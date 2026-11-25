
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const ADMIN_USER_ID = "08a320da-e4f1-4a9a-aef3-ffab8a9b20df";

const GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
];

function extractText(result: any): string {
  if (typeof result.output_text === "string") {
    return result.output_text.trim();
  }

  const parts: string[] = [];

  if (Array.isArray(result.outputs)) {
    for (const item of result.outputs) {
      if (typeof item.text === "string") parts.push(item.text);
    }
  }

  if (Array.isArray(result.steps)) {
    for (const step of result.steps) {
      if (step.type === "model_output" && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item.type === "text" && typeof item.text === "string") {
            parts.push(item.text);
          }
        }
      }
    }
  }

  return parts.join("\n").trim();
}

function getNumber(value: any): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    return null;
  }

  return value;
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.replace("Bearer ", "");

    if (!token) {
      return NextResponse.json(
        { error: "Login required." },
        { status: 401 }
      );
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || user?.id !== ADMIN_USER_ID) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 403 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key missing." },
        { status: 500 }
      );
    }

    const body = await request.json();
    const movie = body.movie;

    if (!movie?.id || !movie?.title || !movie?.year) {
      return NextResponse.json(
        { error: "Movie ID, title and year are required." },
        { status: 400 }
      );
    }

    const prompt = `
You are a careful box office research assistant.

Research this exact movie using Google Search.

MOVIE:
Title: ${movie.title}
Release year: ${movie.year}
Industry: ${movie.category || "Unknown"}
Language: ${movie.language || "Unknown"}
Director: ${movie.director || "Unknown"}

SEARCH FOR:
1. India Net Collection in Indian Rupees crore.
2. India Gross Collection in Indian Rupees crore.
3. Worldwide Gross Collection in Indian Rupees crore.
4. Production Budget in Indian Rupees crore.
5. Box office verdict, only if reliably reported.

STRICT RULES:
- Research the exact movie and correct release year.
- Prefer reliable trade sources and established news publications.
- Do not confuse movies with similar titles.
- Do not invent or estimate missing figures.
- If a figure cannot be reliably verified, return null.
- All four amounts must be numbers in INR crore, not rupees.
- Do not use worldwide collection as India collection.
- Do not treat budget as collection.
- Do not calculate profit by subtracting budget from collection.
- Provide source URLs actually used for the research.
- If sources disagree, return null for that figure.
- Return valid JSON only. No Markdown.

Return exactly this structure:
{
  "india_net": null,
  "india_gross": null,
  "worldwide": null,
  "budget": null,
  "verdict": null,
  "sources": [
    {
      "title": "Source title",
      "url": "https://example.com"
    }
  ],
  "notes": "Brief explanation of what could and could not be verified"
}

Use null when information is not verified.
`;

    let generatedText = "";
    const errors: string[] = [];
    let usedModel = "";

    for (const model of GEMINI_MODELS) {
      try {
        const response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/interactions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              model,
              input: prompt,
              tools: [{ type: "google_search" }],
              store: false,
              generation_config: {
                max_output_tokens: 5000,
              },
            }),
            signal: AbortSignal.timeout(120000),
          }
        );

        const result = await response.json();

        if (!response.ok) {
          const message =
            result?.error?.message || `HTTP ${response.status}`;

          errors.push(`${model}: ${message}`);

          if (
            response.status === 429 ||
            response.status === 500 ||
            response.status === 502 ||
            response.status === 503 ||
            response.status === 504
          ) {
            continue;
          }

          return NextResponse.json(
            { error: message, model },
            { status: response.status }
          );
        }

        generatedText = extractText(result);

        if (generatedText) {
          usedModel = model;
          break;
        }

        errors.push(`${model}: Empty response`);
      } catch (error) {
        errors.push(
          `${model}: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      }
    }

    if (!generatedText) {
      return NextResponse.json(
        {
          error: "All Gemini models failed.",
          details: errors,
        },
        { status: 503 }
      );
    }

    const cleanText = generatedText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    const firstBrace = cleanText.indexOf("{");
    const lastBrace = cleanText.lastIndexOf("}");

    if (firstBrace === -1 || lastBrace === -1) {
      throw new Error("Gemini did not return valid JSON.");
    }

    const data = JSON.parse(
      cleanText.slice(firstBrace, lastBrace + 1)
    );

    const indiaNet = getNumber(data.india_net);
    const indiaGross = getNumber(data.india_gross);
    const worldwide = getNumber(data.worldwide);
    const budget = getNumber(data.budget);

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (indiaNet !== null) {
      updates.box_office_india_net = indiaNet;
    }

    if (indiaGross !== null) {
      updates.box_office_india_gross = indiaGross;
    }

    if (worldwide !== null) {
      updates.box_office_worldwide = worldwide;
    }

    if (budget !== null) {
      updates.box_office_budget = budget;
    }

    if (typeof data.verdict === "string" && data.verdict.trim()) {
      updates.box_office_status = data.verdict.trim();
    }

    const foundFigures = Object.keys(updates).filter(
      (key) => key !== "updated_at"
    );

    if (foundFigures.length > 0) {
      const { error: updateError } = await supabase
        .from("movies")
        .update(updates)
        .eq("id", movie.id);

      if (updateError) {
        return NextResponse.json(
          {
            error: "Figures found, but database save failed.",
            details: updateError.message,
            figures: {
              india_net: indiaNet,
              india_gross: indiaGross,
              worldwide,
              budget,
            },
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      saved: foundFigures.length > 0,
      movie: movie.title,
      figures: {
        india_net: indiaNet,
        india_gross: indiaGross,
        worldwide,
        budget,
        verdict: data.verdict ?? null,
      },
      sources: Array.isArray(data.sources) ? data.sources : [],
      notes: data.notes || "",
      model: usedModel,
      message:
        foundFigures.length > 0
          ? "Verified figures database mein save ho gaye."
          : "Is movie ke verified figures nahi mile. Database mein kuch change nahi kiya.",
    });
  } catch (error) {
    console.error("Box Office Fetch Error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Box Office data fetch failed.",
      },
      { status: 500 }
    );
  }
}
