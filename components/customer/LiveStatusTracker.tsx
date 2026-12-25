"use client";

import React, { useMemo, useState } from "react";
import {
  Car,
  Check,
  Clock,
  Loader2,
  Radio,
  Search,
  SlidersHorizontal,
  Sparkles,
  Wrench,
} from "lucide-react";
import {
  BAY_STAGES,
  BayStage,
  JobCard,
  SERVICE_TIERS,
  ServiceTierId,
  buildStageStatusMessage,
  formatInr,
  formatTo12Hour,
} from "@/data/mockData";
import { isSupabaseConfigured, supabase } from "@/lib/supabaseClient";

interface LiveStatusTrackerProps {
  jobCards: JobCard[];
  realtimeConnected: boolean;
}

function normalizePlate(value: string): string {
  return value.replace(/[^A-Z0-9]/gi, "").toUpperCase();
}

function normalizeStage(raw?: string): BayStage {
  if (!raw) return "checked_in";
  if (raw === "washing") return "washing_completed";
  if (
    raw === "checked_in" ||
    raw === "washing_completed" ||
    raw === "polishing" ||
    raw === "qc" ||
    raw === "ready"
  ) {
    return raw;
  }
  return "checked_in";
}

interface RawBookingRecord {
  id: string;
  job_code?: string;
  plate?: string;
  vehicle_plate?: string;
  vehicle_name?: string;
  customer_name?: string;
  bay_number?: string;
  stage?: string;
  base_service?: ServiceTierId;
  addons?: string[] | null;
  technician?: string;
  elapsed_minutes?: number;
  total_amount?: number;
  advance_paid?: number;
  balance_due?: number;
  payment_status?: string;
  slot_time?: string;
  status_message?: string | null;
  status_updated_at?: string | null;
  image_url?: string | null;
  after_image_url?: string | null;
  ai_notes?: {
    statusMessage?: string;
    statusUpdatedAt?: string;
    afterImageUrl?: string;
  } | null;
  created_at?: string;
}

