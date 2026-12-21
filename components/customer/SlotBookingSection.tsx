"use client";

import React, { useRef, useState } from "react";
import {
  Calendar,
  Car,
  Clock,
  CreditCard,
  ShieldCheck,
  Sparkles,
  Upload,
  User,
} from "lucide-react";
import {
  ADD_ONS,
  BOOKING_ADVANCE_INR,
  DirtSeverity,
  SERVICE_TIERS,
  ServiceTierId,
  TIME_SLOTS,
  VehicleSize,
  formatInr,
  formatTo12Hour,
  formatUsdApprox,
} from "@/data/mockData";
import { uploadImageToCarScans } from "@/lib/supabaseClient";

export interface BookingDraft {
  customerName: string;
  plate: string;
  vehicleName: string;
  date: string;
  timeSlot: string;
  attachedPhotoUrl: string;
  dirtLevel: DirtSeverity;
  issues: string[];
  suggestedAddOns: string[];
}

interface SlotBookingSectionProps {
  selectedTierId: ServiceTierId;
  selectedAddonIds: string[];
  vehicleSize: VehicleSize;
  bookingDraft: BookingDraft;
  onUpdateDraft: (patch: Partial<BookingDraft>) => void;
  onOpenCheckout: () => void;
}

const DATE_OPTIONS = [
  { id: "Today", label: "Today", sub: "Dec 18" },
  { id: "Tomorrow", label: "Tomorrow", sub: "Dec 19" },
  { id: "Sat, Dec 20", label: "Saturday", sub: "Dec 20" },
];

