
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  try {
    const { secret, password } = await request.json();

    if (secret !== process.env.ADMIN_RESET_SECRET) {
      return NextResponse.json(
        { error: "Reset Secret galat hai." },
        { status: 401 }
      );
    }

    if (!password || password.length < 8) {
      return NextResponse.json(
        { error: "Password minimum 8 characters ka hona chahiye." },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: "Supabase server credentials missing hain." },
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
        { error: error.message },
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
