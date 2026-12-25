"use client";

import React from "react";
import {
  Activity,
  Clock,
  IndianRupee,
  Play,
  ShieldCheck,
  Square,
} from "lucide-react";
import {
  DAILY_REVENUE_TARGET_INR,
  JobCard,
  formatInr,
  formatUsdApprox,
} from "@/data/mockData";

interface CeoImpactStripProps {
  jobCards: JobCard[];
  revenueTodayInr: number;
  demoActive: boolean;
  demoPhaseIndex: number;
  demoPhaseLabel: string;
  onToggleDemoMode: () => void;
}

export default function CeoImpactStrip({
  jobCards,
  revenueTodayInr,
  demoActive,
  demoPhaseIndex,
  demoPhaseLabel,
  onToggleDemoMode,
}: CeoImpactStripProps) {
  // 1. Today's Revenue vs. Target (computed from confirmed advances + completed washes)
  const confirmedBookingRevenue = jobCards.reduce((sum, card) => {
    const isPaid = card.paymentStatus === "Paid" || card.balanceDue <= 0;
    return sum + (isPaid ? card.totalInr : card.advancePaid);
  }, 0);
  const effectiveRevenue = Math.max(revenueTodayInr, confirmedBookingRevenue);
  const targetPct = Math.min(
    100,
    Math.round((effectiveRevenue / DAILY_REVENUE_TARGET_INR) * 100)
  );

  // 2. Average Turnaround Time (Check-in to Ready / active bay elapsed average)
  const readyCards = jobCards.filter((j) => j.stage === "ready");
  const turnaroundPool = readyCards.length > 0 ? readyCards : jobCards;
  const avgTurnaroundMins =
    turnaroundPool.length > 0
      ? Math.round(
          turnaroundPool.reduce((acc, j) => acc + j.elapsedMinutes, 0) /
            turnaroundPool.length
        )
      : 32;

  // 3. No-Show Reduction Rate (advance-paid ₹1,000 bookings lock-in)
  const advanceSecuredCount = jobCards.filter(
    (j) => j.advancePaid >= 1000 || j.paymentStatus === "Paid"
  ).length;
  const securedPct =
    jobCards.length > 0
      ? Math.round((advanceSecuredCount / jobCards.length) * 100)
      : 100;

  // 4. Active Bay Utilization across the 4 Control Tower Bays (BAY 01..BAY 04)
  const controlTowerBays = ["BAY 01", "BAY 02", "BAY 03", "BAY 04"];
  const activeTowerBaysCount = controlTowerBays.filter((bayNum) =>
    jobCards.some(
      (j) => j.bayNumber === bayNum && j.stage !== "ready"
    )
  ).length;
  const utilizationPct = Math.round((activeTowerBaysCount / 4) * 100);

  return (
    <section className="bg-transparent pt-2 pb-4">
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12">
        {/* Compact Header + Safe CEO Demo Mode Toggle */}
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-[10px] tracking-[0.22em] text-[#C8A97E] uppercase">
              00A // CEO LIVE BUSINESS IMPACT
            </span>
            {demoActive && (
              <span className="border border-[#C8A97E]/60 bg-[#14171D]/85 px-2.5 py-0.5 font-mono text-[10px] text-[#C8A97E]">
                STEP 0{demoPhaseIndex} / 05 · {demoPhaseLabel}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleDemoMode}
            className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-2 border px-4 py-2 font-mono text-[10px] font-bold tracking-[0.14em] uppercase transition-all ${
              demoActive
                ? "border-amber-400 bg-amber-950/40 text-amber-300 hover:bg-amber-950/60"
                : "border-[#C8A97E]/70 bg-[#14171D]/80 text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0B0D10]"
            }`}
          >
            {demoActive ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop 30s Demo Simulation</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Demo Mode: 30s Live Simulation</span>
              </>
            )}
          </button>
        </div>

        {/* 4-Card Glass KPI Strip */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
          {/* 1. Today's Revenue vs. Target */}
          <div className="border border-[#2A2E35]/80 bg-[#14171D]/75 p-4 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.16em] text-[#94A3B8] uppercase">
                Today&apos;s Revenue vs. Target
              </span>
              <IndianRupee className="h-3.5 w-3.5 shrink-0 text-[#C8A97E]" />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-display text-2xl font-bold text-[#F5F5F7] sm:text-3xl">
                {formatInr(effectiveRevenue)}
              </span>
              <span className="font-mono text-[10px] text-[#C8A97E]">
                / {formatInr(DAILY_REVENUE_TARGET_INR)} ({targetPct}%)
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden bg-[#0B0D10]">
              <div
                className="h-full bg-[#C8A97E] transition-all duration-500"
                style={{ width: `${targetPct}%` }}
              />
            </div>
            <div className="mt-1.5 font-mono text-[10px] text-[#94A3B8]">
              {formatUsdApprox(effectiveRevenue)} USD · Advances + Completed
            </div>
          </div>

          {/* 2. Average Turnaround Time */}
          <div className="border border-[#2A2E35]/80 bg-[#14171D]/75 p-4 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.16em] text-[#94A3B8] uppercase">
                Avg Turnaround Time
              </span>
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#C8A97E]" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-[#F5F5F7] sm:text-3xl">
              {avgTurnaroundMins} Mins
            </div>
            <div className="mt-1.5 font-mono text-[10px] text-emerald-400">
              Check-In → Ready ({readyCards.length} Ready Today)
            </div>
          </div>

          {/* 3. No-Show Reduction Rate */}
          <div className="border border-[#2A2E35]/80 bg-[#14171D]/75 p-4 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.16em] text-[#94A3B8] uppercase">
                No-Show Reduction Rate
              </span>
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#C8A97E]" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-[#C8A97E] sm:text-3xl">
              {securedPct}% Secured
            </div>
            <div className="mt-1.5 font-mono text-[10px] text-[#94A3B8]">
              {advanceSecuredCount}/{jobCards.length} Bookings ₹1,000 Advance
              Locked
            </div>
          </div>

          {/* 4. Active Bay Utilization */}
          <div className="border border-[#2A2E35]/80 bg-[#14171D]/75 p-4 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-[0.16em] text-[#94A3B8] uppercase">
                Active Bay Utilization
              </span>
              <Activity className="h-3.5 w-3.5 shrink-0 text-[#C8A97E]" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-[#F5F5F7] sm:text-3xl">
              {activeTowerBaysCount} / 4 Bays Active — {utilizationPct}%
            </div>
            <div className="mt-1.5 font-mono text-[10px] text-[#C8A97E]">
              Live 3D Floor Occupancy (BAY 01–04)
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
