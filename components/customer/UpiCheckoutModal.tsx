"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Receipt,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";
import {
  ADD_ONS,
  BOOKING_ADVANCE_INR,
  SERVICE_TIERS,
  ServiceTierId,
  formatInr,
  formatUsdApprox,
} from "@/data/mockData";

export interface CheckoutPayload {
  plate: string;
  customerName: string;
  vehicleName: string;
  tierId: ServiceTierId;
  addonIds: string[];
  basePriceInr: number;
  slotLabel: string;
}

interface UpiCheckoutModalProps {
  isOpen: boolean;
  payload: CheckoutPayload | null;
  onClose: () => void;
  onPaymentVerified: (
    totalAmountInr: number,
    advancePaidInr: number,
    balanceDueInr: number
  ) => Promise<void> | void;
  onSwitchToFactory?: () => void;
}

const QR_PATTERN = [
  "11111110101101111111",
  "10000010011001000001",
  "10111010110101011101",
  "10111010001101011101",
  "10111010101001011101",
  "10000010110101000001",
  "11111110101011111111",
  "00000000110100000000",
  "10110111001110110101",
  "01011000110011010010",
  "11101011000010111011",
  "00110100100101001100",
  "00000000101110110101",
  "11111110110010101011",
  "10000010011011010100",
  "10111010100101110011",
  "10111010011100101101",
  "10111010110011010010",
  "10000010010101101101",
  "11111110101100110111",
];

