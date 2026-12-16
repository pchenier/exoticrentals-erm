"use client";

/* eslint-disable @next/next/no-img-element */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { upload } from "@vercel/blob/client";
import { vehicles as staticVehicles, vehicleStatus, type Vehicle, type VehicleStatus } from "@/lib/data";
import { slugify } from "@/lib/slugify";

// ── Helpers ───────────────────────────────────────────────────────────
function formatCurrency(n: number) {
  return `$${n.toLocaleString("en-US")}`;
}

// ── Generate data.ts content from vehicles array ──────────────────────
function generateDataTs(vehicles: Vehicle[]): string {
  const vehicleLines = vehicles.map((v) => {
    const imagesStr = v.images
      .map((img) => {
        const pos = img.position ? `, position: ${JSON.stringify(img.position)}` : "";
        return `{ url: ${JSON.stringify(img.url)}, alt: ${JSON.stringify(img.alt)}, isMain: ${img.isMain}${pos} }`;
      })
      .join(", ");
    const badgesStr = v.badges
      .map((b) => `{ name: ${JSON.stringify(b.name)}, label: ${JSON.stringify(b.label)}, icon: ${JSON.stringify(b.icon)} }`)
      .join(", ");
    return `  { id: ${JSON.stringify(v.id)}, slug: ${JSON.stringify(v.slug)}, make: ${JSON.stringify(v.make)}, model: ${JSON.stringify(v.model)}, year: ${v.year}, category: ${JSON.stringify(v.category)}, bodyStyle: ${JSON.stringify(v.bodyStyle)}, tagline: ${JSON.stringify(v.tagline)}, description: ${JSON.stringify(v.description)}, dailyRate: ${v.dailyRate}, weekendRate: ${v.weekendRate ?? 0}, weeklyRate: ${v.weeklyRate ?? 0}, securityDeposit: ${v.securityDeposit}, horsepower: ${v.horsepower}, engine: ${JSON.stringify(v.engine)}, zeroToSixty: ${JSON.stringify(v.zeroToSixty)}, topSpeed: ${JSON.stringify(v.topSpeed)}, transmission: ${JSON.stringify(v.transmission)}, drivetrain: ${JSON.stringify(v.drivetrain)}, seats: ${v.seats}, doors: ${v.doors}, luggage: ${v.luggage}, convertible: ${v.convertible}, available: ${v.available}, ${v.status && v.status !== "available" ? `status: ${JSON.stringify(v.status)}, ` : ""}featured: ${v.featured}, premierVerified: ${v.premierVerified}, instantConfirm: ${v.instantConfirm}, displayOrder: ${v.displayOrder}, images: [${imagesStr}], badges: [${badgesStr}] },`;
  });

  // Keep faqs and reviews as-is (read from original file)
  const faqsBlock = `export const faqs = [
  { id: "faq-1", question: "What is the minimum age to rent?", answer: "The minimum age to rent most vehicles is 25. Select vehicles may be available to drivers 21+ with additional requirements.", sortOrder: 1 },
  { id: "faq-2", question: "Is a security deposit required?", answer: "Yes, a refundable security deposit is required for all rentals. The amount varies by vehicle and is fully refundable upon safe return.", sortOrder: 2 },
  { id: "faq-3", question: "What documents are required?", answer: "A valid driver's license, proof of insurance, and a major credit card in the renter's name are required.", sortOrder: 3 },
  { id: "faq-4", question: "Is insurance required?", answer: "Yes, valid insurance coverage is required. We can also arrange coverage through our partners if needed.", sortOrder: 4 },
  { id: "faq-5", question: "Is delivery available?", answer: "By default, vehicles are picked up at our Montreal location, detailed and fueled. Delivery is available by special arrangement within Montreal, Laval and the South Shore\u2014contact our concierge to coordinate.", sortOrder: 5 },
  { id: "faq-6", question: "Can vehicles be delivered to an airport or hotel?", answer: "Delivery to airports, hotels, residences, and marinas is available by special arrangement and quoted on request. Most customers pick up at our Montreal location for the fastest turnaround.", sortOrder: 6 },
  { id: "faq-7", question: "How much mileage is included?", answer: "Every rental includes 200 km per day. Additional kilometres are available at a per-km rate confirmed before the reservation.", sortOrder: 7 },
  { id: "faq-8", question: "Can additional drivers be added?", answer: "Yes, additional drivers can be added for a fee. All drivers must meet the same age and documentation requirements.", sortOrder: 8 },
  { id: "faq-9", question: "What is the cancellation policy?", answer: "Full refund with 72+ hours notice. 50% refund with 24-72 hours notice. No refund within 24 hours.", sortOrder: 9 },
  { id: "faq-10", question: "Are same-day reservations available?", answer: "Yes, subject to availability. Contact our concierge team for same-day requests.", sortOrder: 10 },
  { id: "faq-11", question: "How does the verification process work?", answer: "We verify your identity, driving record, and insurance. The process typically takes under 30 minutes.", sortOrder: 11 },
  { id: "faq-12", question: "Are prices displayed with taxes and fees?", answer: "Displayed prices are before taxes and fees. Final pricing is confirmed before reservation.", sortOrder: 12 },
  { id: "faq-13", question: "Can I request a vehicle not currently listed?", answer: "Yes, our concierge team can source specific vehicles through our partner network.", sortOrder: 13 },
];`;

  const reviewsBlock = `export const reviews: { id: string; rating: number; title?: string; text: string; customerLabel?: string; verified?: boolean; rentalDate?: string; vehicle?: string }[] = [];`;

  return `// Static vehicle data - matches the 18-vehicle fleet
// Used for production where Vercel cannot access local SQLite

export interface Vehicle {
  id: string;
  slug: string;
  make: string;
  model: string;
  year: number;
  category: string;
  bodyStyle: string;
  tagline: string;
  description: string;
  dailyRate: number;
  weekendRate?: number;
  weeklyRate?: number;
  securityDeposit: number;
  horsepower: number;
  engine: string;
  zeroToSixty: string;
  topSpeed: string;
  transmission: string;
  drivetrain: string;
  seats: number;
  doors: number;
  luggage: number;
  convertible: boolean;
  available: boolean;
  featured: boolean;
  premierVerified: boolean;
  instantConfirm: boolean;
  displayOrder: number;
  images: { url: string; alt: string; isMain: boolean; position?: string }[];
  badges: { name: string; label: string; icon: string }[];
}

export const vehicles: Vehicle[] = [
${vehicleLines.join("\n")}
];

${faqsBlock}

${reviewsBlock}
`;
}

