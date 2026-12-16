import { NextRequest, NextResponse, after } from "next/server";
import { sql } from "@/lib/db";
import { getAllVehiclesLive } from "@/lib/vehicle-store";
import { isPartnerCar, turoLink, turoVehicleId } from "@/lib/data";
import { ensureTable, readTuroAvailability, recheckIfStale } from "@/lib/turo-tracking";

export const dynamic = "force-dynamic";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

async function visitorHash(req: NextRequest): Promise<string> {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const ua = req.headers.get("user-agent") || "";
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`erm-turo|${ip}|${ua}`));
  return Array.from(new Uint8Array(buf)).slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Public: logs a click on "Book on Turo" for a partner car, with the dates the
// client picked. Called by the date popup right before it opens Turo.
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const vehicleId = String(body.vehicleId || "");
  const start = String(body.start || "");
  const end = String(body.end || "");
  const startTime = TIME.test(String(body.startTime)) ? String(body.startTime) : "10:00";
  const endTime = TIME.test(String(body.endTime)) ? String(body.endTime) : "10:00";
  if (!vehicleId || !ISO.test(start) || !ISO.test(end) || end < start) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const today = new Date(Date.now() - 36e5 * 24).toISOString().slice(0, 10);
  const days = (Date.parse(end) - Date.parse(start)) / 864e5;
  if (start < today || days > 60) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const vehicles = await getAllVehiclesLive();
  const v = vehicles.find((x) => x.id === vehicleId);
  // Tracking only for cars marked "Auto partenaire" WITH a Turo link.
  if (!v || !isPartnerCar(v)) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const visitor = await visitorHash(req);
  const turoId = turoVehicleId(turoLink(v));
  try {
    await ensureTable();
    // Same person, same car, same dates within the hour = one click.
    const dup = await sql`
      SELECT id FROM turo_clicks
      WHERE visitor = ${visitor} AND vehicle_id = ${vehicleId}
        AND start_date = ${start} AND end_date = ${end}
        AND created_at > now() - interval '1 hour'
      LIMIT 1
    `;
    if (dup.rows.length) return NextResponse.json({ ok: true });

    const { rows } = await sql`
      INSERT INTO turo_clicks (vehicle_id, vehicle_name, partner_name, turo_vehicle_id,
                               start_date, end_date, start_time, end_time, visitor)
      VALUES (${vehicleId}, ${`${v.make} ${v.model}`}, ${v.partnerName?.trim() || null}, ${turoId},
              ${start}, ${end}, ${startTime}, ${endTime}, ${visitor})
      RETURNING id
    `;
    const id = rows[0]?.id;

    // "Before" snapshot of the Turo availability, after the response is sent.
    after(async () => {
      const before = await readTuroAvailability(turoId, start, end);
      await sql`
        UPDATE turo_clicks
        SET before_state = ${before},
            verdict = CASE WHEN ${before}::text = 'blocked' THEN 'already_taken' ELSE verdict END
        WHERE id = ${id}
      `;
      await recheckIfStale().catch((e) => console.warn("turo recheck failed:", e));
    });
  } catch (e) {
    console.error("turo-click log failed:", e);
  }
  return NextResponse.json({ ok: true });
}
