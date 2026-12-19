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
    <section id="factory-ops" className="bg-[#0B0D10] pt-12 pb-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Factory Portal Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#2A2E35] pb-6 md:flex-row md:items-end">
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
          <div className="border border-[#2A2E35] bg-[#14171D] px-4 py-2 font-mono text-[11px] text-[#94A3B8]">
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

        {/* Top 4 Metric Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-[#2A2E35] bg-[#14171D] p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] tracking-[0.2em] text-[#94A3B8] uppercase">
                Daily Throughput
              </span>
              <Car className="h-4 w-4 text-[#C8A97E]" />
            </div>
            <div className="mt-3 font-display text-4xl font-bold text-[#F5F5F7]">
              {dailyThroughput} Vehicles
            </div>
            <div className="mt-1 font-mono text-[11px] text-[#C8A97E]">
              +14% vs 7-day baseline
            </div>
          </div>

          <div className="border border-[#2A2E35] bg-[#14171D] p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] tracking-[0.2em] text-[#94A3B8] uppercase">
                Active Bays
              </span>
              <Activity className="h-4 w-4 text-[#C8A97E]" />
            </div>
            <div className="mt-3 font-display text-4xl font-bold text-[#F5F5F7]">
              {occupiedBays} / {totalBays} Occupied
            </div>
            <div className="mt-1 font-mono text-[11px] text-[#94A3B8]">
              {totalBays - occupiedBays} bays available for walk-ins
            </div>
          </div>

          <div className="border border-[#2A2E35] bg-[#14171D] p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] tracking-[0.2em] text-[#94A3B8] uppercase">
                Staff Checked In
              </span>
              <Users className="h-4 w-4 text-[#C8A97E]" />
            </div>
            <div className="mt-3 font-display text-4xl font-bold text-[#F5F5F7]">
              {staffCheckedIn} / {totalStaff} On Shift
            </div>
            <div className="mt-1 font-mono text-[11px] text-[#C8A97E]">
              Biometric Face ID verified
            </div>
          </div>

          <div className="border border-[#C8A97E]/45 bg-[#14171D] p-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] tracking-[0.2em] text-[#94A3B8] uppercase">
                Revenue Today
              </span>
              <IndianRupee className="h-4 w-4 text-[#C8A97E]" />
            </div>
            <div className="mt-3 font-display text-4xl font-bold text-[#C8A97E]">
              {formatInr(revenueTodayInr)}
            </div>
            <div className="mt-1 font-mono text-[11px] text-[#94A3B8]">
              ({formatUsdApprox(revenueTodayInr)} USD) · Razorpay UPI
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