// ── Field Editor ───────────────────────────────────────────────────────
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[9px] tracking-widest uppercase text-white/30 font-light">{label}</label>
      {children}
    </div>
  );
}

const inputClass = "bg-[#111] border border-white/10 focus:border-[#c9a96e]/50 outline-none px-3 py-2 text-white text-xs tracking-wide placeholder-white/20 transition-colors";

// ── File Upload Button ─────────────────────────────────────────────────
function UploadButton({
  onUploaded,
  small = false,
  label = "Upload",
}: {
  onUploaded: (url: string) => void;
  small?: boolean;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (!file) return;
    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type)) {
      setErr("Invalid type (use JPG, PNG or WebP)");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const blob = await upload(file.name, file, {
        access: "public",
        handleUploadUrl: "/api/photos/upload",
      });
      onUploaded(blob.url);
    } catch (e) {
      setErr((e as Error).message || "Upload failed");
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="text-[10px] tracking-widest uppercase border border-[#c9a96e]/40 hover:border-[#c9a96e] text-[#c9a96e] hover:text-[#c9a96e] px-3 py-1.5 transition-colors disabled:opacity-40 w-fit"
      >
        {busy ? "Uploading..." : `▲ ${label}`}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />
      {err && <span className="text-[9px] text-red-400">{err}</span>}
    </div>
  );
}