export default function SlotBookingSection({
  selectedTierId,
  selectedAddonIds,
  vehicleSize,
  bookingDraft,
  onUpdateDraft,
  onOpenCheckout,
}: SlotBookingSectionProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const tier =
    SERVICE_TIERS.find((t) => t.id === selectedTierId) ?? SERVICE_TIERS[0];
  const addons = ADD_ONS.filter((a) => selectedAddonIds.includes(a.id));
  const basePrice = tier.pricesBySize[vehicleSize];
  const addonsSum = addons.reduce((acc, a) => acc + a.priceInr, 0);
  const totalServiceCost = basePrice + addonsSum;
  const advancePaid = Math.min(BOOKING_ADVANCE_INR, totalServiceCost);
  const remainingBalance = Math.max(0, totalServiceCost - advancePaid);

  const handleDirectPhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const localUrl = URL.createObjectURL(file);
    onUpdateDraft({ attachedPhotoUrl: localUrl });
    setUploadingPhoto(true);
    const { publicUrl } = await uploadImageToCarScans(
      file,
      "bookings",
      file.name
    );
    setUploadingPhoto(false);
    if (publicUrl) {
      onUpdateDraft({ attachedPhotoUrl: publicUrl });
    }
  };

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingDraft.plate.trim() || !bookingDraft.customerName.trim()) {
      setFormError("Please enter your name and vehicle registration plate.");
      return;
    }
    setFormError(null);
    onOpenCheckout();
  };

  return (
    <section
      id="book-slot"
      className="w-full overflow-x-hidden border-t border-[#2A2E35]/70 bg-transparent py-24"
    >
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12">
        {/* Header */}
        <div className="mb-10 border-b border-[#2A2E35]/70 pb-8 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
          <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
            03 // INSTANT BAY RESERVATION
          </span>
          <h2 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#F5F5F7] sm:text-5xl">
            SLOT BOOKING &amp; RAZORPAY / UPI CHECKOUT
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#E2E8F0]">
            Choose your date and 12-hour AM/PM slot, confirm your vehicle plate
            and car dirt photo, and pay a{" "}
            <span className="text-[#C8A97E]">₹1,000 booking advance</span> via
            UPI. Pay the remaining balance only after service completion.
          </p>
        </div>

        <form
          onSubmit={handleCheckoutSubmit}
          className="grid grid-cols-1 gap-8 lg:grid-cols-12"
        >
          {/* Left 7 Cols: Slot & Vehicle Details */}
          <div className="space-y-6 border border-[#2A2E35]/80 bg-[#14171D]/65 p-6 backdrop-blur-md sm:p-8 lg:col-span-7">
            {/* Step 1: Date */}
            <div>
              <label className="flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                <Calendar className="h-3.5 w-3.5" />
                <span>1. Select Date</span>
              </label>
              <div className="mt-3 grid grid-cols-3 gap-3">
                {DATE_OPTIONS.map((d) => {
                  const active = bookingDraft.date === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onUpdateDraft({ date: d.id })}
                      className={`cursor-pointer border px-4 py-3 text-left transition-all ${
                        active
                          ? "border-[#C8A97E] bg-[#0B0D10] text-[#F5F5F7]"
                          : "border-[#2A2E35] bg-[#0B0D10]/50 text-[#94A3B8] hover:border-[#C8A97E]/45"
                      }`}
                    >
                      <div className="text-xs font-bold">{d.label}</div>
                      <div className="font-mono text-[10px] text-[#C8A97E]">
                        {d.sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: 12-Hour AM/PM Time Slot */}
            <div>
              <label className="flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                <Clock className="h-3.5 w-3.5" />
                <span>2. Preferred Time Slot (12-Hour AM/PM)</span>
              </label>
              <div className="mt-3 flex flex-wrap gap-2">
                {TIME_SLOTS.map((slot) => {
                  const slot12 = formatTo12Hour(slot);
                  const active = formatTo12Hour(bookingDraft.timeSlot) === slot12;
                  return (
                    <button
                      key={slot12}
                      type="button"
                      onClick={() => onUpdateDraft({ timeSlot: slot12 })}
                      className={`min-h-[44px] cursor-pointer border px-3.5 py-2 font-mono text-xs transition-all ${
                        active
                          ? "border-[#C8A97E] bg-[#C8A97E] font-bold text-[#0B0D10]"
                          : "border-[#2A2E35] bg-[#0B0D10] text-[#F5F5F7] hover:border-[#C8A97E]/60"
                      }`}
                    >
                      {slot12}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 3: Vehicle & Owner Info */}
            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
              <div>
                <label className="mb-2 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-[#94A3B8] uppercase">
                  <Car className="h-3.5 w-3.5 text-[#C8A97E]" />
                  <span>Vehicle Plate</span>
                </label>
                <input
                  type="text"
                  value={bookingDraft.plate}
                  onChange={(e) =>
                    onUpdateDraft({ plate: e.target.value.toUpperCase() })
                  }
                  placeholder="TN-07-CM-4821"
                  className="w-full border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 font-mono text-sm font-semibold tracking-wider text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                />
              </div>

              <div>
                <label className="mb-2 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.18em] text-[#94A3B8] uppercase">
                  <User className="h-3.5 w-3.5 text-[#C8A97E]" />
                  <span>Owner Name</span>
                </label>
                <input
                  type="text"
                  value={bookingDraft.customerName}
                  onChange={(e) =>
                    onUpdateDraft({ customerName: e.target.value })
                  }
                  placeholder="Vikramaditya Rao"
                  className="w-full border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 text-sm text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-2 block font-mono text-[10px] tracking-[0.18em] text-[#94A3B8] uppercase">
                  Vehicle Make &amp; Model
                </label>
                <input
                  type="text"
                  value={bookingDraft.vehicleName}
                  onChange={(e) =>
                    onUpdateDraft({ vehicleName: e.target.value })
                  }
                  placeholder="Maruti Suzuki Swift / Hyundai Creta / Tata Nexon"
                  className="w-full border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 text-sm text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                />
              </div>
            </div>

            {formError && (
              <div className="border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-300">
                {formError}
              </div>
            )}
          </div>

          {/* Right 5 Cols: ₹1,000 Advance Breakdown & Attached AI Photo */}
          <div className="flex flex-col justify-between border border-[#C8A97E]/50 bg-[#14171D]/65 p-6 backdrop-blur-md sm:p-8 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between border-b border-[#2A2E35] pb-4">
                <span className="font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                  Downpayment Summary
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#94A3B8]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#C8A97E]" />
                  RAZORPAY UPI
                </span>
              </div>

              {/* Attached AI Intake Photo Preview + Quick Upload */}
              <div className="mt-4 flex items-center gap-3.5 border border-[#2A2E35] bg-[#0B0D10] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={bookingDraft.attachedPhotoUrl}
                  alt="Intake preview"
                  className="h-16 w-24 shrink-0 border border-[#2A2E35] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 font-mono text-[9px] tracking-wider text-[#C8A97E] uppercase">
                    <Sparkles className="h-3 w-3" />
                    <span>
                      {uploadingPhoto
                        ? "Uploading to car-scans..."
                        : `AI Dirt: ${bookingDraft.dirtLevel}`}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-xs font-semibold text-[#F5F5F7]">
                    {bookingDraft.vehicleName || "Vehicle Intake"}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[10px] text-[#94A3B8]">
                    {bookingDraft.issues[0] || "AI inspection attached"}
                  </div>
                </div>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleDirectPhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  title="Upload dirt photo to car-scans bucket"
                  className="cursor-pointer border border-[#2A2E35] bg-[#14171D] p-2 text-[#C8A97E] transition-colors hover:border-[#C8A97E]"
                >
                  <Upload className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Itemized Pricing Split */}
              <div className="mt-5 space-y-2.5 text-xs">
                <div className="flex justify-between text-[#94A3B8]">
                  <span>Slot Window</span>
                  <span className="font-mono text-[#F5F5F7]">
                    {bookingDraft.date} ·{" "}
                    {formatTo12Hour(bookingDraft.timeSlot)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#2A2E35] pt-2.5">
                  <span className="font-semibold text-[#F5F5F7]">
                    {tier.name}
                  </span>
                  <span className="font-mono text-[#F5F5F7]">
                    {formatInr(basePrice)}
                  </span>
                </div>
                {addons.map((addon) => (
                  <div
                    key={addon.id}
                    className="flex justify-between text-[#94A3B8]"
                  >
                    <span>+ {addon.name}</span>
                    <span className="font-mono">
                      {formatInr(addon.priceInr)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-[#2A2E35] pt-2.5 text-[#F5F5F7]">
                  <span className="font-semibold">
                    Total Package + Add-Ons
                  </span>
                  <span className="font-mono font-bold">
                    {formatInr(totalServiceCost)} (
                    {formatUsdApprox(totalServiceCost)})
                  </span>
                </div>
                <div className="flex justify-between text-[#94A3B8]">
                  <span>Remaining Balance (Pay After Service)</span>
                  <span className="font-mono text-[#F5F5F7]">
                    {formatInr(remainingBalance)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-[#C8A97E]/40 pt-5">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[10px] tracking-[0.18em] text-[#C8A97E] uppercase">
                  Booking Advance Due Now
                </span>
                <div className="text-right">
                  <span className="font-display text-4xl font-bold text-[#C8A97E]">
                    {formatInr(advancePaid)}
                  </span>
                  <span className="ml-2 font-mono text-xs text-[#94A3B8]">
                    ({formatUsdApprox(advancePaid)} USD)
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className="mt-5 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 border border-[#C8A97E] bg-[#C8A97E] py-3.5 text-xs font-bold tracking-[0.16em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93]"
              >
                <CreditCard className="h-4 w-4" />
                <span>Pay {formatInr(advancePaid)} Advance &amp; Lock Slot</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