export default function UpiCheckoutModal({
  isOpen,
  payload,
  onClose,
  onPaymentVerified,
  onSwitchToFactory,
}: UpiCheckoutModalProps) {
  const [status, setStatus] = useState<"awaiting" | "verifying" | "verified">(
    "awaiting"
  );
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [selectedApp, setSelectedApp] = useState("GPay");

  if (!isOpen || !payload) return null;

  const tier =
    SERVICE_TIERS.find((t) => t.id === payload.tierId) ?? SERVICE_TIERS[0];
  const addons = ADD_ONS.filter((a) => payload.addonIds.includes(a.id));
  const addonsSum = addons.reduce((acc, a) => acc + a.priceInr, 0);
  const totalAmountInr = payload.basePriceInr + addonsSum;
  const advancePaidInr = Math.min(BOOKING_ADVANCE_INR, totalAmountInr);
  const balanceDueInr = Math.max(0, totalAmountInr - advancePaidInr);

  const upiId = "z3washfactory@okicici";

  const handleCopyUpi = () => {
    navigator.clipboard?.writeText(upiId);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 1800);
  };

  const handleVerifyPayment = async () => {
    setStatus("verifying");
    await onPaymentVerified(totalAmountInr, advancePaidInr, balanceDueInr);
    setStatus("verified");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D10]/85 p-4 backdrop-blur-xl">
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto border border-[#C8A97E]/45 bg-[#14171D] shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between border-b border-[#2A2E35] bg-[#0B0D10] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center border border-[#C8A97E] bg-[#14171D] font-display text-sm font-bold text-[#C8A97E]">
              Z3
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold tracking-[0.16em] text-[#F5F5F7] uppercase">
                  RAZORPAY · UPI ADVANCE CHECKOUT
                </span>
                <span className="inline-flex items-center gap-1 border border-[#C8A97E]/40 bg-[#C8A97E]/10 px-2 py-0.5 font-mono text-[9px] text-[#C8A97E]">
                  <ShieldCheck className="h-2.5 w-2.5" />
                  VERIFIED MERCHANT
                </span>
              </div>
              <p className="font-mono text-[10px] text-[#94A3B8]">
                SLOT: {payload.slotLabel} · GSTIN 33AAACZ3904K1Z8
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="cursor-pointer border border-[#2A2E35] p-1.5 text-[#94A3B8] transition-colors hover:border-[#C8A97E] hover:text-[#F5F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 divide-y divide-[#2A2E35] md:grid-cols-2 md:divide-x md:divide-y-0">
          {/* Left: Itemized Invoice */}
          <div className="flex flex-col justify-between p-6 sm:p-8">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                <Receipt className="h-3.5 w-3.5" />
                <span>Itemized Booking Invoice</span>
              </div>

              <div className="mt-4 border border-[#2A2E35] bg-[#0B0D10] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold tracking-wider text-[#C8A97E]">
                    {payload.plate}
                  </span>
                  <span className="font-mono text-[10px] text-[#94A3B8] uppercase">
                    {payload.slotLabel}
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-semibold text-[#F5F5F7]">
                  {payload.vehicleName}
                </div>
                <div className="text-xs text-[#94A3B8]">
                  Owner: {payload.customerName}
                </div>
              </div>

              <div className="mt-6 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-[#2A2E35] pb-3">
                  <div>
                    <div className="font-semibold text-[#F5F5F7]">
                      {tier.name}
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Base service package ({tier.durationMins}m)
                    </div>
                  </div>
                  <span className="font-mono font-semibold text-[#F5F5F7]">
                    {formatInr(payload.basePriceInr)}
                  </span>
                </div>

                {addons.map((addon) => (
                  <div
                    key={addon.id}
                    className="flex items-center justify-between border-b border-[#2A2E35] pb-3"
                  >
                    <div>
                      <div className="font-medium text-[#F5F5F7]">
                        + {addon.name}
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        Optional add-on
                      </div>
                    </div>
                    <span className="font-mono text-[#F5F5F7]">
                      {formatInr(addon.priceInr)}
                    </span>
                  </div>
                ))}

                <div className="flex items-center justify-between pt-1 text-[#F5F5F7]">
                  <span>Total Package + Add-Ons</span>
                  <span className="font-mono font-semibold">
                    {formatInr(totalAmountInr)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[#94A3B8]">
                  <span>Remaining Balance (Pay After Service)</span>
                  <span className="font-mono">{formatInr(balanceDueInr)}</span>
                </div>
              </div>
            </div>

            <div className="mt-8 border-t border-[#C8A97E]/40 pt-5">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-xs tracking-[0.16em] text-[#C8A97E] uppercase">
                  Booking Advance Due Now
                </span>
                <div className="text-right">
                  <span className="font-display text-4xl font-bold text-[#C8A97E]">
                    {formatInr(advancePaidInr)}
                  </span>
                  <span className="ml-2 font-mono text-xs text-[#94A3B8]">
                    ({formatUsdApprox(advancePaidInr)} USD)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: QR Frame & Simulated Payment Verified */}
          <div className="flex flex-col justify-between bg-[#0B0D10]/60 p-6 sm:p-8">
            {status === "verified" ? (
              <div className="flex flex-1 flex-col items-center justify-center py-4 text-center">
                <div className="flex h-16 w-16 items-center justify-center border border-emerald-500/60 bg-emerald-950/40 text-emerald-400">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <span className="mt-5 font-mono text-[10px] tracking-[0.22em] text-[#C8A97E] uppercase">
                  Razorpay Settlement Confirmed
                </span>
                <h3 className="mt-2 font-display text-3xl font-bold tracking-wide text-[#F5F5F7]">
                  PAYMENT VERIFIED
                </h3>
                <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#94A3B8]">
                  {formatInr(advancePaidInr)} booking advance settled via{" "}
                  {selectedApp} UPI. Your slot &amp; AI dirt photo are synced
                  to the Factory Portal.
                </p>

                <div className="mt-5 w-full border border-[#2A2E35] bg-[#14171D] p-4 text-left font-mono text-[11px]">
                  <div className="flex justify-between text-[#94A3B8]">
                    <span>Total Service Cost</span>
                    <span className="text-[#F5F5F7]">
                      {formatInr(totalAmountInr)}
                    </span>
                  </div>
                  <div className="mt-2 flex justify-between text-[#94A3B8]">
                    <span>Advance Paid</span>
                    <span className="text-emerald-400">
                      {formatInr(advancePaidInr)}
                    </span>
                  </div>
                  <div className="mt-2 flex justify-between text-[#94A3B8]">
                    <span>Remaining Balance</span>
                    <span className="text-[#C8A97E]">
                      {formatInr(balanceDueInr)}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex w-full flex-col gap-2.5">
                  {onSwitchToFactory && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSwitchToFactory();
                      }}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 border border-[#C8A97E] bg-[#C8A97E] py-3 text-xs font-bold tracking-[0.14em] text-[#0B0D10] uppercase transition-colors hover:bg-[#D9BC93]"
                    >
                      <span>View Live in Factory Portal</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full cursor-pointer border border-[#2A2E35] bg-[#14171D] py-2.5 text-xs font-semibold tracking-[0.14em] text-[#F5F5F7] uppercase transition-colors hover:border-[#C8A97E]"
                  >
                    Return to Customer Portal
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-col items-center text-center">
                  <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>Scan to Pay {formatInr(advancePaidInr)} Advance</span>
                  </div>

                  {/* QR Code Frame */}
                  <div className="relative mt-4 border border-[#C8A97E]/60 bg-[#0B0D10] p-4 shadow-[0_0_30px_-10px_rgba(200,169,126,0.25)]">
                    <div className="relative grid grid-cols-[repeat(20,minmax(0,1fr))] gap-[2px] bg-[#0B0D10] p-2">
                      {QR_PATTERN.flatMap((row, rIdx) =>
                        row
                          .split("")
                          .map((cell, cIdx) => (
                            <span
                              key={`${rIdx}-${cIdx}`}
                              className={`h-2 w-2 ${
                                cell === "1" ? "bg-[#C8A97E]" : "bg-transparent"
                              }`}
                            />
                          ))
                      )}
                      <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-[#C8A97E] bg-[#0B0D10] font-display text-sm font-bold text-[#C8A97E]">
                        Z3
                      </div>
                    </div>
                  </div>

                  {/* UPI ID */}
                  <div className="mt-5 flex w-full items-center justify-between border border-[#2A2E35] bg-[#14171D] px-3.5 py-2.5">
                    <div className="text-left">
                      <span className="block font-mono text-[9px] tracking-wider text-[#94A3B8] uppercase">
                        Merchant UPI ID
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#F5F5F7]">
                        {upiId}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="inline-flex cursor-pointer items-center gap-1 border border-[#2A2E35] bg-[#0B0D10] px-2.5 py-1 font-mono text-[10px] text-[#C8A97E] transition-colors hover:border-[#C8A97E]"
                    >
                      {copiedUpi ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>COPIED</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>COPY</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="mt-4 flex w-full items-center justify-between gap-2">
                    {["GPay", "PhonePe", "Paytm", "BHIM"].map((app) => (
                      <button
                        key={app}
                        type="button"
                        onClick={() => setSelectedApp(app)}
                        className={`flex-1 cursor-pointer border py-1.5 font-mono text-[10px] tracking-wider uppercase transition-all ${
                          selectedApp === app
                            ? "border-[#C8A97E] bg-[#C8A97E]/15 text-[#C8A97E]"
                            : "border-[#2A2E35] bg-[#14171D] text-[#94A3B8] hover:text-[#F5F5F7]"
                        }`}
                      >
                        {app}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleVerifyPayment}
                  disabled={status === "verifying"}
                  className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2 border border-[#C8A97E] bg-[#C8A97E] py-3.5 text-xs font-bold tracking-[0.16em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93] disabled:opacity-70"
                >
                  {status === "verifying" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Verifying &amp; Saving to Supabase...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      <span>Simulate UPI Scan &amp; Verify</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
