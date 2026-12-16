"use client";

import { useState } from "react";
import BookingModal from "./BookingModal";
import TuroBookButton from "./TuroBookButton";
import { isBookable, vehicleStatus, STATUS_LABEL, type VehicleStatus } from "@/lib/data";

export default function BookButton({
  vehicleName,
  vehicleId,
  status,
  turoUrl,
  turoOnly,
  partnerCar,
}: {
  vehicleName: string;
  vehicleId?: string;
  status?: VehicleStatus;
  /** Safe Turo link (already checked). */
  turoUrl?: string | null;
  /** Send people to Turo instead of opening our booking form. */
  turoOnly?: boolean;
  /** Partner car: Turo through the tracked date popup. */
  partnerCar?: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (vehicleStatus({ status }) === "winter") {
    return (
      <div
        role="status"
        className="flex-1 flex items-center gap-3 px-4 py-3 border border-sky-300/40 bg-sky-400/10 text-sky-100"
      >
        <span className="text-3xl leading-none" aria-hidden="true">⛄</span>
        <span>
          <span className="block font-display tracking-[0.12em] uppercase text-sm">
            {STATUS_LABEL.winter}
          </span>
          <span className="block text-xs text-sky-100/70">Unavailable for winter</span>
        </span>
      </div>
    );
  }

  if (!isBookable({ status })) {
    return (
      <button
        disabled
        className="flex-1 py-4 text-center font-display tracking-[0.15em] border border-silver/20 text-silver/60 cursor-not-allowed"
      >
        {STATUS_LABEL[vehicleStatus({ status })].toUpperCase()}
      </button>
    );
  }

  if (partnerCar && turoUrl && vehicleId) {
    return (
      <TuroBookButton
        vehicleId={vehicleId}
        vehicleName={vehicleName}
        turoUrl={turoUrl}
        className="btn-gold-3d flex-1 py-4 text-center font-display tracking-[0.15em]"
      />
    );
  }

  if (turoOnly && turoUrl) {
    return (
      <a
        href={turoUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-gold-3d flex-1 py-4 text-center font-display tracking-[0.15em]"
      >
        BOOK ON TURO
      </a>
    );
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="btn-gold-3d flex-1 py-4 text-center font-display tracking-[0.15em]"
      >
        BOOK THIS VEHICLE
      </button>
      <BookingModal
        open={open}
        onClose={() => setOpen(false)}
        vehicleName={vehicleName}
        vehicleId={vehicleId}
      />
    </>
  );
}