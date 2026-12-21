"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
} from "lucide-react";
import { STUDIO_CLOSE_TIME, STUDIO_OPEN_TIME } from "@/data/mockData";

interface ContactSectionProps {
  onSubmitQuery: (payload: {
    customerName: string;
    contactInfo: string;
    vehiclePlate: string;
    message: string;
  }) => Promise<void> | void;
}

export default function ContactSection({ onSubmitQuery }: ContactSectionProps) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmittedName, setLastSubmittedName] = useState<string | null>(
    null
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim() || !message.trim()) return;

    const savedName = name.trim();
    setSubmitting(true);
    await onSubmitQuery({
      customerName: savedName,
      contactInfo: contact.trim(),
      vehiclePlate: vehicleNumber.trim().toUpperCase(),
      message: message.trim(),
    });
    setSubmitting(false);

    // Reset form cleanly and show crisp confirmation banner
    setName("");
    setContact("");
    setVehicleNumber("");
    setMessage("");
    setLastSubmittedName(savedName);
  };

  return (
    <section
      id="contact"
      className="w-full overflow-x-hidden border-t border-[#2A2E35]/70 bg-transparent py-16 sm:py-24"
    >
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left 5 Cols: Chennai Flagship Studio Info */}
          <div className="flex flex-col justify-between border border-[#2A2E35]/80 bg-[#14171D]/65 p-6 backdrop-blur-md sm:p-8 lg:col-span-5">
            <div className="drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
              <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
                05 // CONCIERGE &amp; QUERIES
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F5F5F7] sm:text-5xl">
                CHENNAI FLAGSHIP STUDIO
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#E2E8F0]">
                Have questions on matte PPF safe-washing, ceramic warranty
                inspections, or fleet memberships? Reach our concierge desk
                directly—messages appear live in our Factory Portal.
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
          <div className="border border-[#2A2E35]/80 bg-[#14171D]/65 p-5 backdrop-blur-md sm:p-8 lg:col-span-7">
            {lastSubmittedName && (
              <div className="mb-5 flex items-start gap-3 border border-emerald-500/40 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <span className="font-semibold">
                    Query delivered to Z3 Factory Desk, {lastSubmittedName}.
                  </span>{" "}
                  Our team has received your message in real time.
                </div>
              </div>
            )}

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
                    className="min-h-[44px] w-full border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 text-sm text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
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
                    className="min-h-[44px] w-full border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 text-sm text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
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
                  className="min-h-[44px] w-full border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 font-mono text-sm text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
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
                disabled={submitting}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 border border-[#C8A97E] bg-[#C8A97E] py-3.5 text-xs font-bold tracking-[0.16em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending to Studio Desk...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5" />
                    <span>Submit Concierge Query</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
