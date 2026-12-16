import { NextResponse } from "next/server";
import { recheckClicks } from "@/lib/turo-tracking";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Daily Vercel cron (vercel.json): re-reads Turo availability for recent
// partner-car clicks. Vercel sends "Authorization: Bearer $CRON_SECRET".
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const result = await recheckClicks(60);
  return NextResponse.json(result);
}
