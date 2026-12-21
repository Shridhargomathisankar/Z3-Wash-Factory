"use client";

import React from "react";
import { ArrowDownRight, ScanLine, ShieldCheck, Sparkles } from "lucide-react";
import { STUDIO_CLOSE_TIME, STUDIO_OPEN_TIME } from "@/data/mockData";

export default function CustomerHero() {
  return (
    <section
      id="overview"
      className="relative flex min-h-[calc(100vh-5rem)] w-full flex-col justify-center overflow-hidden bg-transparent"
    >
      {/* Minimal Edge-Only Gradient Behind Headline Text Only (GlobalCarBackground shines at 100% clarity underneath) */}
      <div className="pointer-events-none absolute inset-0 z-0">
        <div className="absolute inset-y-0 left-0 w-3/5 bg-gradient-to-r from-[#0B0D10]/85 via-[#0B0D10]/15 to-transparent" />
      </div>

      {/* Editorial Foreground */}
      <div className="relative z-10 w-full max-w-[1920px] mx-auto px-6 py-14 sm:py-20 md:px-10 lg:px-12">
        <div className="max-w-2xl">
          <div className="mb-6 inline-flex items-center gap-3 border border-[#2A2E35] bg-[#14171D]/90 px-3.5 py-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500 animate-hazard" />
            <span className="font-mono text-[11px] tracking-[0.22em] text-[#C8A97E] uppercase">
              Z3 CONNECT | AUTOMOTIVE CARE
            </span>
          </div>

          <div className="mb-4 h-[1px] w-14 bg-[#C8A97E]" />

          <h1 className="font-display text-5xl font-extrabold leading-[0.9] tracking-tight text-[#F5F5F7] sm:text-7xl lg:text-[6rem]">
            BEYOND
            <br />
            CLEAN.
          </h1>

          <p className="mt-5 max-w-lg text-sm leading-relaxed text-[#94A3B8] sm:mt-6 sm:text-lg">
            AI-assisted dirt analysis, transparent service pricing, instant bay
            slot booking, and seamless Razorpay/UPI checkout.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
            <a
              href="#ai-analyzer"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-3 border border-[#C8A97E] bg-[#C8A97E] px-6 py-3.5 text-xs font-bold tracking-[0.16em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93] sm:w-auto"
            >
              <ScanLine className="h-4 w-4" />
              <span>Analyze My Car</span>
            </a>

            <a
              href="#services"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-3 border border-[#2A2E35] bg-[#14171D]/90 px-6 py-3.5 text-xs font-semibold tracking-[0.16em] text-[#F5F5F7] uppercase transition-all hover:border-[#C8A97E] hover:text-[#C8A97E] sm:w-auto"
            >
              <span>View Services</span>
              <ArrowDownRight className="h-4 w-4 text-[#C8A97E]" />
            </a>
          </div>

          {/* Subtle Luxury Trust Strip */}
          <div className="mt-14 flex flex-wrap items-center gap-6 border-t border-[#2A2E35]/80 pt-6 text-xs text-[#94A3B8]">
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-[#C8A97E]" />
              <span>pH-Neutral Studio Chemistry</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5 text-[#C8A97E]" />
              <span>Optical AI Condition Report</span>
            </span>
            <span className="font-mono text-[11px] text-[#C8A97E]">
              CHENNAI FLAGSHIP · OPEN {STUDIO_OPEN_TIME} – {STUDIO_CLOSE_TIME}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
