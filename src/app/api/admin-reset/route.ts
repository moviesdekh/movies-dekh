
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  try {
    const resetSecret = process.env.ADMIN_RESET_SECRET;

    // Secret missing ho ya galat ho to request reject karo
    if (!resetSecret) {
      return NextResponse.json(
        { error: "Password reset is not configured." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { secret, password } = body;

    if (
      typeof secret !== "string" ||
      secret.length === 0 ||
      secret !== resetSecret
    ) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    ) {
      return NextResponse.json(
        { error: "Password 8 se 128 characters ke beech hona chahiye." },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: "Server credentials missing hain." },
        { status: 500 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceKey);

    const { error } = await supabaseAdmin.auth.admin.updateUserById(
      "08a320da-e4f1-4a9a-aef3-ffab8a9b20df",
      { password }
    );

    if (error) {
      return NextResponse.json(
        { error: "Password reset failed." },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Server error." },
      { status: 500 }
    );
  }
}
