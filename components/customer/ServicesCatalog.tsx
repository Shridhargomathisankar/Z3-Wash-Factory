"use client";

import React from "react";
import { ArrowRight, Check, Plus, SlidersHorizontal } from "lucide-react";
import {
  ADD_ONS,
  SERVICE_TIERS,
  ServiceTierId,
  VehicleSize,
  formatInr,
  formatUsdApprox,
} from "@/data/mockData";

interface ServicesCatalogProps {
  selectedTierId: ServiceTierId;
  onSelectTier: (tierId: ServiceTierId) => void;
  selectedAddonIds: string[];
  onToggleAddon: (addonId: string) => void;
  vehicleSize: VehicleSize;
  onChangeVehicleSize: (size: VehicleSize) => void;
  onProceedToBooking: () => void;
}

const SIZE_LABELS: { id: VehicleSize; label: string; sub: string }[] = [
  { id: "hatch_sedan", label: "Hatchback / Sedan", sub: "Swift, City" },
  { id: "compact_suv", label: "Compact SUV", sub: "Creta, Nexon" },
  { id: "mpv_suv", label: "MPV / Full SUV", sub: "Innova Crysta" },
];

export default function ServicesCatalog({
  selectedTierId,
  onSelectTier,
  selectedAddonIds,
  onToggleAddon,
  vehicleSize,
  onChangeVehicleSize,
  onProceedToBooking,
}: ServicesCatalogProps) {
  const activeTier =
    SERVICE_TIERS.find((t) => t.id === selectedTierId) ?? SERVICE_TIERS[0];
  const basePrice = activeTier.pricesBySize[vehicleSize];
  const addonsPrice = ADD_ONS.filter((a) =>
    selectedAddonIds.includes(a.id)
  ).reduce((sum, a) => sum + a.priceInr, 0);
  const totalServiceCost = basePrice + addonsPrice;

  return (
    <section
      id="services"
      className="w-full overflow-x-hidden border-t border-[#2A2E35]/70 bg-transparent py-24"
    >
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-12 flex w-full min-w-0 flex-col justify-between gap-4 border-b border-[#2A2E35]/70 pb-8 lg:flex-row lg:items-end">
          <div className="min-w-0 flex-1 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
            <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
              01 // CURATED STUDIO PACKAGES
            </span>
            <h2 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#F5F5F7] sm:text-5xl">
              AVAILABLE SERVICES CATALOG
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#E2E8F0]">
              Clear pricing in INR and USD tailored for Indian hatchbacks,
              sedans, compact SUVs, and MPVs. Pick a base service and optional
              add-ons to calculate your total service cost.
            </p>
          </div>

          {/* Vehicle Class Switcher */}
          <div className="flex w-full max-w-full min-w-0 flex-col gap-2 lg:w-auto lg:shrink-0">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#F5F5F7] uppercase drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#C8A97E]" />
              <span>Select Vehicle Segment</span>
            </div>
            <div className="flex flex-wrap gap-2 w-full lg:w-auto max-w-full border border-[#2A2E35]/80 bg-[#14171D]/65 p-1.5 backdrop-blur-md">
              {SIZE_LABELS.map((item) => {
                const active = vehicleSize === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeVehicleSize(item.id)}
                    className={`min-h-[44px] flex-1 sm:flex-initial cursor-pointer px-3 py-2 text-left transition-all ${
                      active
                        ? "bg-[#C8A97E] text-[#0B0D10]"
                        : "text-[#94A3B8] hover:text-[#F5F5F7]"
                    }`}
                  >
                    <div className="whitespace-nowrap text-[11px] font-bold sm:text-xs">
                      {item.label}
                    </div>
                    <div
                      className={`whitespace-nowrap font-mono text-[9px] ${
                        active ? "text-[#0B0D10]/75" : "text-[#94A3B8]/70"
                      }`}
                    >
                      {item.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Clean 3-Column Service Cards */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {SERVICE_TIERS.map((tier) => {
            const isSelected = selectedTierId === tier.id;
            const livePrice = tier.pricesBySize[vehicleSize];

            return (
              <div
                key={tier.id}
                onClick={() => onSelectTier(tier.id)}
                className={`flex cursor-pointer flex-col justify-between border p-7 backdrop-blur-md transition-all ${
                  isSelected
                    ? "border-[#C8A97E] bg-[#14171D]/75 shadow-[0_0_40px_-15px_rgba(200,169,126,0.28)]"
                    : "border-[#2A2E35]/80 bg-[#14171D]/65 hover:border-[#C8A97E]/60"
                }`}
              >
                <div>
                  <h3 className="font-display text-3xl font-bold tracking-wide text-[#F5F5F7]">
                    {tier.name}
                  </h3>
                  <p className="mt-2 min-h-[2.5rem] text-xs leading-relaxed text-[#94A3B8]">
                    {tier.tagline}
                  </p>

                  {/* Pricing Box */}
                  <div className="mt-5 border-y border-[#2A2E35] py-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <span className="block font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                          Price Range
                        </span>
                        <span className="mt-1 block font-mono text-sm font-semibold text-[#F5F5F7]">
                          {tier.benchmarkInrRange}
                        </span>
                        <span className="block font-mono text-[11px] text-[#94A3B8]">
                          ({tier.benchmarkUsdRange})
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block font-mono text-[10px] tracking-wider text-[#C8A97E] uppercase">
                          Your Car Rate
                        </span>
                        <span className="mt-0.5 block font-display text-3xl font-bold text-[#C8A97E]">
                          {formatInr(livePrice)}
                        </span>
                        <span className="block font-mono text-[11px] text-[#94A3B8]">
                          ({formatUsdApprox(livePrice)} USD)
                        </span>
                      </div>
                    </div>
                  </div>

                  <ul className="mt-5 space-y-2.5">
                    {tier.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-xs text-[#F5F5F7]/90"
                      >
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C8A97E]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7">
                  <div
                    className={`flex w-full items-center justify-center border py-3 text-xs font-bold tracking-[0.16em] uppercase transition-all ${
                      isSelected
                        ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10]"
                        : "border-[#2A2E35] bg-[#0B0D10] text-[#F5F5F7]"
                    }`}
                  >
                    {isSelected ? "Selected Service" : "Select Service"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Toggleable Add-Ons + Dynamic Total Service Cost */}
        <div className="mt-8 border border-[#2A2E35]/80 bg-[#14171D]/65 p-6 backdrop-blur-md sm:p-8">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="flex-1">
              <div className="font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                Optional Add-Ons
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {ADD_ONS.map((addon) => {
                  const active = selectedAddonIds.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => onToggleAddon(addon.id)}
                      className={`flex cursor-pointer flex-col justify-between border p-4 text-left transition-all ${
                        active
                          ? "border-[#C8A97E] bg-[#0B0D10]/75"
                          : "border-[#2A2E35]/80 bg-[#0B0D10]/55 hover:border-[#C8A97E]/45"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F5F5F7]">
                          {addon.name}
                        </span>
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center border ${
                            active
                              ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10]"
                              : "border-[#2A2E35] text-[#94A3B8]"
                          }`}
                        >
                          {active ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Plus className="h-3 w-3" />
                          )}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-snug text-[#94A3B8]">
                        {addon.description}
                      </p>
                      <div className="mt-3 font-mono text-xs font-semibold text-[#C8A97E]">
                        +{formatInr(addon.priceInr)}{" "}
                        <span className="text-[10px] font-normal text-[#94A3B8]">
                          ({formatUsdApprox(addon.priceInr)})
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col justify-between border-t border-[#2A2E35] pt-6 lg:w-80 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
              <div>
                <span className="font-mono text-[10px] tracking-[0.18em] text-[#94A3B8] uppercase">
                  Total Service Cost
                </span>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-display text-4xl font-bold text-[#F5F5F7]">
                    {formatInr(totalServiceCost)}
                  </span>
                  <span className="font-mono text-xs text-[#C8A97E]">
                    ({formatUsdApprox(totalServiceCost)} USD)
                  </span>
                </div>
                <div className="mt-1 text-xs text-[#94A3B8]">
                  {activeTier.name} + {selectedAddonIds.length} Add-On
                  {selectedAddonIds.length === 1 ? "" : "s"}
                </div>
              </div>

              <button
                type="button"
                onClick={onProceedToBooking}
                className="mt-5 flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 border border-[#C8A97E] bg-[#C8A97E] px-5 py-3.5 text-xs font-bold tracking-[0.16em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93]"
              >
                <span>Book Slot (₹1,000 Advance)</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
