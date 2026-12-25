"use client";

import React, { useState } from "react";
import { Building2, CarFront, Menu, X } from "lucide-react";
import { PortalMode } from "@/data/mockData";

interface NavbarProps {
  activePortal: PortalMode;
  onSwitchPortal: (portal: PortalMode) => void;
  intakeQueueCount: number;
  newQueriesCount: number;
}

export default function Navbar({
  activePortal,
  onSwitchPortal,
  intakeQueueCount,
  newQueriesCount,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const customerLinks = [
    { href: "#overview", label: "Overview" },
    { href: "#services", label: "Services" },
    { href: "#ai-analyzer", label: "AI Analyzer" },
    { href: "#book-slot", label: "Book & UPI" },
    { href: "#live-tracker", label: "Track Car" },
    { href: "#contact", label: "Contact" },
  ];

  const factoryLinks = [
    { href: "#factory-ops", label: "Operations" },
    { href: "#control-tower", label: "3D Tower" },
    { href: "#face-id-staff", label: "Face ID" },
    { href: "#intake-review", label: "Intake" },
    { href: "#live-bays", label: "Live Bays" },
    { href: "#queries-inbox", label: "Queries" },
  ];

  const links = activePortal === "customer" ? customerLinks : factoryLinks;

  const handlePortalSelect = (portal: PortalMode) => {
    onSwitchPortal(portal);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <header className="relative z-20 w-full border-b border-[#2A2E35] bg-[#0B0D10]/95 backdrop-blur-xl">
      <div className="w-full max-w-[1920px] mx-auto flex h-16 items-center justify-between gap-2 px-6 sm:h-20 sm:gap-4 md:px-10 lg:px-12">
        {/* Left: Z3 Wash Factory Wordmark */}
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="group flex shrink-0 cursor-pointer items-center gap-2.5 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center border border-[#C8A97E]/70 bg-[#14171D] transition-colors group-hover:border-[#C8A97E]">
            <span className="font-display text-lg font-extrabold tracking-wider text-[#C8A97E]">
              Z3
            </span>
          </div>
          <div className="hidden flex-col md:flex">
            <span className="font-display text-lg font-bold tracking-[0.18em] text-[#F5F5F7]">
              Z3 WASH FACTORY
            </span>
            <span className="font-mono text-[10px] tracking-[0.22em] text-[#94A3B8]">
              BY Z3 CONNECT
            </span>
          </div>
        </button>

        {/* Center: Compact Responsive Two-Portal Switcher Pill */}
        <div
          role="tablist"
          aria-label="Portal Switcher"
          className="inline-flex min-w-0 items-center border border-[#2A2E35] bg-[#14171D] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activePortal === "customer"}
            onClick={() => handlePortalSelect("customer")}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-bold tracking-[0.08em] uppercase transition-all sm:px-3 sm:py-2 sm:text-[11px] sm:tracking-[0.1em] xl:px-4 xl:tracking-[0.12em] ${
              activePortal === "customer"
                ? "bg-[#C8A97E] text-[#0B0D10]"
                : "text-[#94A3B8] hover:text-[#F5F5F7]"
            }`}
          >
            <CarFront className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">Customer</span>
            <span className="hidden sm:inline">Customer Portal</span>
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
            onClick={() => handlePortalSelect("factory")}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-bold tracking-[0.08em] uppercase transition-all sm:px-3 sm:py-2 sm:text-[11px] sm:tracking-[0.1em] xl:px-4 xl:tracking-[0.12em] ${
              activePortal === "factory"
                ? "bg-[#C8A97E] text-[#0B0D10]"
                : "text-[#94A3B8] hover:text-[#F5F5F7]"
            }`}
          >
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">Factory</span>
            <span className="hidden sm:inline">Factory Portal</span>
            {newQueriesCount > 0 && (
              <span
                className={`ml-0.5 px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                  activePortal === "factory"
                    ? "bg-[#0B0D10] text-[#C8A97E]"
                    : "bg-[#C8A97E] text-[#0B0D10]"
                }`}
              >
                {newQueriesCount}
              </span>
            )}
          </button>
        </div>

        {/* Right: Desktop Context-Aware Links */}
        <nav className="hidden shrink-0 items-center gap-3.5 lg:flex xl:gap-5">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex whitespace-nowrap items-center text-[10px] font-semibold tracking-[0.08em] text-[#94A3B8] uppercase transition-colors hover:text-[#C8A97E] xl:text-[11px] xl:tracking-[0.14em]"
            >
              <span>{link.label}</span>
              {link.href === "#intake-review" && intakeQueueCount > 0 && (
                <span className="ml-1.5 border border-[#C8A97E]/60 bg-[#14171D] px-1.5 py-0.5 font-mono text-[9px] text-[#C8A97E]">
                  {intakeQueueCount}
                </span>
              )}
              {link.href === "#queries-inbox" && newQueriesCount > 0 && (
                <span className="ml-1.5 border border-[#C8A97E] bg-[#C8A97E] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0B0D10]">
                  {newQueriesCount}
                </span>
              )}
            </a>
          ))}
        </nav>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
          className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center border border-[#2A2E35] bg-[#14171D] text-[#C8A97E] lg:hidden"
        >
          {mobileMenuOpen ? (
            <X className="h-4 w-4" />
          ) : (
            <Menu className="h-4 w-4" />
          )}
          {activePortal === "factory" && newQueriesCount > 0 && !mobileMenuOpen && (
            <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#C8A97E]" />
          )}
        </button>
      </div>

      {/* Mobile Dropdown Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-[#2A2E35] bg-[#0B0D10] px-4 py-3 lg:hidden">
          <div className="mb-2 font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
            Z3 WASH FACTORY ·{" "}
            {activePortal === "customer" ? "Customer Menu" : "Factory Menu"}
          </div>
          <nav className="grid grid-cols-2 gap-2">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center justify-between border border-[#2A2E35] bg-[#14171D] px-3.5 py-2 text-xs font-semibold tracking-wider text-[#F5F5F7] uppercase transition-colors hover:border-[#C8A97E] hover:text-[#C8A97E]"
              >
                <span>{link.label}</span>
                {link.href === "#intake-review" && intakeQueueCount > 0 && (
                  <span className="font-mono text-[10px] text-[#C8A97E]">
                    {intakeQueueCount}
                  </span>
                )}
                {link.href === "#queries-inbox" && newQueriesCount > 0 && (
                  <span className="bg-[#C8A97E] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0B0D10]">
                    {newQueriesCount}
                  </span>
                )}
              </a>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
