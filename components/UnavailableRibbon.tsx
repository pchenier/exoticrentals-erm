import type { VehicleStatus } from "@/lib/data";

// "Danger" overlay for cars that can't be booked: darkens the photo and puts
// a red ribbon with hazard stripes across it. Place inside a `relative
// overflow-hidden` photo container.
const RIBBON: Record<Exclude<VehicleStatus, "available">, { icon: string; text: string; sub: string }> = {
  unavailable: { icon: "⛔", text: "Non disponible", sub: "Unavailable" },
  maintenance: { icon: "🔧", text: "En entretien", sub: "In maintenance" },
  winter: { icon: "⛄", text: "Non disponible l'hiver", sub: "Not available in winter" },
};

const HAZARD =
  "repeating-linear-gradient(-45deg, #facc15 0 8px, #0a0a0a 8px 16px)";

export default function UnavailableRibbon({ status, size = "md" }: { status: VehicleStatus; size?: "md" | "lg" }) {
  if (status === "available") return null;
  const r = RIBBON[status];
  const big = size === "lg";
  return (
    <div className="absolute inset-0 z-20 pointer-events-none" aria-label={r.text} role="img">
      {/* darken + desaturate the photo */}
      <div className="absolute inset-0 bg-black/60 backdrop-grayscale" />
      {/* diagonal ribbon */}
      <div className="absolute left-1/2 top-1/2 w-[160%] -translate-x-1/2 -translate-y-1/2 -rotate-[14deg] shadow-[0_8px_30px_rgba(0,0,0,0.7)]">
        <div className="h-1.5 sm:h-2" style={{ background: HAZARD }} />
        <div className={`bg-red-600 text-white text-center ${big ? "py-3 sm:py-4" : "py-2 sm:py-2.5"}`}>
          <div
            className={`font-display font-black uppercase tracking-[0.12em] leading-tight ${
              big ? "text-lg sm:text-2xl" : "text-xs sm:text-base"
            }`}
          >
            <span aria-hidden="true">{r.icon}</span> {r.text} <span aria-hidden="true">{r.icon}</span>
          </div>
          <div className={`uppercase tracking-[0.25em] text-white/80 ${big ? "text-[10px] sm:text-xs mt-1" : "text-[8px] sm:text-[10px] mt-0.5"}`}>
            {r.sub}
          </div>
        </div>
        <div className="h-1.5 sm:h-2" style={{ background: HAZARD }} />
      </div>
    </div>
  );
}
