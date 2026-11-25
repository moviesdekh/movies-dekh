
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const ADMIN_USER_ID = "08a320da-e4f1-4a9a-aef3-ffab8a9b20df";

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.replace("Bearer ", "");

    if (!token) {
      return NextResponse.json(
        { success: false, error: "Login token missing." },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { success: false, error: "Supabase environment variables missing." },
        { status: 500 }
      );
    }

    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "GEMINI_API_KEY missing." },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user || user.id !== ADMIN_USER_ID) {
      return NextResponse.json(
        { success: false, error: "Admin permission required." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const movie = body.movie;

    if (!movie?.id || !movie?.title) {
      return NextResponse.json(
        { success: false, error: "Movie ID or title missing." },
        { status: 400 }
      );
    }

    const prompt = `
Search Google for reliable box office information for this movie.

Title: ${movie.title}
Year: ${movie.year || "Unknown"}
Industry: ${movie.category || "Unknown"}
Language: ${movie.language || "Unknown"}
Director: ${movie.director || "Unknown"}

Find figures in Indian Rupees Crore.
Do not invent or estimate figures.
If a figure cannot be reliably verified, return null.

Return ONLY valid JSON in this format:
{
  "india_net": null,
  "india_gross": null,
  "worldwide": null,
  "budget": null,
  "verdict": null
}

All collection and budget figures must be numeric values in crore.
`;

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          model: "gemini-3.1-flash-lite",
          input: prompt,
          tools: [{ type: "google_search" }],
          store: false,
          generation_config: {
            max_output_tokens: 3000,
          },
        }),
      }
    );

    const responseText = await response.text();

    let result: any;

    try {
      result = JSON.parse(responseText);
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "Gemini returned an invalid response.",
          details: responseText.slice(0, 1000),
        },
        { status: 502 }
      );
    }

    if (!response.ok) {
      return NextResponse.json(
        {
          success: false,
          error: result?.error?.message || "Gemini API request failed.",
        },
        { status: response.status }
      );
    }

    let outputText = result.output_text || "";

    if (!outputText && Array.isArray(result.steps)) {
      outputText = result.steps
        .filter((step: any) => step.type === "model_output")
        .flatMap((step: any) => step.content || [])
        .filter((item: any) => item.type === "text")
        .map((item: any) => item.text)
        .join("\n");
    }

    if (!outputText && Array.isArray(result.outputs)) {
      outputText = result.outputs
        .filter((item: any) => item.type === "text")
        .map((item: any) => item.text)
        .join("\n");
    }

    const cleaned = outputText
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");

    if (start === -1 || end === -1) {
      return NextResponse.json(
        {
          success: false,
          error: "Gemini returned invalid JSON.",
          raw: outputText,
        },
        { status: 502 }
      );
    }

    let data: any;

    try {
      data = JSON.parse(cleaned.substring(start, end + 1));
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: "Could not read Gemini Box Office data.",
          raw: outputText,
        },
        { status: 502 }
      );
    }

    const toNumber = (value: any) => {
      if (value === null || value === undefined || value === "") {
        return null;
      }

      const number = Number(
        String(value).replace(/,/g, "").replace(/[₹\s]/g, "")
      );

      return Number.isFinite(number) ? number : null;
    };

    const updates: Record<string, any> = {};

    const indiaNet = toNumber(data.india_net);
    const indiaGross = toNumber(data.india_gross);
    const worldwide = toNumber(data.worldwide);
    const budget = toNumber(data.budget);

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

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({
        success: false,
        error: "Reliable Box Office figures were not found.",
        data,
      });
    }

    const { error: updateError } = await supabase
      .from("movies")
      .update(updates)
      .eq("id", movie.id);

    if (updateError) {
      return NextResponse.json(
        {
          success: false,
          error: "Database update failed: " + updateError.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `${movie.title} Box Office data updated.`,
      data,
    });
  } catch (error: any) {
    console.error("BOX OFFICE ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        error: error.message || "Something went wrong.",
      },
      { status: 500 }
    );
  }
}
