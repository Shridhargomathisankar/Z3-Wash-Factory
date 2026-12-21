"use client";

import React from "react";
import { Activity, Car, IndianRupee, Users } from "lucide-react";
import { formatInr, formatUsdApprox } from "@/data/mockData";

interface OperationsOverviewBarProps {
  dailyThroughput: number;
  occupiedBays: number;
  totalBays: number;
  staffCheckedIn: number;
  totalStaff: number;
  revenueTodayInr: number;
  realtimeConnected: boolean;
}

export default function OperationsOverviewBar({
  dailyThroughput,
  occupiedBays,
  totalBays,
  staffCheckedIn,
  totalStaff,
  revenueTodayInr,
  realtimeConnected,
}: OperationsOverviewBarProps) {
  return (
    <section id="factory-ops" className="bg-transparent pt-8 pb-8 sm:pt-10">
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12">
        {/* Factory Portal Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#2A2E35]/80 pb-6 md:flex-row md:items-end">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-hazard" />
              <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
                Z3 CONNECT // FACTORY OPERATIONS PORTAL (B2B)
              </span>
            </div>
            <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#F5F5F7] sm:text-5xl">
              SHOWROOM COMMAND &amp; BAY TELEMETRY
            </h1>
          </div>
          <div className="border border-[#2A2E35]/80 bg-[#14171D]/75 px-4 py-2 font-mono text-[11px] text-[#94A3B8] backdrop-blur-md">
            {realtimeConnected ? (
              <span className="text-emerald-400">
                SUPABASE REALTIME · LIVE SYNC
              </span>
            ) : (
              <span>
                LOCAL DEMO · ADD{" "}
                <span className="text-[#C8A97E]">NEXT_PUBLIC_SUPABASE_URL</span>
              </span>
            )}
          </div>
        </div>

        {/* Top 4 Metric Cards (2x2 on Mobile, 4-col on Desktop) */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="border border-[#2A2E35]/80 bg-[#14171D]/75 p-4 backdrop-blur-md sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] tracking-[0.16em] text-[#94A3B8] uppercase sm:text-[10px] sm:tracking-[0.2em]">
                Daily Throughput
              </span>
              <Car className="h-4 w-4 shrink-0 text-[#C8A97E]" />
            </div>
            <div className="mt-2.5 font-display text-2xl font-bold text-[#F5F5F7] sm:mt-3 sm:text-4xl">
              {dailyThroughput} Vehicles
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#C8A97E] sm:text-[11px]">
              +14% vs 7-day baseline
            </div>
          </div>

          <div className="border border-[#2A2E35]/80 bg-[#14171D]/75 p-4 backdrop-blur-md sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] tracking-[0.16em] text-[#94A3B8] uppercase sm:text-[10px] sm:tracking-[0.2em]">
                Active Bays
              </span>
              <Activity className="h-4 w-4 shrink-0 text-[#C8A97E]" />
            </div>
            <div className="mt-2.5 font-display text-2xl font-bold text-[#F5F5F7] sm:mt-3 sm:text-4xl">
              {occupiedBays} / {totalBays} Occupied
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#94A3B8] sm:text-[11px]">
              {totalBays - occupiedBays} bays open
            </div>
          </div>

          <div className="border border-[#2A2E35]/80 bg-[#14171D]/75 p-4 backdrop-blur-md sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] tracking-[0.16em] text-[#94A3B8] uppercase sm:text-[10px] sm:tracking-[0.2em]">
                Staff Checked In
              </span>
              <Users className="h-4 w-4 shrink-0 text-[#C8A97E]" />
            </div>
            <div className="mt-2.5 font-display text-2xl font-bold text-[#F5F5F7] sm:mt-3 sm:text-4xl">
              {staffCheckedIn} / {totalStaff} On Shift
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#C8A97E] sm:text-[11px]">
              Face ID verified
            </div>
          </div>

          <div className="border border-[#C8A97E]/45 bg-[#14171D]/75 p-4 backdrop-blur-md sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] tracking-[0.16em] text-[#94A3B8] uppercase sm:text-[10px] sm:tracking-[0.2em]">
                Revenue Today
              </span>
              <IndianRupee className="h-4 w-4 shrink-0 text-[#C8A97E]" />
            </div>
            <div className="mt-2.5 font-display text-2xl font-bold text-[#C8A97E] sm:mt-3 sm:text-4xl">
              {formatInr(revenueTodayInr)}
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#94A3B8] sm:text-[11px]">
              ({formatUsdApprox(revenueTodayInr)} USD) · UPI
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
