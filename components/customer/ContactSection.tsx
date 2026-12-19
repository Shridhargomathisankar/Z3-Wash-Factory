"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Phone,
  Send,
} from "lucide-react";
import { STUDIO_CLOSE_TIME, STUDIO_OPEN_TIME } from "@/data/mockData";

export default function ContactSection() {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  return (
    <section
      id="contact"
      className="border-t border-[#2A2E35] bg-[#0B0D10] py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Left 5 Cols: Chennai Flagship Studio Info */}
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
                04 // CONCIERGE &amp; QUERIES
              </span>
              <h2 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#F5F5F7] sm:text-5xl">
                CHENNAI FLAGSHIP STUDIO
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#94A3B8]">
                Have questions on matte PPF safe-washing, ceramic warranty
                inspections, or fleet memberships? Reach our concierge desk
                directly.
              </p>
            </div>

            <div className="mt-8 space-y-4 border-t border-[#2A2E35] pt-8 text-xs">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A97E]" />
                <div>
                  <div className="font-semibold text-[#F5F5F7]">
                    Z3 Wash Factory — Chennai Studio
                  </div>
                  <div className="mt-0.5 text-[#94A3B8]">
                    42 Rajiv Gandhi Salai (OMR), Perungudi, Chennai, Tamil Nadu
                    600096
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A97E]" />
                <div>
                  <div className="font-semibold text-[#F5F5F7]">
                    Studio Hours
                  </div>
                  <div className="mt-0.5 font-mono text-[#94A3B8]">
                    Mon – Sun · {STUDIO_OPEN_TIME} – {STUDIO_CLOSE_TIME} IST
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A97E]" />
                <div>
                  <div className="font-semibold text-[#F5F5F7]">
                    Concierge Line
                  </div>
                  <div className="mt-0.5 font-mono text-[#C8A97E]">
                    +91 44 4812 9000
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#C8A97E]" />
                <div>
                  <div className="font-semibold text-[#F5F5F7]">
                    Direct Support
                  </div>
                  <div className="mt-0.5 font-mono text-[#94A3B8]">
                    concierge@z3connect.in
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right 7 Cols: Minimal Support Form */}
          <div className="border border-[#2A2E35] bg-[#14171D] p-6 sm:p-8 lg:col-span-7">
            {submitted ? (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center text-center">
                <div className="flex h-14 w-14 items-center justify-center border border-emerald-500/50 bg-emerald-950/40 text-emerald-400">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <span className="mt-4 font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                  Query Logged · Ticket #Z3-904
                </span>
                <h3 className="mt-2 font-display text-3xl font-bold text-[#F5F5F7]">
                  REQUEST RECEIVED
                </h3>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-[#94A3B8]">
                  Thank you, {name}. Our Chennai studio concierge will reach out
                  via <span className="text-[#F5F5F7]">{contact}</span> within
                  15 minutes.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false);
                    setName("");
                    setContact("");
                    setVehicleNumber("");
                    setMessage("");
                  }}
                  className="mt-6 cursor-pointer border border-[#C8A97E] px-5 py-2.5 text-xs font-semibold tracking-[0.14em] text-[#C8A97E] uppercase transition-colors hover:bg-[#C8A97E] hover:text-[#0B0D10]"
                >
                  Send Another Query
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block font-mono text-[10px] tracking-[0.18em] text-[#94A3B8] uppercase">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Arvind Natarajan"
                      className="w-full border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 text-sm text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block font-mono text-[10px] tracking-[0.18em] text-[#94A3B8] uppercase">
                      Phone or Email
                    </label>
                    <input
                      type="text"
                      required
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      placeholder="+91 98400 12345"
                      className="w-full border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 text-sm text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block font-mono text-[10px] tracking-[0.18em] text-[#94A3B8] uppercase">
                    Vehicle Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) =>
                      setVehicleNumber(e.target.value.toUpperCase())
                    }
                    placeholder="TN-07-CM-4821"
                    className="w-full border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 font-mono text-sm text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                  />
                </div>

                <div>
                  <label className="mb-2 block font-mono text-[10px] tracking-[0.18em] text-[#94A3B8] uppercase">
                    Query Message
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Ask about ceramic maintenance, paint correction timelines, or bespoke pickup..."
                    className="w-full resize-none border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 text-sm text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                  />
                </div>

                <button
                  type="submit"
                  className="flex w-full cursor-pointer items-center justify-center gap-2 border border-[#C8A97E] bg-[#C8A97E] py-3.5 text-xs font-bold tracking-[0.16em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93]"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Submit Concierge Query</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
