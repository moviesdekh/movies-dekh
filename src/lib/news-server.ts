import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const NEWS_ADMIN_ID = "08a320da-e4f1-4a9a-aef3-ffab8a9b20df";

const authOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
};

export function createNewsServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error("News server environment is not configured.");
  }

  return createClient(url, serviceKey, authOptions);
}

export async function getNewsAdminContext(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey || !serviceKey) {
    return {
      error: "News server environment is not configured.",
      status: 500,
    } as const;
  }

  const authorization = request.headers.get("authorization");

  if (!authorization || !/^Bearer\s+/i.test(authorization)) {
    return {
      error: "Admin login required.",
      status: 401,
    } as const;
  }

  const token = authorization.replace(/^Bearer\s+/i, "").trim();

  if (!token) {
    return {
      error: "Admin login required.",
      status: 401,
    } as const;
  }

  const authClient = createClient(url, anonKey, authOptions);
  const { data: { user }, error } = await authClient.auth.getUser(token);

  if (error || !user || user.id !== NEWS_ADMIN_ID) {
    return {
      error: "Admin access required.",
      status: 403,
    } as const;
  }

  return {
    supabase: createClient(url, serviceKey, authOptions),
    user,
  } as const;
}
