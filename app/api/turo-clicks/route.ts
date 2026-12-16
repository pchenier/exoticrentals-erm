import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/admin-auth";
import { ensureTable, recheckClicks } from "@/lib/turo-tracking";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Admin "Suivi Turo" tab: clicks on partner cars and what Turo shows since.
export async function GET(req: Request) {
  if (!(await isAdmin(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureTable();
  const { rows } = await sql`
    SELECT id, vehicle_id, vehicle_name, partner_name, turo_vehicle_id,
           to_char(start_date, 'YYYY-MM-DD') AS start_date, to_char(end_date, 'YYYY-MM-DD') AS end_date,
           start_time, end_time, before_state, after_state, verdict, checked_at, detected_at, created_at
    FROM turo_clicks
    ORDER BY created_at DESC
    LIMIT 300
  `;
  return NextResponse.json(rows);
}

// Admin: re-check Turo now (same job as the daily one).
export async function POST(req: Request) {
  if (!(await isAdmin(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await recheckClicks(40);
  return NextResponse.json(result);
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!(await isAdmin(req)) || !/^\d+$/.test(id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await sql`DELETE FROM turo_clicks WHERE id = ${Number(id)}`;
  return NextResponse.json({ success: true });
}
