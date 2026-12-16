"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function TuroAvailability({ busyDays, turoUrl }: { busyDays: string[]; turoUrl?: string | null }) {
  const busy = useMemo(() => new Set(busyDays), [busyDays]);
  const today = useMemo(() => new Date().toLocaleDateString("en-CA", { timeZone: "America/Montreal" }), []);
  const [offset, setOffset] = useState(0);
  const base = new Date(today + "T12:00:00");
  const months = [0, 1].map((i) => {
    const d = new Date(base.getFullYear(), base.getMonth() + offset + i, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  return (
    <div className="bg-graphite p-5 sm:p-6 mb-8">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display text-sm tracking-[0.2em] text-champagne">AVAILABILITY</h3>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Previous month"
            disabled={offset === 0}
            onClick={() => setOffset((o) => Math.max(0, o - 1))}
            className="p-1.5 border border-silver/20 text-silver hover:text-champagne hover:border-champagne disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next month"
            disabled={offset >= 10}
            onClick={() => setOffset((o) => Math.min(10, o + 1))}
            className="p-1.5 border border-silver/20 text-silver hover:text-champagne hover:border-champagne disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {months.map(({ y, m }) => {
          const first = new Date(y, m, 1).getDay();
          const count = new Date(y, m + 1, 0).getDate();
          const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
          return (
            <div key={`${y}-${m}`}>
              <div className="text-warm-white text-sm font-medium mb-2 text-center">{MONTHS[m]} {y}</div>
              <div className="grid grid-cols-7 gap-1 text-center">
                {DAYS.map((d) => (
                  <div key={d} className="text-[10px] text-silver/60 uppercase py-1">{d}</div>
                ))}
                {cells.map((day, i) => {
                  if (!day) return <div key={`e${i}`} />;
                  const iso = `${y}-${pad(m + 1)}-${pad(day)}`;
                  const past = iso < today;
                  const isBusy = busy.has(iso);
                  return (
                    <div
                      key={iso}
                      title={isBusy ? "Booked" : past ? undefined : "Available"}
                      className={
                        "text-xs py-1.5 " +
                        (past
                          ? "text-silver/25"
                          : isBusy
                            ? "bg-red-500/15 text-red-300/70 line-through"
                            : "bg-green-500/10 text-warm-white")
                      }
                    >
                      {day}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 mt-4 text-[11px] text-silver">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-green-500/20 inline-block" /> Available</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-red-500/25 inline-block" /> Booked</span>
        {turoUrl && (
          <a href={turoUrl} target="_blank" rel="noopener noreferrer" className="ml-auto text-champagne hover:underline">
            Live calendar on Turo →
          </a>
        )}
      </div>
    </div>
  );
}
