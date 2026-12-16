"use client";

import { useState, useEffect } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { isBookable, isPartnerCar, isTuroOnly, turoLink, vehicleStatus, STATUS_LABEL, STATUS_SHORT, type Vehicle } from "@/lib/data";
import BookingModal from "./BookingModal";
import TuroBookButton from "./TuroBookButton";
import UnavailableRibbon from "./UnavailableRibbon";

export default function VehicleCard({ vehicle, index = 0 }: { vehicle: Vehicle; index?: number }) {
  const [bookingOpen, setBookingOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const bookable = isBookable(vehicle);
  const turoOnly = isTuroOnly(vehicle);
  const partner = isPartnerCar(vehicle);
  // Start with animations DISABLED so SSR renders fully visible cards.
  // After mount we check the device: desktop hover → enable scroll-reveal;
  // touch / reduced-motion → keep static (iOS freezes rAF during momentum
  // scroll, which made whileInView cards flash or stay stuck at opacity:0).
  const [canAnimate, setCanAnimate] = useState(false);
  useEffect(() => {
    const isDesktopHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    setCanAnimate(isDesktopHover && !prefersReducedMotion);
  }, [prefersReducedMotion]);

  const images = vehicle.images.length > 0 ? vehicle.images : [{ url: "/placeholder-car.jpg", alt: `${vehicle.make} ${vehicle.model}`, isMain: true }];

  const articleProps = canAnimate
    ? {
        initial: { opacity: 0, y: 20 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: "-40px" } as const,
        transition: { duration: 0.5, ease: "easeOut" as const, delay: Math.min(index * 0.04, 0.2) },
      }
    : {};

  return (
    <>
      <motion.article
        key={vehicle.id}
        className="group bg-graphite border border-graphite hover:border-silver/20 overflow-hidden"
        style={canAnimate ? { willChange: "transform, opacity", backfaceVisibility: "hidden" } : undefined}
        {...articleProps}
      >
        {/* Image - links to detail page */}
        <Link href={`/fleet/${vehicle.slug}`} className="block relative aspect-[16/10] overflow-hidden">
          <img
            src={images[0]?.url || "/placeholder-car.jpg"}
            alt={`${vehicle.make} ${vehicle.model}`}
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            style={{ objectPosition: images[0]?.position || "center" }}
          />
          {vehicle.premierVerified && (
            <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm px-2.5 py-1.5 flex items-center gap-1.5 z-10">
              <img src="/turo-logo.png" alt="Turo" width="44" height="16" className="h-4 w-auto" />
              <span className="text-[9px] font-bold uppercase tracking-widest text-obsidian">Verified</span>
            </div>
          )}
          <UnavailableRibbon status={vehicleStatus(vehicle)} />
        </Link>

        {/* Content */}
        <div className="p-3 sm:p-4 md:p-5">
          <h3 className="font-display font-bold text-sm sm:text-lg md:text-xl tracking-[-0.02em] text-warm-white mb-3 sm:mb-4">
            {vehicle.make.toUpperCase()} {vehicle.model.toUpperCase()}
          </h3>

          <div className="grid grid-cols-2 gap-x-2 sm:gap-x-4 gap-y-2 sm:gap-y-3 mb-4 sm:mb-5 text-[11px] sm:text-sm">
            <div>
              <div className="text-[10px] sm:text-xs text-silver mb-0.5 tracking-wider uppercase">Power</div>
              <div className="text-warm-white">{vehicle.horsepower} BHP</div>
            </div>
            <div>
              <div className="text-[10px] sm:text-xs text-silver mb-0.5 tracking-wider uppercase">Engine</div>
              <div className="text-warm-white">{vehicle.engine}</div>
            </div>
            <div>
              <div className="text-[10px] sm:text-xs text-silver mb-0.5 tracking-wider uppercase">Transmission</div>
              <div className="text-warm-white">{vehicle.transmission}</div>
            </div>
            <div>
              <div className="text-[10px] sm:text-xs text-silver mb-0.5 tracking-wider uppercase">Daily</div>
              <div className="text-champagne font-display font-bold text-sm sm:text-lg">${vehicle.dailyRate.toLocaleString()}</div>
            </div>
          </div>

          <div className="flex gap-2">
            {bookable && partner ? (
              <TuroBookButton
                vehicleId={vehicle.id}
                vehicleName={`${vehicle.make} ${vehicle.model}`}
                turoUrl={turoLink(vehicle)!}
                className="btn-gold-3d flex-1 py-2 sm:py-2.5 text-center text-[10px] sm:text-xs font-body font-bold tracking-[0.08em] sm:tracking-[0.1em]"
              />
            ) : bookable && turoOnly ? (
              <a
                href={turoLink(vehicle)!}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-gold-3d flex-1 py-2 sm:py-2.5 text-center text-[10px] sm:text-xs font-body font-bold tracking-[0.08em] sm:tracking-[0.1em]"
              >
                BOOK ON TURO
              </a>
            ) : bookable ? (
              <button
                onClick={() => setBookingOpen(true)}
                className="btn-gold-3d flex-1 py-2 sm:py-2.5 text-center text-[10px] sm:text-xs font-body font-bold tracking-[0.08em] sm:tracking-[0.1em]"
              >
                BOOK
              </button>
            ) : (
              <button
                disabled
                className="flex-1 py-2 sm:py-2.5 text-center text-[10px] sm:text-xs font-body font-bold tracking-[0.08em] sm:tracking-[0.1em] border border-silver/20 text-silver/60 cursor-not-allowed"
              >
                {STATUS_SHORT[vehicleStatus(vehicle)].toUpperCase()}
              </button>
            )}
            <Link
              href={`/fleet/${vehicle.slug}`}
              className="btn-spec-silver flex-1 py-2 sm:py-2.5 text-center text-[10px] sm:text-xs font-body font-bold tracking-[0.08em] sm:tracking-[0.1em]"
            >
              SPECS →
            </Link>
          </div>
        </div>
      </motion.article>

      <BookingModal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        vehicleName={`${vehicle.make} ${vehicle.model}`}
        vehicleId={vehicle.id}
      />
    </>
  );
}