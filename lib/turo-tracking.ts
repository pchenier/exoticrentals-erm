// Tracking of clicks from our site to Turo for PARTNER cars (cars of other
// Turo hosts, "Auto partenaire" box in the admin).
//
// Turo has no API, no affiliate data per car and no calendar export, and the
// host can't be trusted to say which trips came from us. So we keep our own
// proof:
//   1. every click logs the car + the exact dates the client picked;
//   2. right then, we read the car's public Turo availability for those dates
//      ("before" snapshot);
//   3. a daily job reads it again. Dates that were free at the click and are
//      now blocked on Turo = trip very likely booked from our site.
//
// The availability read uses Turo's public daily-pricing endpoint (the one
// the listing page itself calls). It is not an official API: if Turo blocks
// it, results stay "unknown" and the click log still works.

import { sql } from "@/lib/db";
import { turoDate } from "@/lib/data";

export type Availability = "free" | "blocked" | "partial" | "unknown";

export type TuroClick = {
  id: number;
  vehicle_id: string;
  vehicle_name: string;
  partner_name: string | null;
  turo_vehicle_id: string | null;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  before_state: Availability;
  after_state: Availability | null;
  verdict: string;
  checked_at: string | null;
  detected_at: string | null;
  created_at: string;
};

let tableReady: Promise<void> | null = null;

export function ensureTable(): Promise<void> {
  if (!tableReady) {
    tableReady = sql`
      CREATE TABLE IF NOT EXISTS turo_clicks (
        id SERIAL PRIMARY KEY,
        vehicle_id TEXT NOT NULL,
        vehicle_name TEXT NOT NULL,
        partner_name TEXT,
        turo_vehicle_id TEXT,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        start_time TEXT NOT NULL DEFAULT '10:00',
        end_time TEXT NOT NULL DEFAULT '10:00',
        visitor TEXT,
        before_state TEXT NOT NULL DEFAULT 'unknown',
        after_state TEXT,
        verdict TEXT NOT NULL DEFAULT 'pending',
        checked_at TIMESTAMPTZ,
        detected_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `.then(() => undefined).catch((e) => {
      tableReady = null;
      throw e;
    });
  }
  return tableReady;
}

/** Every day from start to end (inclusive), as YYYY-MM-DD. */
function daysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  const d = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (d <= last && out.length < 62) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

/** Turo dates come back as YYYY-MM-DD or MM/DD/YYYY. */
function normDate(s: unknown): string | null {
  if (typeof s !== "string") return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[1]}-${m[2]}`;
  return null;
}

/**
 * Reads the car's public Turo availability for the client's dates.
 * The return day itself is ignored (the car comes back that day).
 */
export async function readTuroAvailability(
  turoVehicleId: string | null,
  start: string,
  end: string,
): Promise<Availability> {
  if (!turoVehicleId) return "unknown";
  const days = daysBetween(start, end);
  const wanted = days.length > 1 ? days.slice(0, -1) : days;
  const url =
    `https://turo.com/api/vehicle/daily_pricing?vehicleId=${encodeURIComponent(turoVehicleId)}` +
    `&start=${encodeURIComponent(turoDate(start))}&end=${encodeURIComponent(turoDate(end))}`;
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      console.warn("turo availability HTTP", res.status, turoVehicleId);
      return "unknown";
    }
    const data = await res.json();
    const list: unknown[] = Array.isArray(data?.dailyPricingResponses)
      ? data.dailyPricingResponses
      : Array.isArray(data)
        ? data
        : [];
    const blocked = new Set<string>();
    const seen = new Set<string>();
    for (const item of list) {
      const it = item as Record<string, unknown>;
      const day = normDate(it.date ?? it.localDate ?? it.day);
      if (!day) continue;
      seen.add(day);
      if (it.wholeDayUnavailable === true || it.unavailable === true) blocked.add(day);
    }
    if (!wanted.some((d) => seen.has(d))) return "unknown";
    const n = wanted.filter((d) => blocked.has(d)).length;
    if (n === 0) return "free";
    return n === wanted.length ? "blocked" : "partial";
  } catch (e) {
    console.warn("turo availability failed", turoVehicleId, (e as Error).message);
    return "unknown";
  }
}

/**
 * Verdict for a click once we have a newer reading.
 *  - booked_likely: free at the click, blocked now  → came from our site
 *  - blocked_unsure: blocked now, but no clean "before" reading
 *  - already_taken: dates were already blocked when the client clicked
 *  - not_booked: still free (trip not booked, or not yet)
 */
export function verdictFor(before: Availability, after: Availability): string {
  if (before === "blocked") return "already_taken";
  if (after === "blocked" || after === "partial") {
    return before === "free" ? "booked_likely" : "blocked_unsure";
  }
  if (after === "free") return "not_booked";
  return "pending";
}

/** Re-reads Turo for recent clicks whose trip hasn't ended yet. */
export async function recheckClicks(limit = 60): Promise<{ checked: number; found: number }> {
  await ensureTable();
  const { rows } = await sql`
    SELECT id, turo_vehicle_id, to_char(start_date, 'YYYY-MM-DD') AS start_date,
           to_char(end_date, 'YYYY-MM-DD') AS end_date, before_state, verdict
    FROM turo_clicks
    WHERE end_date >= CURRENT_DATE
      AND verdict NOT IN ('booked_likely', 'already_taken')
      AND created_at > now() - interval '120 days'
    ORDER BY checked_at NULLS FIRST, created_at DESC
    LIMIT ${limit}
  `;
  let found = 0;
  for (const r of rows) {
    const after = await readTuroAvailability(r.turo_vehicle_id, r.start_date, r.end_date);
    const verdict = verdictFor(r.before_state as Availability, after);
    if (verdict === "booked_likely") found++;
    await sql`
      UPDATE turo_clicks
      SET after_state = ${after}, verdict = ${verdict}, checked_at = now(),
          detected_at = CASE WHEN ${verdict}::text IN ('booked_likely', 'blocked_unsure') AND detected_at IS NULL
                             THEN now() ELSE detected_at END
      WHERE id = ${r.id}
    `;
  }
  return { checked: rows.length, found };
}

/**
 * Runs the re-check if it hasn't run in the last 12 hours. Called on site
 * activity (each partner click), so tracking keeps going even without the
 * daily cron (which needs CRON_SECRET in Vercel).
 */
export async function recheckIfStale(): Promise<void> {
  await ensureTable();
  const { rows } = await sql`
    SELECT 1 FROM turo_clicks WHERE checked_at > now() - interval '12 hours' LIMIT 1
  `;
  if (rows.length) return;
  await recheckClicks(20);
}