// ── Vehicle Edit Card ──────────────────────────────────────────────────
function VehicleCard({
  vehicle,
  onChange,
  onDelete,
}: {
  vehicle: Vehicle;
  onChange: (v: Vehicle) => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showImages, setShowImages] = useState(false);
  const v = vehicle;

  const update = (field: keyof Vehicle, value: any) => {
    onChange({ ...v, [field]: value });
  };

  return (
    <div className="border border-white/10 bg-white/[0.02] overflow-hidden">
      {/* Header row */}
      <div className="flex items-center gap-3 p-4 cursor-pointer hover:bg-white/[0.03] transition-colors" onClick={() => setExpanded(!expanded)}>
        {/* Thumbnail */}
        <div className="w-16 h-12 flex-shrink-0 overflow-hidden bg-black/30">
          {v.images[0]?.url ? (
            <img src={v.images[0].url} alt={v.images[0].alt} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white/10 text-[10px]">No img</div>
          )}
        </div>

        {/* Name + status */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm text-white font-medium truncate">{v.make} {v.model}</span>
            <span className="text-[9px] text-white/30 tracking-wider">#{v.displayOrder}</span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[10px] text-[#c9a96e]">{formatCurrency(v.dailyRate)}/day</span>
            <span className="text-[10px] text-white/30">{v.category}</span>
            {v.available ? (
              <span className="text-[9px] text-green-400 tracking-wider">AVAILABLE</span>
            ) : (
              <span className="text-[9px] text-red-400 tracking-wider">HIDDEN</span>
            )}
            {v.featured && <span className="text-[9px] text-[#c9a96e] tracking-wider">FEATURED</span>}
            {v.turoUrl?.trim() && (
              <span className="text-[9px] text-[#593cfb] bg-white px-1 tracking-wider font-bold">
                TURO{v.turoOnly ? " ONLY" : ""}
              </span>
            )}
            {v.partnerCar && v.turoUrl?.trim() && (
              <span className="text-[9px] text-white bg-[#593cfb] px-1 tracking-wider font-bold">
                PARTENAIRE{v.partnerName?.trim() ? ` · ${v.partnerName.trim()}` : ""}
              </span>
            )}
          </div>
        </div>

        {/* Rental status: Disponible / Non dispo / Entretien */}
        <StatusButtons value={vehicleStatus(v)} onChange={(s) => update("status", s)} />

        {/* Expand arrow */}
        <span className="text-white/30 text-xs">{expanded ? "−" : "+"}</span>
      </div>

      {/* Expanded form */}
      {expanded && (
        <div className="border-t border-white/10 p-4 flex flex-col gap-4">
          {/* Pricing */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Daily Rate $">
              <input type="number" className={inputClass} value={v.dailyRate} onChange={(e) => update("dailyRate", parseInt(e.target.value) || 0)} />
            </Field>
            <Field label="Weekend Rate $">
              <input type="number" className={inputClass} value={v.weekendRate ?? 0} onChange={(e) => update("weekendRate", parseInt(e.target.value) || 0)} />
            </Field>
            <Field label="Weekly Rate $">
              <input type="number" className={inputClass} value={v.weeklyRate ?? 0} onChange={(e) => update("weeklyRate", parseInt(e.target.value) || 0)} />
            </Field>
            <Field label="Security Deposit $">
              <input type="number" className={inputClass} value={v.securityDeposit} onChange={(e) => update("securityDeposit", parseInt(e.target.value) || 0)} />
            </Field>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={v.available} onChange={(e) => update("available", e.target.checked)} className="accent-[#c9a96e]" />
              <span className="text-[10px] tracking-widest uppercase text-white/50">Available</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={v.featured} onChange={(e) => update("featured", e.target.checked)} className="accent-[#c9a96e]" />
              <span className="text-[10px] tracking-widest uppercase text-white/50">Featured</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={v.premierVerified} onChange={(e) => update("premierVerified", e.target.checked)} className="accent-[#c9a96e]" />
              <span className="text-[10px] tracking-widest uppercase text-white/50">Premier Verified</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={v.instantConfirm} onChange={(e) => update("instantConfirm", e.target.checked)} className="accent-[#c9a96e]" />
              <span className="text-[10px] tracking-widest uppercase text-white/50">Instant Confirm</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={v.convertible} onChange={(e) => update("convertible", e.target.checked)} className="accent-[#c9a96e]" />
              <span className="text-[10px] tracking-widest uppercase text-white/50">Convertible</span>
            </label>
          </div>

          {/* Turo */}
          <div className="border border-white/10 p-3 flex flex-col gap-3">
            <div className="text-[10px] tracking-widest uppercase text-[#c9a96e]">Turo</div>
            <Field label="Lien Turo (page de l'auto sur Turo)">
              <input
                className={inputClass}
                placeholder="https://turo.com/ca/fr/location-auto/..."
                value={v.turoUrl ?? ""}
                onChange={(e) => update("turoUrl", e.target.value)}
              />
            </Field>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={!!v.turoOnly}
                disabled={!v.turoUrl?.trim()}
                onChange={(e) => update("turoOnly", e.target.checked)}
                className="accent-[#c9a96e]"
              />
              <span className="text-[10px] tracking-widest uppercase text-white/50">
                Réserver seulement sur Turo (les boutons BOOK envoient direct sur Turo)
              </span>
            </label>
            <div className={`border p-3 flex flex-col gap-2 ${v.partnerCar && v.turoUrl?.trim() ? "border-[#593cfb]/60 bg-[#593cfb]/10" : "border-white/10"}`}>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!v.partnerCar && !!v.turoUrl?.trim()}
                  disabled={!v.turoUrl?.trim()}
                  onChange={(e) => update("partnerCar", e.target.checked)}
                  className="accent-[#c9a96e]"
                />
                <span className="text-[10px] tracking-widest uppercase text-white">
                  Auto partenaire (suivi Turo au max)
                </span>
              </label>
              {!v.turoUrl?.trim() && (
                <span className="text-[10px] text-red-300/80">Mets le lien Turo de l&apos;auto pour activer l&apos;auto partenaire.</span>
              )}
              {v.partnerCar && v.turoUrl?.trim() && (
                <>
                  <Field label="Nom du partenaire (propriétaire)">
                    <input
                      className={inputClass}
                      placeholder="ex. Marc"
                      value={v.partnerName ?? ""}
                      onChange={(e) => update("partnerName", e.target.value)}
                    />
                  </Field>
                  <p className="text-[10px] text-white/40 leading-relaxed">
                    BOOK ouvre une fenêtre qui demande les dates au client, enregistre le clic, puis ouvre Turo avec ses dates déjà remplies.
                    Chaque jour, le site regarde si ces dates sont devenues bloquées sur Turo. Résultats dans l&apos;onglet « Suivi Turo ».
                  </p>
                </>
              )}
            </div>
            <Field label="Calendrier Turo (lien iCal .ics) — optionnel">
              <input
                className={inputClass}
                placeholder="https://... .ics"
                value={v.turoCalendarUrl ?? ""}
                onChange={(e) => update("turoCalendarUrl", e.target.value)}
              />
            </Field>
            <p className="text-[10px] text-white/30 leading-relaxed">
              Sans « seulement Turo » : un 2e bouton « Book on Turo » apparaît sur la fiche de l&apos;auto, à côté de notre formulaire.
              Avec le lien iCal : les dates déjà réservées sur Turo s&apos;affichent dans un calendrier sur la fiche (mis à jour aux 15 min).
            </p>
          </div>

          {/* Basic info */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Field label="Make">
              <input className={inputClass} value={v.make} onChange={(e) => update("make", e.target.value)} />
            </Field>
            <Field label="Model">
              <input className={inputClass} value={v.model} onChange={(e) => update("model", e.target.value)} />
            </Field>
            <Field label="Year">
              <input type="number" className={inputClass} value={v.year} onChange={(e) => update("year", parseInt(e.target.value) || 2024)} />
            </Field>
            <Field label="Category">
              <select className={inputClass} value={v.category} onChange={(e) => update("category", e.target.value)}>
                <option value="EXOTIC">EXOTIC</option>
                <option value="LUXURY">LUXURY</option>
                <option value="PERFORMANCE">PERFORMANCE</option>
              </select>
            </Field>
            <Field label="Body Style">
              <select className={inputClass} value={v.bodyStyle} onChange={(e) => update("bodyStyle", e.target.value)}>
                <option value="COUPE">COUPE</option>
                <option value="CONVERTIBLE">CONVERTIBLE</option>
                <option value="SUV">SUV</option>
                <option value="SEDAN">SEDAN</option>
              </select>
            </Field>
            <Field label="Display Order">
              <input type="number" className={inputClass} value={v.displayOrder} onChange={(e) => update("displayOrder", parseInt(e.target.value) || 0)} />
            </Field>
          </div>

          {/* Tagline + Description */}
          <div className="flex flex-col gap-3">
            <Field label="Tagline">
              <input className={inputClass} value={v.tagline} onChange={(e) => update("tagline", e.target.value)} />
            </Field>
            <Field label="Description">
              <textarea className={`${inputClass} min-h-[60px] resize-y`} value={v.description} onChange={(e) => update("description", e.target.value)} />
            </Field>
          </div>

          {/* Specs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Horsepower">
              <input type="number" className={inputClass} value={v.horsepower} onChange={(e) => update("horsepower", parseInt(e.target.value) || 0)} />
            </Field>
            <Field label="Engine">
              <input className={inputClass} value={v.engine} onChange={(e) => update("engine", e.target.value)} />
            </Field>
            <Field label="0-60">
              <input className={inputClass} value={v.zeroToSixty} onChange={(e) => update("zeroToSixty", e.target.value)} />
            </Field>
            <Field label="Top Speed">
              <input className={inputClass} value={v.topSpeed} onChange={(e) => update("topSpeed", e.target.value)} />
            </Field>
            <Field label="Transmission">
              <input className={inputClass} value={v.transmission} onChange={(e) => update("transmission", e.target.value)} />
            </Field>
            <Field label="Drivetrain">
              <input className={inputClass} value={v.drivetrain} onChange={(e) => update("drivetrain", e.target.value)} />
            </Field>
            <Field label="Seats">
              <input type="number" className={inputClass} value={v.seats} onChange={(e) => update("seats", parseInt(e.target.value) || 2)} />
            </Field>
            <Field label="Doors">
              <input type="number" className={inputClass} value={v.doors} onChange={(e) => update("doors", parseInt(e.target.value) || 2)} />
            </Field>
            <Field label="Luggage">
              <input type="number" className={inputClass} value={v.luggage} onChange={(e) => update("luggage", parseInt(e.target.value) || 1)} />
            </Field>
          </div>

          {/* Images */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setShowImages(!showImages)}
              className="text-[10px] tracking-widest uppercase text-[#c9a96e] hover:text-[#c9a96e]/80 transition-colors text-left"
            >
              {showImages ? "− Hide" : "+ Show"} Images ({v.images.length})
            </button>
            {showImages && (
              <div className="flex flex-col gap-2">
                {v.images.map((img, i) => (
                  <div key={i} className="flex flex-col gap-2 bg-black/30 p-3 border border-white/5">
                    {/* Large preview */}
                    <div className="w-full aspect-[16/10] overflow-hidden bg-black/40 relative">
                      <img src={img.url} alt={img.alt} className="w-full h-full object-cover" style={img.position ? { objectPosition: img.position } : undefined} />
                      {img.isMain && <span className="absolute top-1 left-1 text-[8px] tracking-widest uppercase bg-[#c9a96e] text-black px-1.5 py-0.5">MAIN</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <input
                          className={`${inputClass} w-full`}
                          value={img.url}
                          onChange={(e) => {
                            const newImages = [...v.images];
                            newImages[i] = { ...img, url: e.target.value };
                            update("images", newImages);
                          }}
                        />
                      </div>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={img.isMain}
                          onChange={() => {
                            const newImages = v.images.map((im, idx) => ({ ...im, isMain: idx === i }));
                            update("images", newImages);
                          }}
                          className="accent-[#c9a96e]"
                        />
                        <span className="text-[9px] tracking-wider text-white/40">MAIN</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => update("images", v.images.filter((_, idx) => idx !== i))}
                        className="text-red-500 hover:text-red-400 text-xs px-2"
                      >
                        ✕
                      </button>
                    </div>
                    {/* Position X/Y sliders */}
                    <div className="flex flex-col gap-1.5 pl-16">
                      <div className="flex items-center gap-2">
                        <span className="text-[8px] tracking-widest uppercase text-white/30 w-12">X</span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          className="flex-1 accent-[#c9a96e] h-1"
                          value={(() => {
                            const parts = (img.position || "50% 50%").split(" ");
                            return parseInt(parts[0]) || 50;
                          })()}
                          onChange={(e) => {
                            const x = parseInt(e.target.value) || 50;
                            const parts = (img.position || "50% 50%").split(" ");
                            const y = parseInt(parts[1]) || 50;
                            const newImages = [...v.images];
                            newImages[i] = { ...img, position: `${x}% ${y}%` };
                            update("images", newImages);
                          }}
                        />
                        <span className="text-[10px] text-white/50 w-7 text-center tabular-nums">{(() => { const parts = (img.position || "50% 50%").split(" "); return parseInt(parts[0]) || 50; })()}%</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[8px] tracking-widest uppercase text-white/30 w-12">Y</span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          className="flex-1 accent-[#c9a96e] h-1"
                          value={(() => {
                            const parts = (img.position || "50% 50%").split(" ");
                            return parseInt(parts[1]) || 50;
                          })()}
                          onChange={(e) => {
                            const y = parseInt(e.target.value) || 50;
                            const parts = (img.position || "50% 50%").split(" ");
                            const x = parseInt(parts[0]) || 50;
                            const newImages = [...v.images];
                            newImages[i] = { ...img, position: `${x}% ${y}%` };
                            update("images", newImages);
                          }}
                        />
                        <span className="text-[10px] text-white/50 w-7 text-center tabular-nums">{(() => { const parts = (img.position || "50% 50%").split(" "); return parseInt(parts[1]) || 50; })()}%</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const newImages = [...v.images];
                          newImages[i] = { ...img, position: undefined };
                          update("images", newImages);
                        }}
                        className="text-[8px] tracking-wider text-white/30 hover:text-white/50 self-end"
                      >
                        RESET
                      </button>
                    </div>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => update("images", [...v.images, { url: "", alt: `${v.make} ${v.model}`, isMain: v.images.length === 0 }])}
                    className="text-[10px] tracking-widest uppercase text-white/40 hover:text-white/60 border border-white/10 hover:border-white/20 px-3 py-1.5 transition-colors"
                  >
                    + Add URL
                  </button>
                  <UploadButton
                    onUploaded={(url) => update("images", [...v.images, { url, alt: `${v.make} ${v.model}`, isMain: v.images.length === 0 }])}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Delete */}
          <div className="flex justify-end pt-2 border-t border-white/5">
            <button
              type="button"
              onClick={onDelete}
              className="text-[10px] tracking-widest uppercase text-red-500/60 hover:text-red-400 transition-colors"
            >
              Delete Vehicle
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Bookings Tab ───────────────────────────────────────────────────────

type BookingRequest = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  vehicle: string | null;
  start_date: string;
  end_date: string;
  estimate: string | null;
  message: string | null;
  sms_status: string;
  sms_error: string | null;
  created_at: string;
};

function BookingsTab() {
  const [bookings, setBookings] = useState<BookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const load = () => {
    setLoading(true);
    fetch(`/api/booking-requests`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((data) => {
        if (Array.isArray(data)) setBookings(data);
        else setErr("Réponse inattendue du serveur");
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const del = async (id: string) => {
    if (!confirm("Supprimer cette demande ?")) return;
    await fetch(`/api/booking-requests?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    load();
  };

  // SMS failed badge = the June outage pattern: request saved, SMS never
  // arrived. These are the ones the admin would otherwise never see.
  const smsFailed = bookings.filter((b) => b.sms_status === "failed").length;

  if (loading) return <div className="max-w-5xl mx-auto p-4 text-white/40 text-xs">Chargement…</div>;

  return (
    <div className="max-w-5xl mx-auto p-4 flex flex-col gap-3">
      {err && <div className="text-red-400 text-xs px-4 py-2 border border-red-400/20">{err}</div>}
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-white/30 tracking-widest uppercase">
          {bookings.length} demande{bookings.length > 1 ? "s" : ""}
          {smsFailed > 0 && <span className="text-red-400"> · {smsFailed} SMS échoué{smsFailed > 1 ? "s" : ""}</span>}
        </span>
        <button
          onClick={load}
          className="text-[10px] tracking-widest uppercase border border-white/10 hover:border-[#c9a96e]/40 text-white/60 hover:text-[#c9a96e] px-3 py-1.5 transition-colors"
        >
          Rafraîchir
        </button>
      </div>

      {bookings.length === 0 && (
        <div className="text-white/40 text-xs border border-white/10 px-4 py-8 text-center">
          Aucune demande pour le moment. Les soumissions du formulaire apparaissent ici en sécurité, même si l&apos;SMS échoue.
        </div>
      )}

      {bookings.map((b) => (
        <div key={b.id} className="border border-white/10 bg-[#0d0d0d] p-4 flex flex-col gap-2">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm text-white">{b.name}</span>
              <span className="text-[11px] text-white/50">{b.phone}{b.email ? ` · ${b.email}` : ""}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {b.sms_status === "sent" && <span className="text-[9px] tracking-widest uppercase text-green-400 border border-green-400/30 px-2 py-1">SMS OK</span>}
              {b.sms_status === "failed" && (
                <span className="text-[9px] tracking-widest uppercase text-red-400 border border-red-400/30 px-2 py-1" title={b.sms_error ?? ""}>
                  SMS échec
                </span>
              )}
              <button onClick={() => del(b.id)} className="text-[9px] tracking-widest uppercase text-white/30 hover:text-red-400 transition-colors">
                Supprimer
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-white/60">
            <span><span className="text-white/30 uppercase tracking-wider text-[9px]">Véhicule </span>{b.vehicle || "—"}</span>
            <span><span className="text-white/30 uppercase tracking-wider text-[9px]">Pickup </span>{b.start_date}</span>
            <span><span className="text-white/30 uppercase tracking-wider text-[9px]">Retour </span>{b.end_date}</span>
            {b.estimate && <span><span className="text-white/30 uppercase tracking-wider text-[9px]">Estimation </span>{b.estimate}</span>}
          </div>
          {b.message && <div className="text-[11px] text-white/60 border-t border-white/5 pt-2">{b.message}</div>}
          <div className="text-[9px] text-white/25">{new Date(b.created_at).toLocaleString("fr-CA")}</div>
        </div>
      ))}
    </div>
  );
}

// ── Suivi Turo Tab (partner cars) ─────────────────────────────────────

type TuroClickRow = {
  id: number;
  vehicle_name: string;
  partner_name: string | null;
  turo_vehicle_id: string | null;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  before_state: string;
  after_state: string | null;
  verdict: string;
  checked_at: string | null;
  detected_at: string | null;
  created_at: string;
};

const VERDICT: Record<string, { label: string; cls: string }> = {
  booked_likely: { label: "Réservé via le site", cls: "text-green-300 border-green-400/40 bg-green-500/10" },
  blocked_unsure: { label: "Bloqué sur Turo (à confirmer)", cls: "text-amber-300 border-amber-400/40 bg-amber-500/10" },
  not_booked: { label: "Pas réservé (encore libre)", cls: "text-white/50 border-white/15" },
  already_taken: { label: "Déjà pris au moment du clic", cls: "text-white/40 border-white/10" },
  pending: { label: "En attente de vérif", cls: "text-white/40 border-white/10" },
};

const STATE_FR: Record<string, string> = { free: "libre", blocked: "bloqué", partial: "en partie bloqué", unknown: "inconnu" };

function TuroTrackingTab() {
  const [rows, setRows] = useState<TuroClickRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [msg, setMsg] = useState("");

  const load = () => {
    setLoading(true);
    fetch("/api/turo-clicks")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => { if (Array.isArray(d)) setRows(d); })
      .catch((e) => setMsg(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const recheck = async () => {
    setChecking(true);
    setMsg("");
    try {
      const r = await fetch("/api/turo-clicks", { method: "POST" });
      const d = await r.json();
      setMsg(`${d.checked ?? 0} clic(s) vérifié(s) sur Turo · ${d.found ?? 0} nouvelle(s) réservation(s) détectée(s)`);
      load();
    } catch {
      setMsg("La vérification a échoué");
    } finally {
      setChecking(false);
    }
  };

  const del = async (id: number) => {
    if (!confirm("Supprimer ce clic ?")) return;
    await fetch(`/api/turo-clicks?id=${id}`, { method: "DELETE" });
    load();
  };

  const nights = (a: string, b: string) => Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / 864e5));

  // Totals per partner.
  const byPartner = new Map<string, { clicks: number; booked: number; unsure: number; days: number }>();
  for (const r of rows) {
    const k = r.partner_name?.trim() || "Sans nom";
    const t = byPartner.get(k) ?? { clicks: 0, booked: 0, unsure: 0, days: 0 };
    t.clicks++;
    if (r.verdict === "booked_likely") { t.booked++; t.days += nights(r.start_date, r.end_date); }
    if (r.verdict === "blocked_unsure") t.unsure++;
    byPartner.set(k, t);
  }
  const unknownCount = rows.filter((r) => r.before_state === "unknown" && (r.after_state ?? "unknown") === "unknown").length;

  if (loading) return <div className="max-w-5xl mx-auto p-4 text-white/40 text-xs">Chargement…</div>;

  return (
    <div className="max-w-5xl mx-auto p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[10px] text-white/30 tracking-widest uppercase">
          {rows.length} clic{rows.length > 1 ? "s" : ""} vers Turo (autos partenaires)
        </span>
        <div className="flex gap-2">
          <button onClick={recheck} disabled={checking} className="text-[10px] tracking-widest uppercase border border-[#593cfb]/60 text-white bg-[#593cfb]/20 hover:bg-[#593cfb]/40 px-3 py-1.5 transition-colors disabled:opacity-40">
            {checking ? "Vérification…" : "Vérifier Turo maintenant"}
          </button>
          <button onClick={load} className="text-[10px] tracking-widest uppercase border border-white/10 hover:border-[#c9a96e]/40 text-white/60 hover:text-[#c9a96e] px-3 py-1.5 transition-colors">
            Rafraîchir
          </button>
        </div>
      </div>
      {msg && <div className="text-[11px] text-[#c9a96e] border border-[#c9a96e]/20 px-3 py-2">{msg}</div>}

      {byPartner.size > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
          {[...byPartner.entries()].map(([name, t]) => (
            <div key={name} className="border border-white/10 bg-[#0d0d0d] p-3">
              <div className="text-sm text-white">{name}</div>
              <div className="text-[11px] text-white/60 mt-1">
                {t.clicks} clic{t.clicks > 1 ? "s" : ""} · <span className="text-green-300">{t.booked} réservé{t.booked > 1 ? "s" : ""} ({t.days} jour{t.days > 1 ? "s" : ""})</span>
                {t.unsure > 0 && <span className="text-amber-300"> · {t.unsure} à confirmer</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {rows.length > 0 && unknownCount === rows.length && (
        <div className="text-[11px] text-amber-300/80 border border-amber-400/20 px-3 py-2">
          Turo ne répond pas à la lecture des disponibilités pour l&apos;instant : les clics sont bien enregistrés, mais la détection automatique reste « inconnu ».
        </div>
      )}

      {rows.length === 0 && (
        <div className="text-white/40 text-xs border border-white/10 px-4 py-8 text-center">
          Aucun clic pour le moment. Coche « Auto partenaire » (avec le lien Turo) sur une auto dans Fleet pour commencer le suivi.
        </div>
      )}

      {rows.map((r) => {
        const v = VERDICT[r.verdict] ?? VERDICT.pending;
        return (
          <div key={r.id} className="border border-white/10 bg-[#0d0d0d] p-3 flex flex-col gap-1.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-sm text-white">{r.vehicle_name}</span>
                {r.partner_name && <span className="text-[11px] text-white/40"> · {r.partner_name}</span>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-[9px] tracking-widest uppercase border px-2 py-1 ${v.cls}`}>{v.label}</span>
                <button onClick={() => del(r.id)} className="text-[9px] tracking-widest uppercase text-white/30 hover:text-red-400">Supprimer</button>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-white/60">
              <span><span className="text-white/30 uppercase text-[9px] tracking-wider">Dates </span>{r.start_date} {r.start_time} → {r.end_date} {r.end_time} ({nights(r.start_date, r.end_date)} j)</span>
              <span><span className="text-white/30 uppercase text-[9px] tracking-wider">Turo au clic </span>{STATE_FR[r.before_state] ?? r.before_state}</span>
              <span><span className="text-white/30 uppercase text-[9px] tracking-wider">Turo maintenant </span>{r.after_state ? STATE_FR[r.after_state] ?? r.after_state : "pas encore vérifié"}</span>
            </div>
            <div className="text-[9px] text-white/25">
              Clic le {new Date(r.created_at).toLocaleString("fr-CA")}
              {r.detected_at && ` · bloqué sur Turo détecté le ${new Date(r.detected_at).toLocaleString("fr-CA")}`}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Rental status buttons (shown on each vehicle row) ────────────────
const STATUS_OPTIONS: { value: VehicleStatus; label: string; active: string }[] = [
  { value: "available", label: "Disponible", active: "bg-green-500/20 text-green-300 border-green-500/40" },
  { value: "unavailable", label: "Non dispo", active: "bg-red-500/20 text-red-300 border-red-500/40" },
  { value: "maintenance", label: "Entretien", active: "bg-amber-500/20 text-amber-300 border-amber-500/40" },
  { value: "winter", label: "⛄ Hiver", active: "bg-sky-500/20 text-sky-200 border-sky-400/40" },
];

function StatusButtons({ value, onChange }: { value: VehicleStatus; onChange: (s: VehicleStatus) => void }) {
  return (
    <div className="flex flex-shrink-0" onClick={(e) => e.stopPropagation()}>
      {STATUS_OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`text-[9px] tracking-widest uppercase px-2 py-1.5 border -ml-px first:ml-0 transition-colors ${
            value === o.value ? o.active : "border-white/10 text-white/30 hover:text-white/60"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ── Main Admin Page ────────────────────────────────────────────────────
export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(true);
  const [loginError, setLoginError] = useState("");
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"fleet" | "bookings" | "turo">("fleet");

  // Load vehicles from live API on auth
  useEffect(() => {
    if (authed) {
      fetch('/api/vehicles')
        .then(r => r.json())
        .then(data => {
          if (Array.isArray(data) && data.length > 0) setVehicles(JSON.parse(JSON.stringify(data)));
          else setVehicles(JSON.parse(JSON.stringify(staticVehicles)));
        })
        .catch(() => setVehicles(JSON.parse(JSON.stringify(staticVehicles))));
    }
  }, [authed]);

  // Restore an existing session (httpOnly cookie) on load.
  useEffect(() => {
    fetch("/api/admin/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => { if (d?.authed) setAuthed(true); })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  const handleLogin = async () => {
    setLoginError("");
    try {
      const res = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        setPassword("");
        setAuthed(true);
      } else if (res.status === 503) {
        setLoginError("ADMIN_PASSWORD n'est pas configuré sur Vercel.");
      } else {
        setLoginError("Mot de passe incorrect");
      }
    } catch {
      setLoginError("Erreur réseau");
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/session", { method: "DELETE" }).catch(() => {});
    setAuthed(false);
  };

  const updateVehicle = (index: number, v: Vehicle) => {
    const next = [...vehicles];
    next[index] = v;
    setVehicles(next);
  };

  const deleteVehicle = (index: number) => {
    if (!confirm(`Delete ${vehicles[index].make} ${vehicles[index].model}?`)) return;
    setVehicles(vehicles.filter((_, i) => i !== index));
  };

  const addVehicle = () => {
    const newId = String(Math.max(0, ...vehicles.map((v) => parseInt(v.id))) + 1);
    const newVehicle: Vehicle = {
      id: newId,
      slug: `new-vehicle-${newId}`,
      make: "New",
      model: "Vehicle",
      year: 2024,
      category: "EXOTIC",
      bodyStyle: "COUPE",
      tagline: "",
      description: "",
      dailyRate: 500,
      weekendRate: 550,
      weeklyRate: 450,
      securityDeposit: 1000,
      horsepower: 0,
      engine: "",
      zeroToSixty: "",
      topSpeed: "",
      transmission: "Automatic",
      drivetrain: "AWD",
      seats: 2,
      doors: 2,
      luggage: 1,
      convertible: false,
      available: true,
      featured: false,
      premierVerified: true,
      instantConfirm: true,
      displayOrder: Math.max(0, ...vehicles.map((v) => v.displayOrder)) + 1,
      images: [],
      badges: [{ name: "verified", label: "Verified", icon: "shield-check" }],
    };
    setVehicles([...vehicles, newVehicle]);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveMsg(null);
    // Fix: regenerate placeholder slugs (new-vehicle-XX) from the actual make/model
    const fixedVehicles = vehicles.map((v) =>
      /^new-vehicle-\d+$/.test(v.slug) && v.make && v.model && `${v.make} ${v.model}`.trim() !== "New Vehicle"
        ? { ...v, slug: slugify(`${v.make} ${v.model}`) }
        : v
    );
    setVehicles(fixedVehicles);
    try {
      const res = await fetch("/api/admin/save-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicles: fixedVehicles, faqs: [], reviews: [] }),
      });
      const data = await res.json();
      if (res.status === 401) {
        setSaveMsg("Session expirée : reconnecte-toi puis sauvegarde à nouveau.");
        setAuthed(false);
      } else if (data.success) {
        setSaveMsg(`Saved! Changes live instantly (commit ${data.commit.slice(0, 7)}).`);
      } else {
        setSaveMsg(`Error: ${data.error || "Unknown"}`);
      }
    } catch (err) {
      setSaveMsg(`Error: ${(err as Error).message}`);
    }
    setSaving(false);
  };

  const filtered = vehicles.filter((v) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return v.make.toLowerCase().includes(q) || v.model.toLowerCase().includes(q) || v.category.toLowerCase().includes(q);
  });

  // Login screen
  if (!authed && checking) {
    return <div className="min-h-screen bg-black" />;
  }

  if (!authed) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <div className="flex flex-col gap-4 w-full max-w-xs">
          <h1 className="text-[10px] tracking-[0.3em] uppercase text-[#c9a96e] text-center">Admin Dashboard</h1>
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
            className="bg-[#111] border border-white/10 focus:border-[#c9a96e]/50 outline-none px-4 py-3 text-white text-sm text-center tracking-widest"
            autoFocus
          />
          <button
            onClick={handleLogin}
            className="bg-[#c9a96e] text-black text-xs tracking-widest uppercase font-medium py-3 hover:bg-[#c9a96e]/80 transition-colors"
          >
            Enter
          </button>
          {loginError && <p className="text-xs text-red-400 text-center">{loginError}</p>}
        </div>
      </div>
    );
  }

  // Dashboard
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* Top bar */}
      <div className="sticky top-0 z-50 bg-[#0d0d0d] border-b border-white/10 px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-[10px] tracking-[0.3em] uppercase text-[#c9a96e]">Fleet Admin</h1>
          {/* Tab switcher: Fleet / Bookings */}
          <div className="flex border border-white/10">
            <button
              onClick={() => setTab("fleet")}
              className={`text-[10px] tracking-widest uppercase px-3 py-1.5 transition-colors ${tab === "fleet" ? "bg-[#c9a96e] text-black font-medium" : "text-white/50 hover:text-[#c9a96e]"}`}
            >
              Fleet
            </button>
            <button
              onClick={() => setTab("bookings")}
              className={`text-[10px] tracking-widest uppercase px-3 py-1.5 transition-colors ${tab === "bookings" ? "bg-[#c9a96e] text-black font-medium" : "text-white/50 hover:text-[#c9a96e]"}`}
            >
              Bookings
            </button>
            <button
              onClick={() => setTab("turo")}
              className={`text-[10px] tracking-widest uppercase px-3 py-1.5 transition-colors ${tab === "turo" ? "bg-[#c9a96e] text-black font-medium" : "text-white/50 hover:text-[#c9a96e]"}`}
            >
              Suivi Turo
            </button>
          </div>
          <button
            onClick={handleLogout}
            className="text-[10px] tracking-widest uppercase text-white/40 hover:text-[#c9a96e] px-2 py-1.5 transition-colors"
          >
            Logout
          </button>
        </div>
        {tab === "fleet" && (
          <div className="flex items-center gap-3">
            <input
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-[#111] border border-white/10 focus:border-[#c9a96e]/50 outline-none px-3 py-1.5 text-white text-xs w-32 sm:w-48"
            />
            <button
              onClick={addVehicle}
              className="text-[10px] tracking-widest uppercase border border-white/10 hover:border-[#c9a96e]/40 text-white/60 hover:text-[#c9a96e] px-3 py-1.5 transition-colors"
            >
              + Add
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-[#c9a96e] text-black text-[10px] tracking-widest uppercase font-medium px-4 py-1.5 hover:bg-[#c9a96e]/80 transition-colors disabled:opacity-40"
            >
              {saving ? "Saving..." : "Save All"}
            </button>
          </div>
        )}
      </div>

      {/* Save message */}
      {saveMsg && (
        <div className="px-4 py-2 bg-[#c9a96e]/10 border-b border-[#c9a96e]/20">
          <p className="text-[10px] tracking-wider text-[#c9a96e]">{saveMsg}</p>
        </div>
      )}

      {/* Bookings tab */}
      {tab === "bookings" ? (
        <BookingsTab />
      ) : tab === "turo" ? (
        <TuroTrackingTab />
      ) : (
        <div className="max-w-5xl mx-auto p-4 flex flex-col gap-2">
          {filtered.map((v) => {
            const originalIndex = vehicles.indexOf(v);
            return (
              <VehicleCard
                key={v.id}
                vehicle={v}
                onChange={(nv) => updateVehicle(originalIndex, nv)}
                onDelete={() => deleteVehicle(originalIndex)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}