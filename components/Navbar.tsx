"use client";

import React from "react";
import { Building2, CarFront } from "lucide-react";
import { PortalMode } from "@/data/mockData";

interface NavbarProps {
  activePortal: PortalMode;
  onSwitchPortal: (portal: PortalMode) => void;
  intakeQueueCount: number;
}

export default function Navbar({
  activePortal,
  onSwitchPortal,
  intakeQueueCount,
}: NavbarProps) {
  const customerLinks = [
    { href: "#overview", label: "Overview" },
    { href: "#services", label: "Services" },
    { href: "#ai-analyzer", label: "AI Analyzer" },
    { href: "#book-slot", label: "Book & UPI" },
    { href: "#contact", label: "Contact" },
  ];

  const factoryLinks = [
    { href: "#factory-ops", label: "Operations" },
    { href: "#face-id-staff", label: "Face ID Staff" },
    { href: "#intake-review", label: "Intake Queue" },
    { href: "#live-bays", label: "Live Bays" },
  ];

  const links = activePortal === "customer" ? customerLinks : factoryLinks;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#2A2E35] bg-[#0B0D10]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Z3 Wash Factory Wordmark */}
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="group flex cursor-pointer items-center gap-3 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center border border-[#C8A97E]/70 bg-[#14171D] transition-colors group-hover:border-[#C8A97E]">
            <span className="font-display text-lg font-extrabold tracking-wider text-[#C8A97E]">
              Z3
            </span>
          </div>
          <div className="hidden flex-col sm:flex">
            <span className="font-display text-lg font-bold tracking-[0.18em] text-[#F5F5F7]">
              Z3 WASH FACTORY
            </span>
            <span className="font-mono text-[10px] tracking-[0.22em] text-[#94A3B8]">
              BY Z3 CONNECT
            </span>
          </div>
        </button>

        {/* Center: Two-Portal Switcher Pill */}
        <div
          role="tablist"
          aria-label="Portal Switcher"
          className="inline-flex items-center border border-[#2A2E35] bg-[#14171D] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activePortal === "customer"}
            onClick={() => {
              onSwitchPortal("customer");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`inline-flex cursor-pointer items-center gap-2 px-3.5 py-2 text-[11px] font-bold tracking-[0.12em] uppercase transition-all sm:px-4 ${
              activePortal === "customer"
                ? "bg-[#C8A97E] text-[#0B0D10]"
                : "text-[#94A3B8] hover:text-[#F5F5F7]"
            }`}
          >
            <CarFront className="h-3.5 w-3.5" />
            <span>Customer Portal</span>
            <span
              className={`hidden font-mono text-[9px] md:inline ${
                activePortal === "customer"
                  ? "text-[#0B0D10]/75"
                  : "text-[#94A3B8]/70"
              }`}
            >
              B2C
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activePortal === "factory"}
            onClick={() => {
              onSwitchPortal("factory");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`inline-flex cursor-pointer items-center gap-2 px-3.5 py-2 text-[11px] font-bold tracking-[0.12em] uppercase transition-all sm:px-4 ${
              activePortal === "factory"
                ? "bg-[#C8A97E] text-[#0B0D10]"
                : "text-[#94A3B8] hover:text-[#F5F5F7]"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>Factory Portal</span>
            <span
              className={`hidden font-mono text-[9px] md:inline ${
                activePortal === "factory"
                  ? "text-[#0B0D10]/75"
                  : "text-[#94A3B8]/70"
              }`}
            >
              B2B
            </span>
          </button>
        </div>

        {/* Right: Context-Aware Links */}
        <nav className="hidden items-center gap-6 lg:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[11px] font-semibold tracking-[0.15em] text-[#94A3B8] uppercase transition-colors hover:text-[#C8A97E]"
            >
              {link.label}
              {link.href === "#intake-review" && intakeQueueCount > 0 && (
                <span className="ml-1.5 border border-[#C8A97E]/60 bg-[#14171D] px-1.5 py-0.5 font-mono text-[9px] text-[#C8A97E]">
                  {intakeQueueCount}
                </span>
              )}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
