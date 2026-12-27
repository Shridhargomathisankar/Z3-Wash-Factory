"use client";

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Check,
  Copy,
  FileSpreadsheet,
  Minus,
  Plus,
  Printer,
  Send,
  X,
} from "lucide-react";
import { StockItem, formatInr } from "@/data/mockData";

interface StockReorderBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  stock: StockItem[];
}

interface CatalogPricing {
  unitLabel: string;
  unitRateInr: number;
  defaultQty: number;
}

function getCatalogPricing(item: StockItem): CatalogPricing {
  const lower = item.name.toLowerCase();
  if (lower.includes("snow")) {
    return { unitLabel: "20L Jerrycan", unitRateInr: 1900, defaultQty: 2 };
  }
  if (lower.includes("shampoo")) {
    return { unitLabel: "20L Jerrycan", unitRateInr: 1600, defaultQty: 2 };
  }
  if (lower.includes("ceramic")) {
    return { unitLabel: "Sealed Kit", unitRateInr: 750, defaultQty: 15 };
  }
  return { unitLabel: "Pack (10 Towels)", unitRateInr: 120, defaultQty: 20 };
}

function formatPoDate(date: Date): { poCode: string; readableDate: string } {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const readableDate = date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  return {
    poCode: `Z3-PO-${yyyy}-${mm}${dd}`,
    readableDate,
  };
}

