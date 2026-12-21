"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Eye, Plus, Sparkles } from "lucide-react";
import { IntakeReport, SERVICE_TIERS } from "@/data/mockData";

interface IntakePhotosReviewProps {
  reports: IntakeReport[];
}

const DIRT_BADGE_STYLE: Record<IntakeReport["dirtLevel"], string> = {
  Light: "border-emerald-500/40 bg-emerald-950/30 text-emerald-300",
  Moderate: "border-amber-500/40 bg-amber-950/30 text-amber-300",
  Heavy: "border-rose-500/40 bg-rose-950/30 text-rose-300",
};

export default function IntakePhotosReview({
  reports,
}: IntakePhotosReviewProps) {
  return (
    <section
      id="intake-review"
      className="border-t border-[#2A2E35]/80 bg-transparent py-16"
    >
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12">
        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#2A2E35]/80 pb-6 sm:flex-row sm:items-end">
          <div>
            <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
              02 // CUSTOMER BOOKING SUBMISSIONS
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F5F5F7] sm:text-4xl">
              CUSTOMER-UPLOADED INTAKE PHOTOS &amp; AI REPORT REVIEW
            </h2>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#94A3B8]">
              Customer car dirt photos uploaded during booking appear live via
              Supabase Realtime paired with OpenRouter AI findings and suggested
              add-ons.
            </p>
          </div>

          <div className="border border-[#2A2E35]/80 bg-[#14171D]/75 px-4 py-2 font-mono text-xs text-[#C8A97E] backdrop-blur-md">
            {reports.length} INTAKE REPORTS QUEUED
          </div>
        </div>

        {/* Report Grid */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {reports.map((report) => {
            const tier = SERVICE_TIERS.find(
              (t) => t.id === report.recommendedTierId
            );

            return (
              <article
                key={report.id}
                className="flex flex-col justify-between border border-[#2A2E35]/80 bg-[#14171D]/75 backdrop-blur-md transition-all hover:border-[#C8A97E]/60"
              >
                <div>
                  {/* Photo Frame */}
                  <div className="relative aspect-video w-full overflow-hidden border-b border-[#2A2E35] bg-[#0B0D10]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={report.imageUrl}
                      alt={report.vehicleName}
                      className="h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0D10]/85 via-transparent to-transparent" />

                    <div className="absolute top-3 left-3 border border-[#C8A97E]/60 bg-[#0B0D10]/90 px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-[#F5F5F7]">
                      {report.plate}
                    </div>
                    <div
                      className={`absolute top-3 right-3 border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase ${DIRT_BADGE_STYLE[report.dirtLevel]}`}
                    >
                      {report.dirtLevel} Dirt
                    </div>

                    <div className="absolute right-3 bottom-3 left-3 flex items-end justify-between">
                      <div>
                        <div className="text-sm font-bold text-[#F5F5F7]">
                          {report.vehicleName}
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">
                          {report.customerName} · {report.slotLabel}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-[#C8A97E]">
                        {report.uploadedAt}
                      </span>
                    </div>
                  </div>

                  {/* OpenRouter AI Findings */}
                  <div className="space-y-2 p-4">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-[#C8A97E] uppercase">
                      <Eye className="h-3 w-3" />
                      <span>AI Detected Issues</span>
                    </div>
                    {report.issues.map((note) => (
                      <div
                        key={note}
                        className="flex items-start gap-2 text-xs leading-snug text-[#F5F5F7]/90"
                      >
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-[#C8A97E]" />
                        <span>{note}</span>
                      </div>
                    ))}

                    {report.suggestedAddOns.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2">
                        {report.suggestedAddOns.map((addon) => (
                          <span
                            key={addon}
                            className="inline-flex items-center gap-1 border border-[#2A2E35] bg-[#0B0D10] px-2 py-0.5 text-[10px] text-[#C8A97E]"
                          >
                            <Plus className="h-2.5 w-2.5" />
                            {addon}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between border-t border-[#2A2E35] bg-[#0B0D10]/50 px-4 py-3 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#C8A97E]">
                    <Sparkles className="h-3 w-3" />
                    {tier?.name}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" />
                    {report.linkedJobId ?? "SYNCED"}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
