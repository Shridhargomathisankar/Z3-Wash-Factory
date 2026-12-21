"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Clock,
  MessageSquare,
  Phone,
  Send,
} from "lucide-react";
import { CustomerQuery, QueryStatus, formatTo12Hour } from "@/data/mockData";

interface QueriesInboxProps {
  queries: CustomerQuery[];
  onReplyQuery: (queryId: string, replyNote: string) => Promise<void> | void;
  onResolveQuery: (queryId: string, replyNote?: string) => Promise<void> | void;
}

const STATUS_BADGE: Record<QueryStatus, string> = {
  New: "border-[#C8A97E] bg-[#C8A97E]/15 text-[#C8A97E]",
  Replied: "border-amber-500/40 bg-amber-950/30 text-amber-300",
  Resolved: "border-emerald-500/40 bg-emerald-950/30 text-emerald-300",
};

export default function QueriesInbox({
  queries,
  onReplyQuery,
  onResolveQuery,
}: QueriesInboxProps) {
  const [filter, setFilter] = useState<"All" | QueryStatus>("All");
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});

  const newCount = queries.filter((q) => q.status === "New").length;
  const visibleQueries =
    filter === "All" ? queries : queries.filter((q) => q.status === filter);

  return (
    <section
      id="queries-inbox"
      className="border-t border-[#2A2E35]/80 bg-transparent py-16 pb-24"
    >
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12">
        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-5 border-b border-[#2A2E35]/80 pb-6 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
                04 // CUSTOMER CONCIERGE INBOX
              </span>
              {newCount > 0 && (
                <span className="border border-[#C8A97E] bg-[#C8A97E] px-2 py-0.5 font-mono text-[10px] font-bold text-[#0B0D10]">
                  {newCount} NEW
                </span>
              )}
            </div>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F5F5F7] sm:text-4xl">
              INCOMING CUSTOMER QUERIES
            </h2>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#94A3B8]">
              Live inquiries submitted from the Customer Portal sync
              immediately via Supabase Realtime. Reply inline or mark as
              resolved.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="grid grid-cols-4 border border-[#2A2E35]/80 bg-[#14171D]/75 p-1 backdrop-blur-md sm:inline-flex">
            {(["All", "New", "Replied", "Resolved"] as const).map((tab) => {
              const active = filter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`min-h-[38px] cursor-pointer px-3 py-1.5 font-mono text-[10px] font-bold tracking-wider uppercase transition-all ${
                    active
                      ? "bg-[#C8A97E] text-[#0B0D10]"
                      : "text-[#94A3B8] hover:text-[#F5F5F7]"
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>

        {/* Queries List */}
        {visibleQueries.length === 0 ? (
          <div className="border border-dashed border-[#2A2E35]/80 bg-[#14171D]/75 px-6 py-12 text-center backdrop-blur-md">
            <MessageSquare className="mx-auto h-6 w-6 text-[#C8A97E]" />
            <p className="mt-3 font-mono text-xs tracking-wider text-[#94A3B8] uppercase">
              No {filter === "All" ? "" : filter.toLowerCase()} queries in inbox
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {visibleQueries.map((q) => {
              const draft = draftReplies[q.id] ?? q.replyNote ?? "";
              return (
                <article
                  key={q.id}
                  className="flex flex-col justify-between border border-[#2A2E35]/80 bg-[#14171D]/75 p-5 backdrop-blur-md transition-all hover:border-[#C8A97E]/60 sm:p-6"
                >
                  <div>
                    {/* Top Row: Customer + Plate + Status */}
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#2A2E35] pb-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-[#F5F5F7]">
                            {q.customerName}
                          </h3>
                          {q.vehiclePlate && (
                            <span className="border border-[#C8A97E]/50 bg-[#0B0D10] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#C8A97E]">
                              {q.vehiclePlate}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#94A3B8]">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-[#C8A97E]" />
                            {q.contactInfo}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3 text-[#C8A97E]" />
                            {formatTo12Hour(q.createdAtLabel)}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`shrink-0 border px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${STATUS_BADGE[q.status]}`}
                      >
                        {q.status}
                      </span>
                    </div>

                    {/* Message Body */}
                    <p className="mt-4 text-sm leading-relaxed text-[#F5F5F7]">
                      {q.message}
                    </p>

                    {q.replyNote && (
                      <div className="mt-4 border border-[#2A2E35] bg-[#0B0D10] px-3.5 py-2.5 text-xs">
                        <span className="block font-mono text-[9px] tracking-wider text-[#C8A97E] uppercase">
                          Studio Reply Note
                        </span>
                        <span className="mt-1 block text-[#94A3B8]">
                          {q.replyNote}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Inline Reply / Mark Resolved */}
                  <div className="mt-5 space-y-2.5 border-t border-[#2A2E35] pt-4">
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) =>
                        setDraftReplies((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }))
                      }
                      placeholder="Write a quick studio reply note..."
                      className="min-h-[44px] w-full border border-[#2A2E35] bg-[#0B0D10] px-3.5 py-2 text-xs text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                    />
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => onReplyQuery(q.id, draft)}
                        disabled={!draft.trim()}
                        className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 border border-[#C8A97E]/70 bg-[#0B0D10] px-4 py-2 text-[11px] font-semibold tracking-wider text-[#C8A97E] uppercase transition-colors hover:bg-[#C8A97E] hover:text-[#0B0D10] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Save Reply</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveQuery(q.id, draft)}
                        disabled={q.status === "Resolved"}
                        className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 border border-[#C8A97E] bg-[#C8A97E] px-4 py-2 text-[11px] font-bold tracking-wider text-[#0B0D10] uppercase transition-colors hover:bg-[#D9BC93] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          {q.status === "Resolved"
                            ? "Resolved"
                            : "Mark Resolved"}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