export default function StockReorderBillModal({
  isOpen,
  onClose,
  stock,
}: StockReorderBillModalProps) {
  const { poCode, readableDate } = useMemo(() => formatPoDate(new Date()), []);

  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    stock.forEach((item) => {
      init[item.id] = getCatalogPricing(item).defaultQty;
    });
    return init;
  });

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    stock.forEach((item) => {
      // Auto pre-select Urgent Refill (< 20%) items
      init[item.id] = item.percent < 20;
    });
    return init;
  });

  const [showOptimalStock, setShowOptimalStock] = useState<boolean>(false);
  const [copiedPo, setCopiedPo] = useState<boolean>(false);
  const [sentSupplier, setSentSupplier] = useState<boolean>(false);

  if (!isOpen || typeof document === "undefined") return null;

  const urgentItems = stock.filter((item) => item.percent < 20);
  const watchlistItems = stock.filter(
    (item) => item.percent >= 20 && item.percent < 35
  );
  const optimalItems = stock.filter((item) => item.percent >= 35);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const adjustQty = (id: string, delta: number) => {
    setQuantities((prev) => {
      const current = prev[id] ?? 1;
      return { ...prev, [id]: Math.max(1, current + delta) };
    });
  };

  const activeBillLines = stock
    .filter((item) => selectedIds[item.id])
    .map((item) => {
      const pricing = getCatalogPricing(item);
      const qty = quantities[item.id] ?? pricing.defaultQty;
      const lineTotal = qty * pricing.unitRateInr;
      const tierLabel =
        item.percent < 20
          ? "Urgent (<20%)"
          : item.percent < 35
            ? "Watchlist (20–34%)"
            : "Bundled";
      return {
        item,
        pricing,
        qty,
        lineTotal,
        tierLabel,
      };
    });

  const subtotal = activeBillLines.reduce((acc, l) => acc + l.lineTotal, 0);
  const cgst = Math.round(subtotal * 0.09);
  const sgst = Math.round(subtotal * 0.09);
  const grandTotal = subtotal + cgst + sgst;

  const buildPlainPoSummary = () => {
    const linesText = activeBillLines
      .map(
        (l, idx) =>
          `${idx + 1}. ${l.item.name} (${l.qty} × ${l.pricing.unitLabel} @ ${formatInr(l.pricing.unitRateInr)}) = ${formatInr(l.lineTotal)}`
      )
      .join("\n");

    return [
      `Z3 WASH FACTORY — PURCHASE ORDER`,
      `PO Ref: ${poCode} | Date: ${readableDate}`,
      `Deliver To: Z3 Wash Factory Studio, Chennai`,
      `----------------------------------------`,
      linesText || "No line items selected.",
      `----------------------------------------`,
      `Subtotal: ${formatInr(subtotal)}`,
      `CGST (9%): ${formatInr(cgst)}`,
      `SGST (9%): ${formatInr(sgst)}`,
      `GRAND TOTAL: ${formatInr(grandTotal)}`,
    ].join("\n");
  };

  const handlePrintPdf = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  const handleSendToSupplier = () => {
    if (activeBillLines.length === 0) return;
    const text = encodeURIComponent(buildPlainPoSummary());
    setSentSupplier(true);
    if (typeof window !== "undefined") {
      window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
    }
  };

  const handleCopySummary = async () => {
    if (activeBillLines.length === 0) return;
    try {
      await navigator.clipboard.writeText(buildPlainPoSummary());
      setCopiedPo(true);
      setTimeout(() => setCopiedPo(false), 2600);
    } catch {
      setCopiedPo(true);
      setTimeout(() => setCopiedPo(false), 2600);
    }
  };

  const renderItemControlRow = (
    item: StockItem,
    badgeType: "urgent" | "watchlist" | "optimal"
  ) => {
    const pricing = getCatalogPricing(item);
    const checked = Boolean(selectedIds[item.id]);
    const qty = quantities[item.id] ?? pricing.defaultQty;
    const lineTotal = qty * pricing.unitRateInr;

    return (
      <div
        key={item.id}
        className={`flex flex-col justify-between gap-3 border p-3 transition-colors sm:flex-row sm:items-center ${
          checked
            ? "border-[#C8A97E]/70 bg-[#0B0D10]"
            : "border-[#2A2E35] bg-[#0B0D10]/55 opacity-80"
        }`}
      >
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => toggleSelect(item.id)}
            className="mt-1 h-4 w-4 accent-[#C8A97E]"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#F5F5F7]">
                {item.name}
              </span>
              {badgeType === "urgent" && (
                <span className="border border-rose-500/60 bg-rose-950/50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-rose-300 uppercase">
                  Urgent · {item.percent}%
                </span>
              )}
              {badgeType === "watchlist" && (
                <span className="border border-amber-500/50 bg-amber-950/40 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300 uppercase">
                  Watchlist · {item.percent}%
                </span>
              )}
              {badgeType === "optimal" && (
                <span className="border border-[#2A2E35] bg-[#14171D] px-1.5 py-0.5 font-mono text-[9px] text-[#94A3B8] uppercase">
                  Optimal · {item.percent}%
                </span>
              )}
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#94A3B8]">
              {formatInr(pricing.unitRateInr)} / {pricing.unitLabel}
            </div>
          </div>
        </label>

        {/* Editable - / + Quantity Controls & Line Total */}
        <div className="flex items-center justify-between gap-4 sm:justify-end">
          <div className="inline-flex items-center border border-[#2A2E35] bg-[#14171D]">
            <button
              type="button"
              onClick={() => adjustQty(item.id, -1)}
              aria-label={`Decrease ${item.name} quantity`}
              className="flex h-7 w-7 cursor-pointer items-center justify-center text-[#94A3B8] hover:text-[#C8A97E]"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="min-w-[2.2rem] text-center font-mono text-xs font-bold text-[#F5F5F7]">
              {qty}
            </span>
            <button
              type="button"
              onClick={() => adjustQty(item.id, 1)}
              aria-label={`Increase ${item.name} quantity`}
              className="flex h-7 w-7 cursor-pointer items-center justify-center text-[#94A3B8] hover:text-[#C8A97E]"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          <div className="min-w-[78px] text-right font-mono text-xs font-bold text-[#C8A97E]">
            {formatInr(lineTotal)}
          </div>
        </div>
      </div>
    );
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Automated Stock Refill Purchase Order Generator"
      className="fixed inset-0 z-[99999999] flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-md sm:p-5"
    >
      <div className="relative max-h-[94vh] w-full max-w-6xl overflow-y-auto border border-[#C8A97E]/50 bg-[#14171D] shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#2A2E35] bg-[#0B0D10]/80 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center border border-[#C8A97E]/60 bg-[#14171D] text-[#C8A97E]">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <span className="font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                STOCKROOM // AUTOMATED REFILL &amp; PO GENERATOR
              </span>
              <h3 className="font-display text-2xl font-bold tracking-wide text-[#F5F5F7]">
                PURCHASE ORDER BILL ({poCode})
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Purchase Order modal"
            className="flex h-9 w-9 cursor-pointer items-center justify-center border border-[#2A2E35] bg-[#0B0D10] text-[#94A3B8] hover:border-[#C8A97E] hover:text-[#F5F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Two-Column Body: Left Configurator (Dark) + Right Print-Ready PO Sheet (Clean White) */}
        <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-12 sm:p-6">
          {/* Left 6 Cols: Two-Tier Smart Bill Grouping */}
          <div className="space-y-5 lg:col-span-6">
            {/* Tier 1: Urgent Refill / Buy Now (< 20%) */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-rose-300 uppercase">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Urgent Refill / Buy Now (&lt; 20% Stock)
                </span>
                <span className="font-mono text-[10px] text-[#94A3B8]">
                  {urgentItems.length} item(s)
                </span>
              </div>

              {urgentItems.length === 0 ? (
                <div className="border border-dashed border-[#2A2E35] bg-[#0B0D10]/50 px-4 py-4 font-mono text-[11px] text-[#94A3B8]">
                  All critical chemicals are currently above 20%.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {urgentItems.map((item) =>
                    renderItemControlRow(item, "urgent")
                  )}
                </div>
              )}
            </div>

            {/* Tier 2: Upcoming Refill / Watchlist (20% - 34%) */}
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                  Upcoming Refill / Watchlist (20% – 34%)
                </span>
                <span className="font-mono text-[10px] text-[#94A3B8]">
                  Bundle to save delivery
                </span>
              </div>

              {watchlistItems.length === 0 ? (
                <div className="border border-dashed border-[#2A2E35] bg-[#0B0D10]/50 px-4 py-3 font-mono text-[11px] text-[#94A3B8]">
                  No consumables currently in the 20%–34% watchlist window.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {watchlistItems.map((item) =>
                    renderItemControlRow(item, "watchlist")
                  )}
                </div>
              )}
            </div>

            {/* Optional Bundling of Healthy Stock (>= 35%) */}
            {optimalItems.length > 0 && (
              <div className="border-t border-[#2A2E35] pt-3">
                <button
                  type="button"
                  onClick={() => setShowOptimalStock((v) => !v)}
                  className="cursor-pointer font-mono text-[10px] font-semibold tracking-wider text-[#C8A97E] uppercase hover:underline"
                >
                  {showOptimalStock
                    ? "− Hide Optimal Stock Items (≥35%)"
                    : `+ Bundle Optimal Stock Items (${optimalItems.length})`}
                </button>
                {showOptimalStock && (
                  <div className="mt-3 space-y-2.5">
                    {optimalItems.map((item) =>
                      renderItemControlRow(item, "optimal")
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Three One-Click Action Buttons */}
            <div className="grid grid-cols-1 gap-2.5 border-t border-[#2A2E35] pt-4 sm:grid-cols-3">
              <button
                type="button"
                onClick={handlePrintPdf}
                disabled={activeBillLines.length === 0}
                className="flex min-h-[42px] cursor-pointer items-center justify-center gap-2 border border-[#C8A97E] bg-[#C8A97E] px-3 py-2.5 font-mono text-[10px] font-bold tracking-wider text-[#0B0D10] uppercase transition-colors hover:bg-[#D9BC93] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" />
                <span>Print / Save PDF Bill</span>
              </button>

              <button
                type="button"
                onClick={handleSendToSupplier}
                disabled={activeBillLines.length === 0}
                className="flex min-h-[42px] cursor-pointer items-center justify-center gap-2 border border-[#C8A97E]/70 bg-[#0B0D10] px-3 py-2.5 font-mono text-[10px] font-bold tracking-wider text-[#C8A97E] uppercase transition-colors hover:bg-[#C8A97E] hover:text-[#0B0D10] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {sentSupplier ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>Sent to Supplier</span>
                  </>
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5 shrink-0" />
                    <span>Send to Supplier</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopySummary}
                disabled={activeBillLines.length === 0}
                className="flex min-h-[42px] cursor-pointer items-center justify-center gap-2 border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 font-mono text-[10px] font-semibold tracking-wider text-[#F5F5F7] uppercase transition-colors hover:border-[#C8A97E] hover:text-[#C8A97E] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {copiedPo ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>PO Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 shrink-0" />
                    <span>Copy PO Summary</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right 6 Cols: Clean White Print-Ready Purchase Order Sheet */}
          <div className="lg:col-span-6">
            <div
              id="z3-po-printable"
              className="border border-slate-300 bg-white p-6 text-slate-900 shadow-xl"
            >
              {/* Printable PO Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
                <div>
                  <div className="font-mono text-[10px] font-bold tracking-[0.22em] text-slate-500 uppercase">
                    Z3 CONNECT // AUTOMOTIVE CARE
                  </div>
                  <h4 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900">
                    Z3 WASH FACTORY
                  </h4>
                  <p className="mt-1 text-xs text-slate-600">
                    Flagship Detailing Studio · OMR Road, Chennai 600097
                  </p>
                  <p className="font-mono text-[10px] text-slate-500">
                    GSTIN: 33AAACZ3026F1Z8
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <div className="inline-block bg-slate-900 px-2.5 py-1 font-mono text-[10px] font-bold tracking-widest text-white uppercase">
                    PURCHASE ORDER
                  </div>
                  <div className="mt-2 font-mono text-xs font-bold text-slate-900">
                    {poCode}
                  </div>
                  <div className="font-mono text-[11px] text-slate-600">
                    Date: {readableDate}
                  </div>
                </div>
              </div>

              {/* Vendor & Ship-To */}
              <div className="mt-4 grid grid-cols-1 gap-3 border-b border-slate-200 pb-4 text-xs sm:grid-cols-2">
                <div>
                  <span className="block font-mono text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                    Supplier / Vendor
                  </span>
                  <span className="mt-0.5 block font-semibold text-slate-900">
                    Z3 Detailing Chemicals &amp; Consumables
                  </span>
                  <span className="text-slate-600">
                    Industrial Estate, Guindy, Chennai
                  </span>
                </div>
                <div>
                  <span className="block font-mono text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                    Deliver To
                  </span>
                  <span className="mt-0.5 block font-semibold text-slate-900">
                    Z3 Wash Factory — Bay Stockroom
                  </span>
                  <span className="text-slate-600">
                    Priority Studio Replenishment
                  </span>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-300 font-mono text-[10px] text-slate-600 uppercase">
                      <th className="py-2 pr-2">Item &amp; Unit</th>
                      <th className="px-2 py-2 text-center">Qty</th>
                      <th className="px-2 py-2 text-right">Rate</th>
                      <th className="py-2 pl-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {activeBillLines.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-6 text-center text-slate-500"
                        >
                          Select at least one refill item on the left to
                          generate your PO bill.
                        </td>
                      </tr>
                    ) : (
                      activeBillLines.map((line) => (
                        <tr key={line.item.id}>
                          <td className="py-2.5 pr-2">
                            <div className="font-semibold text-slate-900">
                              {line.item.name}
                            </div>
                            <div className="font-mono text-[10px] text-slate-500">
                              {line.pricing.unitLabel} · {line.tierLabel}
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-center font-mono font-semibold text-slate-900">
                            {line.qty}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono text-slate-700">
                            {formatInr(line.pricing.unitRateInr)}
                          </td>
                          <td className="py-2.5 pl-2 text-right font-mono font-bold text-slate-900">
                            {formatInr(line.lineTotal)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Tax & Totals Breakdown (CGST 9% + SGST 9% = 18%) */}
              <div className="mt-4 border-t-2 border-slate-900 pt-3">
                <div className="ml-auto max-w-xs space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-slate-700">
                    <span>Subtotal</span>
                    <span className="font-mono font-semibold">
                      {formatInr(subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>CGST (9%)</span>
                    <span className="font-mono">{formatInr(cgst)}</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>SGST (9%)</span>
                    <span className="font-mono">{formatInr(sgst)}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-300 pt-2 text-sm font-extrabold text-slate-900">
                    <span>Grand Total (Incl. 18% GST)</span>
                    <span className="font-mono text-base">
                      {formatInr(grandTotal)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Signatory Footer */}
              <div className="mt-6 flex items-end justify-between border-t border-slate-200 pt-3 text-[10px] text-slate-500">
                <span>Generated by Z3 Wash Factory Control Tower</span>
                <span className="font-semibold text-slate-800">
                  Authorized Signatory
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
