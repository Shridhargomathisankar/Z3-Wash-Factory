"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Wrench,
} from "lucide-react";
import {
  ADD_ONS,
  BAY_OPTIONS,
  BAY_STAGES,
  BOTTLENECK_THRESHOLD_MINS,
  BayStage,
  JobCard,
  SERVICE_TIERS,
  StaffMember,
  formatInr,
  formatTo12Hour,
  formatUsdApprox,
} from "@/data/mockData";

interface FactoryBayWorkflowProps {
  jobCards: JobCard[];
  staff: StaffMember[];
  onAdvanceStage: (jobId: string) => void;
  onAssignBay: (jobId: string, bayNumber: string) => void;
  onAssignTechnician: (jobId: string, technician: string) => void;
  onCollectBalance: (jobId: string) => void;
  onUploadCompletionPhoto: (jobId: string, file: File) => Promise<void> | void;
}

const NEXT_STAGE_LABEL: Record<BayStage, string> = {
  checked_in: "Advance Stage",
  washing_completed: "Advance Stage",
  polishing: "Advance Stage",
  qc: "Advance Stage",
  ready: "Collect Final Balance",
};

export default function FactoryBayWorkflow({
  jobCards,
  staff,
  onAdvanceStage,
  onAssignBay,
  onAssignTechnician,
  onCollectBalance,
  onUploadCompletionPhoto,
}: FactoryBayWorkflowProps) {
  const technicianNames = staff.map((s) => s.name);
  const [uploadingJobId, setUploadingJobId] = useState<string | null>(null);

  const handleCompletionFile = async (
    jobId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingJobId(jobId);
    try {
      await onUploadCompletionPhoto(jobId, file);
    } finally {
      setUploadingJobId(null);
      e.target.value = "";
    }
  };

  return (
    <section
      id="live-bays"
      className="border-t border-[#2A2E35]/80 bg-transparent py-14 sm:py-16"
    >
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12">
        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#2A2E35]/80 pb-6 md:flex-row md:items-end">
          <div>
            <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
              03 // ASSIGNED WORKS &amp; PIPELINE
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F5F5F7] sm:text-4xl">
              LIVE BAY WORKFLOW &amp; DIGITAL JOB CARDS
            </h2>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#94A3B8]">
              Reassign bays or technicians inline, advance vehicles smoothly
              across Checked In → Washing Completed → Polishing &amp; Detailing
              → Quality Control → Ready for Pickup, and collect final balance
              due in Supabase.
            </p>
          </div>
        </div>

        {/* 5-Column Pipeline */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {BAY_STAGES.map((stage, idx) => {
            const cards = jobCards.filter((j) => j.stage === stage.id);

            return (
              <div
                key={stage.id}
                className="flex flex-col border border-[#2A2E35]/80 bg-[#14171D]/75 backdrop-blur-md"
              >
                {/* Column Header */}
                <div className="flex items-center justify-between border-b border-[#2A2E35]/80 bg-[#14171D]/85 px-4 py-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[#C8A97E]">
                        0{idx + 1}
                      </span>
                      <h3 className="text-xs font-bold tracking-[0.13em] text-[#F5F5F7] uppercase">
                        {stage.label}
                      </h3>
                    </div>
                    <p className="mt-1 text-[11px] text-[#94A3B8]">
                      {stage.shortDesc}
                    </p>
                  </div>
                  <span className="flex h-7 w-7 items-center justify-center border border-[#2A2E35] bg-[#0B0D10] font-mono text-xs font-semibold text-[#C8A97E]">
                    {cards.length}
                  </span>
                </div>

                {/* Cards */}
                <div className="flex flex-1 flex-col gap-3.5 p-3.5">
                  {cards.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center border border-dashed border-[#2A2E35] px-4 py-10 text-center">
                      <span className="font-mono text-[11px] tracking-wider text-[#94A3B8]/60 uppercase">
                        Stage Clear
                      </span>
                    </div>
                  ) : (
                    cards.map((card) => {
                      const tier = SERVICE_TIERS.find(
                        (t) => t.id === card.tierId
                      );
                      const addonNames = card.addonIds
                        .map((id) => ADD_ONS.find((a) => a.id === id)?.name)
                        .filter(Boolean);
                      const isPaidFull =
                        card.paymentStatus === "Paid" || card.balanceDue <= 0;
                      const isBottleneck =
                        card.stage !== "ready" &&
                        card.elapsedMinutes > BOTTLENECK_THRESHOLD_MINS;

                      return (
                        <article
                          key={card.id}
                          className={`flex flex-col justify-between border bg-[#0B0D10]/70 p-4 backdrop-blur-sm transition-all ${
                            isBottleneck
                              ? "border-amber-500/70 shadow-[0_0_24px_-10px_rgba(245,158,11,0.35)]"
                              : "border-[#2A2E35]/80 hover:border-[#C8A97E]/60"
                          }`}
                        >
                          <div>
                            {/* Plate & 12-Hour Slot Time */}
                            <div className="flex items-center justify-between gap-2">
                              <span className="border border-[#C8A97E]/50 bg-[#14171D] px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-[#F5F5F7]">
                                {card.plate}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#C8A97E]">
                                <Clock className="h-3 w-3" />
                                {formatTo12Hour(card.slotLabel)}
                              </span>
                            </div>

                            {isBottleneck && (
                              <div className="mt-2.5 flex items-center gap-1.5 border border-amber-500/50 bg-amber-950/35 px-2.5 py-1 font-mono text-[10px] font-semibold text-amber-300 uppercase">
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                <span>
                                  Bottleneck · {card.elapsedMinutes}m (&gt;
                                  {BOTTLENECK_THRESHOLD_MINS}m)
                                </span>
                              </div>
                            )}

                            {/* Vehicle & Customer */}
                            <div className="mt-3">
                              <h4 className="text-sm font-semibold text-[#F5F5F7]">
                                {card.vehicleName}
                              </h4>
                              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                                {card.customerName} · {card.elapsedMinutes}m in
                                bay
                              </p>
                            </div>

                            {/* Package + Add-Ons + ₹1,000 Advance / Balance */}
                            <div className="mt-3 border-t border-[#2A2E35] pt-3">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-[#C8A97E]">
                                  {tier?.name}
                                </span>
                                <span className="font-mono text-[#F5F5F7]">
                                  {formatInr(card.totalInr)}{" "}
                                  <span className="text-[10px] text-[#94A3B8]">
                                    ({formatUsdApprox(card.totalInr)})
                                  </span>
                                </span>
                              </div>
                              <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-[#94A3B8]">
                                <span>
                                  Adv Paid: {formatInr(card.advancePaid)}
                                </span>
                                <span
                                  className={
                                    isPaidFull
                                      ? "text-emerald-400"
                                      : "text-[#C8A97E]"
                                  }
                                >
                                  {isPaidFull
                                    ? "PAID"
                                    : `Bal Due: ${formatInr(card.balanceDue)}`}
                                </span>
                              </div>
                              {addonNames.length > 0 && (
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  {addonNames.map((name) => (
                                    <span
                                      key={name}
                                      className="border border-[#2A2E35] bg-[#14171D] px-1.5 py-0.5 text-[10px] text-[#94A3B8]"
                                    >
                                      + {name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Interactive Bay & Technician Selectors */}
                            <div className="mt-3.5 grid grid-cols-2 gap-2 border-t border-[#2A2E35] pt-3">
                              <div>
                                <label className="mb-1 block font-mono text-[9px] text-[#94A3B8] uppercase">
                                  Assigned Bay
                                </label>
                                <select
                                  aria-label={`Assign bay for ${card.plate}`}
                                  value={card.bayNumber}
                                  onChange={(e) =>
                                    onAssignBay(card.id, e.target.value)
                                  }
                                  className="w-full border border-[#2A2E35] bg-[#14171D] px-2 py-1.5 font-mono text-[10px] font-semibold text-[#C8A97E] outline-none focus:border-[#C8A97E]"
                                >
                                  {BAY_OPTIONS.map((bay) => (
                                    <option key={bay} value={bay}>
                                      {bay}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="mb-1 flex items-center gap-1 font-mono text-[9px] text-[#94A3B8] uppercase">
                                  <Wrench className="h-2.5 w-2.5 text-[#C8A97E]" />
                                  Technician
                                </label>
                                <select
                                  aria-label={`Assign technician for ${card.plate}`}
                                  value={card.technician}
                                  onChange={(e) =>
                                    onAssignTechnician(card.id, e.target.value)
                                  }
                                  className="w-full truncate border border-[#2A2E35] bg-[#14171D] px-2 py-1.5 text-[10px] text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                                >
                                  {technicianNames.map((name) => (
                                    <option key={name} value={name}>
                                      {name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </div>

                          {/* Optional Completion ("After") Photo Upload on QC / Ready */}
                          {(card.stage === "qc" || card.stage === "ready") && (
                            <div className="mt-3 border-t border-[#2A2E35] pt-3">
                              <label className="flex w-full cursor-pointer items-center justify-center gap-2 border border-dashed border-[#2A2E35] bg-[#14171D]/80 px-2.5 py-2 font-mono text-[10px] tracking-wider text-[#C8A97E] uppercase transition-colors hover:border-[#C8A97E]">
                                {uploadingJobId === card.id ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    <span>Uploading After Photo...</span>
                                  </>
                                ) : (
                                  <>
                                    <Camera className="h-3.5 w-3.5" />
                                    <span>
                                      {card.afterImageUrl
                                        ? "After Proof Attached (Replace)"
                                        : "Upload Completion Photo (After)"}
                                    </span>
                                  </>
                                )}
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) =>
                                    handleCompletionFile(card.id, e)
                                  }
                                  className="hidden"
                                />
                              </label>
                            </div>
                          )}

                          {/* Advance Stage / Collect Final Balance */}
                          <div className="mt-3.5">
                            {card.stage === "ready" ? (
                              isPaidFull ? (
                                <div className="flex w-full items-center justify-center gap-2 border border-emerald-500/40 bg-emerald-950/30 py-2 text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>Paid · Ready for Handover</span>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onCollectBalance(card.id)}
                                  className="flex w-full cursor-pointer items-center justify-center gap-2 border border-[#C8A97E] bg-[#C8A97E] py-2 text-[11px] font-bold tracking-[0.12em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93]"
                                >
                                  <CreditCard className="h-3.5 w-3.5" />
                                  <span>
                                    Collect Final Balance (
                                    {formatInr(card.balanceDue)})
                                  </span>
                                </button>
                              )
                            ) : (
                              <button
                                type="button"
                                onClick={() => onAdvanceStage(card.id)}
                                className="flex w-full cursor-pointer items-center justify-center gap-2 border border-[#2A2E35] bg-[#14171D] py-2 text-[11px] font-semibold tracking-[0.12em] text-[#F5F5F7] uppercase transition-all hover:border-[#C8A97E] hover:text-[#C8A97E]"
                              >
                                <span>{NEXT_STAGE_LABEL[card.stage]}</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
