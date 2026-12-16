"use client";

import { useState } from "react";
import { X } from "lucide-react";
import CalendarPicker from "./CalendarPicker";
import { turoLinkWithDates } from "@/lib/data";

const TIMES = Array.from({ length: 31 }, (_, i) => {
  const h = 6 + Math.floor(i / 2);
  return `${String(h).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
}).filter((t) => t <= "21:00");

function localToday(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

/**
 * "Book on Turo" for a PARTNER car: asks the client's dates first, logs the
 * click (car + dates) for our tracking, then opens the Turo listing with the
 * dates already filled in.
 */
export default function TuroBookButton({
  vehicleId,
  vehicleName,
  turoUrl,
  className,
  label = "BOOK ON TURO",
}: {
  vehicleId: string;
  vehicleName: string;
  turoUrl: string;
  className: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("10:00");
  const today = localToday();
  const ready = !!start && !!end && end >= start && !(end === start && endTime <= startTime);
  const href = ready ? turoLinkWithDates(turoUrl, start, end, startTime, endTime) : turoUrl;

  const logClick = () => {
    try {
      fetch("/api/turo-click", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleId, start, end, startTime, endTime }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      /* never block the client on tracking */
    }
  };

  const selectClass =
    "w-full bg-obsidian border border-silver/20 rounded-lg px-3 py-2.5 text-sm text-warm-white focus:outline-none focus:border-champagne transition-colors";

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
      </button>
      {open && (
        <div
          className="fixed inset-0 z-[100] bg-obsidian/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-graphite border border-silver/20 rounded-2xl max-w-md w-full p-6 relative text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute top-4 right-4 text-silver hover:text-warm-white transition-colors"
            >
              <X size={20} />
            </button>
            <h2 className="font-display text-xl text-warm-white mb-1 pr-6">{vehicleName}</h2>
            <p className="text-silver text-sm mb-5">
              Choose your dates. We&apos;ll open Turo with them already filled in to see the exact price and book.
            </p>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <CalendarPicker label="Pickup Date" value={start} onChange={(d) => { setStart(d); if (end && end < d) setEnd(""); }} minDate={today} />
              <CalendarPicker label="Return Date" value={end} onChange={setEnd} minDate={start || today} />
            </div>
            <div className="grid grid-cols-2 gap-3 mb-6">
              <label className="block">
                <span className="block text-xs font-display tracking-[0.15em] text-silver mb-1.5 uppercase">Pickup Time</span>
                <select value={startTime} onChange={(e) => setStartTime(e.target.value)} className={selectClass}>
                  {TIMES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="block text-xs font-display tracking-[0.15em] text-silver mb-1.5 uppercase">Return Time</span>
                <select value={endTime} onChange={(e) => setEndTime(e.target.value)} className={selectClass}>
                  {TIMES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
            </div>

            <a
              href={href}
              target="_blank"
              rel="noopener"
              aria-disabled={!ready}
              onClick={(e) => {
                if (!ready) {
                  e.preventDefault();
                  return;
                }
                logClick();
                setOpen(false);
              }}
              className={`btn-gold-3d block w-full py-4 text-center font-display tracking-[0.15em] ${ready ? "" : "opacity-40 pointer-events-none"}`}
            >
              CONTINUE ON TURO
            </a>
          </div>
        </div>
      )}
    </>
  );
}