export default function LiveStatusTracker({
  jobCards,
  realtimeConnected,
}: LiveStatusTrackerProps) {
  const [plateInput, setPlateInput] = useState<string>("");
  const [submittedPlate, setSubmittedPlate] = useState<string>("");
  const [queriedJob, setQueriedJob] = useState<JobCard | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [sliderPos, setSliderPos] = useState<number>(52);

  const normalizedQuery = normalizePlate(submittedPlate);

  // Keep matched job synced live with Realtime updates in `jobCards`
  const activeJob = useMemo(() => {
    if (!normalizedQuery) return null;
    const liveMatch = jobCards.find(
      (c) => normalizePlate(c.plate) === normalizedQuery
    );
    if (liveMatch) return liveMatch;
    if (queriedJob && normalizePlate(queriedJob.plate) === normalizedQuery) {
      return queriedJob;
    }
    return null;
  }, [jobCards, normalizedQuery, queriedJob]);

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizePlate(plateInput);
    if (!cleaned) return;

    setSubmittedPlate(plateInput.trim());
    setIsSearching(true);
    setQueriedJob(null);

    if (supabase && isSupabaseConfigured) {
      // Query Supabase `bookings` by `vehicle_plate` (with fallback to `plate` if table uses `plate`)
      const { data: rowsByVehiclePlate, error: vpErr } = await supabase
        .from("bookings")
        .select("*")
        .order("created_at", { ascending: false });

      if (!vpErr && rowsByVehiclePlate) {
        const match = (rowsByVehiclePlate as RawBookingRecord[]).find((row) => {
          const candidate = row.vehicle_plate || row.plate || "";
          return normalizePlate(candidate) === cleaned;
        });

        if (match) {
          const stage = normalizeStage(match.stage);
          const tech = match.technician || "Karthik Subramanian";
          const updatedAt = formatTo12Hour(
            match.status_updated_at ||
              match.ai_notes?.statusUpdatedAt ||
              (match.created_at ? new Date(match.created_at) : new Date())
          );
          const statusMessage =
            match.status_message ||
            match.ai_notes?.statusMessage ||
            buildStageStatusMessage(stage, tech, updatedAt);

          setQueriedJob({
            id: match.job_code || match.id.slice(0, 8).toUpperCase(),
            supabaseId: match.id,
            plate: match.vehicle_plate || match.plate || plateInput.toUpperCase(),
            vehicleName: match.vehicle_name || "Customer Vehicle",
            customerName: match.customer_name || "Guest",
            bayNumber: match.bay_number || "BAY 01",
            stage,
            tierId: match.base_service || "basic",
            addonIds: Array.isArray(match.addons) ? match.addons : [],
            technician: tech,
            elapsedMinutes: match.elapsed_minutes ?? 1,
            totalInr: match.total_amount ?? 0,
            advancePaid: match.advance_paid ?? 1000,
            balanceDue: match.balance_due ?? 0,
            paymentStatus:
              match.payment_status?.toLowerCase() === "paid" ||
              match.payment_status?.toLowerCase() === "paid_full"
                ? "Paid"
                : "advance_paid",
            slotLabel: formatTo12Hour(match.slot_time),
            statusMessage,
            statusUpdatedAt: updatedAt,
            beforeImageUrl: match.image_url || "/samples/swift.png",
            afterImageUrl:
              match.after_image_url || match.ai_notes?.afterImageUrl || null,
          });
        }
      }
    }

    setIsSearching(false);
  };

  const currentStageIdx = activeJob
    ? Math.max(
        0,
        BAY_STAGES.findIndex((s) => s.id === activeJob.stage)
      )
    : 0;

  const activeTier = activeJob
    ? SERVICE_TIERS.find((t) => t.id === activeJob.tierId)
    : null;

  return (
    <section
      id="live-tracker"
      className="w-full overflow-x-hidden border-t border-[#2A2E35]/70 bg-transparent py-24"
    >
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12">
        {/* Section Header */}
        <div className="mb-10 flex flex-col justify-between gap-6 border-b border-[#2A2E35]/70 pb-8 lg:flex-row lg:items-end">
          <div className="drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
            <div className="inline-flex items-center gap-2.5">
              <Radio className="h-3.5 w-3.5 text-[#C8A97E]" />
              <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
                04 // LIVE SERVICE STATUS TRACKER
              </span>
            </div>
            <h2 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#F5F5F7] sm:text-5xl">
              TRACK YOUR VEHICLE BY NUMBER PLATE
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#E2E8F0]">
              Enter your Car Number Plate (e.g., TN-07-CM-4821) to fetch your
              live bay progress and real-time updates straight from our
              technicians.
            </p>
          </div>

          <div className="border border-[#2A2E35]/80 bg-[#14171D]/65 px-3.5 py-2.5 font-mono text-[10px] tracking-wider uppercase backdrop-blur-md">
            {realtimeConnected ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                SUPABASE REALTIME ACTIVE
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#C8A97E]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#C8A97E]" />
                PLATE LOOKUP READY
              </span>
            )}
          </div>
        </div>

        {/* Dedicated Car Number Plate Lookup Bar */}
        <form
          onSubmit={handleTrackSubmit}
          className="mb-8 flex flex-col gap-3 border border-[#2A2E35]/80 bg-[#14171D]/65 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:p-5"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#C8A97E]" />
            <input
              type="text"
              value={plateInput}
              onChange={(e) => setPlateInput(e.target.value.toUpperCase())}
              placeholder="Enter Car Number Plate (e.g., TN-07-CM-4821)"
              aria-label="Car Number Plate"
              className="w-full border border-[#2A2E35] bg-[#0B0D10] py-3.5 pr-4 pl-11 font-mono text-sm tracking-widest text-[#F5F5F7] uppercase outline-none focus:border-[#C8A97E]"
            />
          </div>
          <button
            type="submit"
            disabled={isSearching || !plateInput.trim()}
            className="inline-flex cursor-pointer items-center justify-center gap-2 border border-[#C8A97E] bg-[#C8A97E] px-7 py-3.5 text-xs font-bold tracking-[0.16em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSearching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Checking Bay...</span>
              </>
            ) : (
              <span>Track Live Status</span>
            )}
          </button>
        </form>

        {/* Results Area */}
        {!normalizedQuery ? (
          <div className="flex flex-col items-center justify-center border border-dashed border-[#2A2E35]/80 bg-[#14171D]/65 px-6 py-14 text-center backdrop-blur-md">
            <div className="flex h-12 w-12 items-center justify-center border border-[#C8A97E]/50 bg-[#0B0D10]/75 text-[#C8A97E]">
              <Car className="h-5 w-5" />
            </div>
            <h3 className="mt-4 font-display text-2xl font-bold tracking-wide text-[#F5F5F7]">
              ENTER YOUR CAR NUMBER PLATE
            </h3>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#E2E8F0]">
              Type your registration plate above (spaces and hyphens are
              optional) to view live progress across all 5 detailing stages.
            </p>
          </div>
        ) : !activeJob ? (
          <div className="border border-[#2A2E35]/80 bg-[#14171D]/65 p-8 text-center backdrop-blur-md">
            <span className="font-mono text-xs tracking-widest text-[#C8A97E] uppercase">
              {submittedPlate}
            </span>
            <h3 className="mt-2 font-display text-2xl font-bold text-[#F5F5F7]">
              NO ACTIVE BOOKING FOUND FOR THIS PLATE
            </h3>
            <p className="mt-1.5 text-xs text-[#E2E8F0]">
              Double-check your registration plate or complete a slot booking
              above to activate live bay tracking.
            </p>
          </div>
        ) : (
          <div className="border border-[#C8A97E]/50 bg-[#14171D]/65 p-6 backdrop-blur-md sm:p-8">
            {/* Top Vehicle & Bay Header */}
            <div className="flex flex-col justify-between gap-4 border-b border-[#2A2E35] pb-6 md:flex-row md:items-center">
              <div className="flex flex-wrap items-center gap-4">
                <span className="border border-[#C8A97E] bg-[#0B0D10] px-3.5 py-2 font-mono text-sm font-bold tracking-widest text-[#C8A97E]">
                  {activeJob.plate}
                </span>
                <div>
                  <h3 className="font-display text-2xl font-bold tracking-wide text-[#F5F5F7] sm:text-3xl">
                    {activeJob.vehicleName}
                  </h3>
                  <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
                    <span>{activeJob.customerName}</span>
                    <span className="text-[#2A2E35]">•</span>
                    <span className="text-[#C8A97E]">{activeTier?.name}</span>
                    <span className="text-[#2A2E35]">•</span>
                    <span className="font-mono">{activeJob.bayNumber}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="border border-[#2A2E35] bg-[#0B0D10] px-3.5 py-2">
                  <span className="block font-mono text-[9px] text-[#94A3B8] uppercase">
                    Slot Time
                  </span>
                  <span className="font-mono font-semibold text-[#F5F5F7]">
                    {formatTo12Hour(activeJob.slotLabel)}
                  </span>
                </div>
                <div className="border border-[#2A2E35] bg-[#0B0D10] px-3.5 py-2">
                  <span className="block font-mono text-[9px] text-[#94A3B8] uppercase">
                    Balance Due
                  </span>
                  <span className="font-mono font-semibold text-[#C8A97E]">
                    {activeJob.paymentStatus === "Paid" ||
                    activeJob.balanceDue <= 0
                      ? "PAID IN FULL"
                      : formatInr(activeJob.balanceDue)}
                  </span>
                </div>
              </div>
            </div>

            {/* 5-Stage Horizontal Obsidian & Gold Stepper */}
            <div className="my-8">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-5 md:gap-0">
                {BAY_STAGES.map((stage, idx) => {
                  const isCompleted = idx < currentStageIdx;
                  const isCurrent = idx === currentStageIdx;

                  return (
                    <div
                      key={stage.id}
                      className="relative flex items-start gap-3 md:flex-col md:items-center md:text-center"
                    >
                      {/* Connector Line (Desktop) */}
                      {idx < BAY_STAGES.length - 1 && (
                        <div
                          className={`hidden md:block absolute top-5 left-1/2 h-[1px] w-full ${
                            idx < currentStageIdx
                              ? "bg-[#C8A97E]"
                              : "bg-[#2A2E35]"
                          }`}
                        />
                      )}

                      {/* Node Circle */}
                      <div
                        className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center border font-mono text-xs font-bold transition-all ${
                          isCurrent
                            ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10] shadow-[0_0_20px_rgba(200,169,126,0.45)]"
                            : isCompleted
                              ? "border-[#C8A97E] bg-[#0B0D10] text-[#C8A97E]"
                              : "border-[#2A2E35] bg-[#0B0D10] text-[#94A3B8]"
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <span>0{idx + 1}</span>
                        )}
                      </div>

                      {/* Stage Labels */}
                      <div className="md:mt-3 md:px-2">
                        <div
                          className={`text-xs font-bold tracking-wide uppercase ${
                            isCurrent
                              ? "text-[#C8A97E]"
                              : isCompleted
                                ? "text-[#F5F5F7]"
                                : "text-[#94A3B8]"
                          }`}
                        >
                          {stage.label}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#94A3B8]">
                          {stage.shortDesc}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Latest Live Update Message Banner */}
            <div className="flex flex-col justify-between gap-4 border border-[#2A2E35] bg-[#0B0D10] p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#C8A97E]/50 bg-[#14171D] text-[#C8A97E]">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-mono text-[10px] tracking-[0.18em] text-[#C8A97E] uppercase">
                    Latest Live Bay Update
                  </div>
                  <p className="mt-1 text-sm font-medium text-[#F5F5F7]">
                    {activeJob.statusMessage}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-4 border-t border-[#2A2E35] pt-3 font-mono text-[11px] text-[#94A3B8] sm:border-t-0 sm:pt-0">
                <span className="inline-flex items-center gap-1.5">
                  <Wrench className="h-3.5 w-3.5 text-[#C8A97E]" />
                  {activeJob.technician}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#C8A97E]">
                  <Clock className="h-3.5 w-3.5" />
                  {formatTo12Hour(activeJob.statusUpdatedAt)}
                </span>
              </div>
            </div>

            {/* Before (Dirty) vs. After (Clean) Comparison Slider */}
            {activeJob.afterImageUrl && (
              <div className="mt-6 border border-[#2A2E35] bg-[#0B0D10] p-4 sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    <span>Before &amp; After Studio Proof</span>
                  </div>
                  <span className="font-mono text-[10px] text-[#94A3B8]">
                    Drag slider to compare intake vs. completion
                  </span>
                </div>

                <div className="relative aspect-video w-full overflow-hidden border border-[#2A2E35] bg-[#14171D] select-none">
                  {/* After (Clean) Base Layer */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeJob.afterImageUrl}
                    alt={`${activeJob.plate} After Detailing`}
                    className="absolute inset-0 h-full w-full object-cover"
                  />

                  {/* Before (Dirty) Clipped Overlay */}
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeJob.beforeImageUrl || "/samples/swift.png"}
                      alt={`${activeJob.plate} Before Intake`}
                      className="h-full w-full object-cover brightness-90 contrast-105"
                    />
                  </div>

                  {/* Gold Vertical Split Line & Handle */}
                  <div
                    className="pointer-events-none absolute inset-y-0 z-10 w-[2px] bg-[#C8A97E] shadow-[0_0_16px_rgba(200,169,126,0.9)]"
                    style={{ left: `${sliderPos}%` }}
                  >
                    <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-[#C8A97E] bg-[#0B0D10]/95 font-mono text-[10px] font-bold text-[#C8A97E] shadow-xl">
                      ⇄
                    </div>
                  </div>

                  {/* Labels */}
                  <span className="pointer-events-none absolute top-3 left-3 z-10 border border-[#2A2E35] bg-[#0B0D10]/85 px-2.5 py-1 font-mono text-[9px] font-bold tracking-wider text-[#F5F5F7] uppercase">
                    Before · Intake Dirty
                  </span>
                  <span className="pointer-events-none absolute top-3 right-3 z-10 border border-[#C8A97E]/70 bg-[#0B0D10]/85 px-2.5 py-1 font-mono text-[9px] font-bold tracking-wider text-[#C8A97E] uppercase">
                    After · Studio Ready
                  </span>

                  {/* Interactive Range Control */}
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sliderPos}
                    onChange={(e) => setSliderPos(Number(e.target.value))}
                    aria-label="Before and After comparison slider"
                    className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
