// Reads a Turo (or any) iCal calendar and returns the booked days.
// Server-only: the .ics link stays private, only the busy dates reach the browser.

import { safeHttpsUrl } from "./data";

const MAX_BYTES = 2_000_000;
const TIMEOUT_MS = 6_000;
const REVALIDATE_S = 900; // refresh Turo bookings every 15 min

/** Unfolds iCal lines (RFC 5545: continuation lines start with a space/tab). */
function unfold(text: string): string[] {
  return text.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
}

/** Parses an iCal date ("20261224", "20261224T150000Z", "20261224T150000") → YYYY-MM-DD in Montreal time. */
function icalDay(value: string): { day: string; isDate: boolean } | null {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  if (!h) return { day: `${y}-${mo}-${d}`, isDate: true };
  if (!z) return { day: `${y}-${mo}-${d}`, isDate: false };
  const dt = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
  const day = dt.toLocaleDateString("en-CA", { timeZone: "America/Montreal" });
  return { day, isDate: false };
}

function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Turns iCal text into a sorted list of booked days (YYYY-MM-DD). */
export function parseBusyDays(ics: string, horizonDays = 400): string[] {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Montreal" });
  const horizon = addDays(today, horizonDays);
  const busy = new Set<string>();
  let start: ReturnType<typeof icalDay> = null;
  let end: ReturnType<typeof icalDay> = null;
  let inEvent = false;
  let cancelled = false;

  for (const line of unfold(ics)) {
    if (line === "BEGIN:VEVENT") {
      inEvent = true; start = null; end = null; cancelled = false;
      continue;
    }
    if (!inEvent) continue;
    if (line === "END:VEVENT") {
      inEvent = false;
      if (!start || cancelled) continue;
      // All-day DTEND is exclusive; a timed DTEND marks the last day in use.
      let last = start.day;
      if (end) last = end.isDate ? addDays(end.day, -1) : end.day;
      if (last < start.day) last = start.day;
      for (let d = start.day < today ? today : start.day; d <= last && d <= horizon; d = addDays(d, 1)) {
        busy.add(d);
      }
      continue;
    }
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const key = line.slice(0, idx).split(";")[0].toUpperCase();
    const val = line.slice(idx + 1).trim();
    if (key === "DTSTART") start = icalDay(val);
    else if (key === "DTEND") end = icalDay(val);
    else if (key === "STATUS" && val.toUpperCase() === "CANCELLED") cancelled = true;
  }
  return [...busy].sort();
}

/** Fetches the calendar. Returns null when it can't be read (the page then hides the calendar). */
export async function getTuroBusyDays(rawUrl?: string): Promise<string[] | null> {
  const url = safeHttpsUrl(rawUrl);
  if (!url) return null;
  try {
    const res = await fetch(url, {
      next: { revalidate: REVALIDATE_S },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Accept: "text/calendar, text/plain, */*" },
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (text.length > MAX_BYTES || !text.includes("BEGIN:VCALENDAR")) return null;
    return parseBusyDays(text);
  } catch (e) {
    console.error("turo calendar fetch failed", e);
    return null;
  }
}
