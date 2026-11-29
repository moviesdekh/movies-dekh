
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET() {
  const { data, error } = await supabaseAdmin
    .from("box_office_daily")
    .select(`
      movie_id,
      collection_date,
      day_number,
      india_net_daily,
      india_net_total,
      india_gross_total,
      worldwide_gross_total,
      source_name,
      source_url,
      fetched_at
    `)
    .order("fetched_at", { ascending: false })
    .limit(5000);

  if (error) {
    return Response.json(
      { error: error.message },
      { status: 500 }
    );
  }

  const latest = new Map();

  for (const row of data || []) {
    if (!latest.has(row.movie_id)) {
      latest.set(row.movie_id, row);
    }
  }

  return Response.json(
    { data: Array.from(latest.values()) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
