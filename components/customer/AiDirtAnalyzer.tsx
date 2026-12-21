"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Plus,
  RefreshCw,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  ADD_ONS,
  DirtSeverity,
  SAMPLE_VEHICLES,
  SERVICE_TIERS,
  ServiceTierId,
  VehicleSize,
  addonIdsFromNames,
  formatInr,
  formatUsdApprox,
  tierIdFromName,
} from "@/data/mockData";
import { uploadImageToCarScans } from "@/lib/supabaseClient";
import type { AnalyzeCarResponse } from "@/app/api/analyze-car/route";

export interface AnalyzedPackagePayload {
  imageUrl: string;
  vehicleName: string;
  plate: string;
  vehicleSize: VehicleSize;
  recommendedTierId: ServiceTierId;
  recommendedAddonIds: string[];
  dirtLevel: DirtSeverity;
  issues: string[];
  suggestedAddOns: string[];
}

interface AiDirtAnalyzerProps {
  onBookPackage: (payload: AnalyzedPackagePayload) => void;
}

interface DisplayFinding {
  id: string;
  xPercent: number;
  yPercent: number;
  zone: string;
  finding: string;
  severityPercent: number;
}

const PIN_POSITIONS = [
  { xPercent: 28, yPercent: 52 },
  { xPercent: 50, yPercent: 40 },
  { xPercent: 68, yPercent: 56 },
  { xPercent: 40, yPercent: 62 },
];

function blobToCompressedJpegDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(blob);
    img.onload = () => {
      const maxWidth = 960;
      const scale = Math.min(1, maxWidth / (img.width || maxWidth));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to load image"));
    };
    img.src = objectUrl;
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return blobToCompressedJpegDataUrl(file);
}

async function localPathToDataUrl(path: string): Promise<string> {
  const res = await fetch(path);
  const blob = await res.blob();
  return blobToCompressedJpegDataUrl(blob);
}

export default function AiDirtAnalyzer({ onBookPackage }: AiDirtAnalyzerProps) {
  const [selectedId, setSelectedId] = useState<string>(SAMPLE_VEHICLES[0].id);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(
    null
  );
  const [uploadedStorageUrl, setUploadedStorageUrl] = useState<string | null>(
    null
  );
  const [uploadedDataUri, setUploadedDataUri] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<
    "idle" | "uploading" | "synced" | "local"
  >("idle");
  const [uploadedName, setUploadedName] = useState<string>("");
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [activeAnnotationId, setActiveAnnotationId] = useState<string | null>(
    null
  );
  const [aiError, setAiError] = useState<string | null>(null);

  // Live OpenRouter result (null when showing preset defaults until scanned)
  const [liveAnalysis, setLiveAnalysis] = useState<AnalyzeCarResponse | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement>(null);

  const isCustomUpload = selectedId === "custom-upload" && uploadedPreviewUrl;
  const activePreset =
    SAMPLE_VEHICLES.find((v) => v.id === selectedId) ?? SAMPLE_VEHICLES[0];

  const activeImageSrc = isCustomUpload
    ? uploadedStorageUrl || uploadedPreviewUrl
    : activePreset.imagePath;

  const currentDirtLevel: DirtSeverity = liveAnalysis
    ? liveAnalysis.dirtLevel
    : activePreset.dirtLevel;

  const currentFindings: DisplayFinding[] = liveAnalysis
    ? liveAnalysis.issues.map((issue, idx) => ({
        id: `ai-${idx}`,
        xPercent: PIN_POSITIONS[idx % PIN_POSITIONS.length].xPercent,
        yPercent: PIN_POSITIONS[idx % PIN_POSITIONS.length].yPercent,
        zone: issue.zone,
        finding: issue.finding,
        severityPercent: issue.severityPercent,
      }))
    : activePreset.annotations;

  const recommendedTierId: ServiceTierId = liveAnalysis
    ? tierIdFromName(liveAnalysis.recommendedTier)
    : activePreset.recommendedTierId;

  const recommendedAddonIds: string[] = liveAnalysis
    ? addonIdsFromNames(liveAnalysis.suggestedAddOns)
    : activePreset.recommendedAddonIds;

  const recommendedTier =
    SERVICE_TIERS.find((t) => t.id === recommendedTierId) ?? SERVICE_TIERS[0];
  const recommendedAddons = ADD_ONS.filter((a) =>
    recommendedAddonIds.includes(a.id)
  );

  const activeSummary = liveAnalysis
    ? liveAnalysis.summary
    : activePreset.aiSummary;

  const recommendedTotalInr =
    recommendedTier.pricesBySize[activePreset.vehicleSize] +
    recommendedAddons.reduce((sum, a) => sum + a.priceInr, 0);

  const runOpenRouterVision = async (
    imageForVision: string,
    vehicleName?: string
  ) => {
    setIsScanning(true);
    setAiError(null);
    setActiveAnnotationId(null);

    try {
      const res = await fetch("/api/analyze-car", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: imageForVision,
          vehicleName,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "OpenRouter vision analysis failed.");
      }
      setLiveAnalysis(data as AnalyzeCarResponse);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Unable to run AI scan right now."
      );
    } finally {
      setIsScanning(false);
    }
  };

  const handleSelectPreset = (id: string) => {
    setSelectedId(id);
    setLiveAnalysis(null);
    setAiError(null);
    setIsScanning(true);
    setTimeout(() => setIsScanning(false), 650);
  };

  const handleReScanWithOpenRouter = async () => {
    if (isCustomUpload) {
      const targetUrl = uploadedStorageUrl || uploadedDataUri;
      if (targetUrl) {
        await runOpenRouterVision(targetUrl, uploadedName || "Customer Car");
      }
      return;
    }

    try {
      setIsScanning(true);
      const dataUri = await localPathToDataUrl(activePreset.imagePath);
      await runOpenRouterVision(dataUri, activePreset.name);
    } catch {
      setIsScanning(false);
      setAiError("Could not encode preset image for live AI inspection.");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const localUrl = URL.createObjectURL(file);
    setUploadedPreviewUrl(localUrl);
    setUploadedStorageUrl(null);
    setUploadedName(file.name);
    setSelectedId("custom-upload");
    setUploadStatus("uploading");
    setLiveAnalysis(null);

    const [dataUri, uploadRes] = await Promise.all([
      fileToDataUrl(file),
      uploadImageToCarScans(file, "bookings", file.name),
    ]);

    setUploadedDataUri(dataUri);

    if (uploadRes.publicUrl) {
      setUploadedStorageUrl(uploadRes.publicUrl);
      setUploadStatus("synced");
    } else {
      setUploadStatus("local");
    }

    // Send the real Supabase Storage public URL (or base64 data URI) to OpenRouter Vision
    const imageForVision = uploadRes.publicUrl || dataUri;
    await runOpenRouterVision(imageForVision, file.name);
  };

  const handleBookClick = () => {
    onBookPackage({
      imageUrl: activeImageSrc,
      vehicleName: isCustomUpload
        ? `Customer Car (${uploadedName.slice(0, 18) || "Uploaded Photo"})`
        : activePreset.name,
      plate: isCustomUpload ? "TN-09-BX-2145" : activePreset.plate,
      vehicleSize: activePreset.vehicleSize,
      recommendedTierId,
      recommendedAddonIds,
      dirtLevel: currentDirtLevel,
      issues: currentFindings.map((f) => `${f.zone}: ${f.finding}`),
      suggestedAddOns: recommendedAddons.map((a) => a.name),
    });
  };

  return (
    <section
      id="ai-analyzer"
      className="w-full overflow-x-hidden border-t border-[#2A2E35]/70 bg-transparent py-24"
    >
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12">
        {/* Section Header */}
        <div className="mb-10 flex flex-col justify-between gap-6 border-b border-[#2A2E35]/70 pb-8 lg:flex-row lg:items-end">
          <div className="drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
            <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
              02 // OPENROUTER VISION DIAGNOSTICS
            </span>
            <h2 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#F5F5F7] sm:text-5xl">
              AI DIRT &amp; CONDITION ANALYZER
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#E2E8F0]">
              Upload any dirty car photo or switch sample Indian vehicles. Our
              OpenRouter vision inspector evaluates real dust, mud, stains, or
              swirl wear and recommends only the service tier you actually need.
            </p>
          </div>

          {/* Sample Vehicle Switcher & Upload */}
          <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            {SAMPLE_VEHICLES.map((vehicle) => {
              const selected = selectedId === vehicle.id;
              return (
                <button
                  key={vehicle.id}
                  type="button"
                  onClick={() => handleSelectPreset(vehicle.id)}
                  className={`min-h-[44px] cursor-pointer border px-3 py-2 text-left backdrop-blur-md transition-all sm:px-3.5 ${
                    selected
                      ? "border-[#C8A97E] bg-[#14171D]/80 text-[#F5F5F7]"
                      : "border-[#2A2E35]/80 bg-[#14171D]/65 text-[#94A3B8] hover:border-[#C8A97E]/50 hover:text-[#F5F5F7]"
                  }`}
                >
                  <div className="truncate text-xs font-semibold">
                    {vehicle.name}
                  </div>
                  <div className="font-mono text-[10px] text-[#C8A97E]">
                    {vehicle.plate}
                  </div>
                </button>
              );
            })}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 border px-3.5 py-3 text-xs font-semibold tracking-wider uppercase backdrop-blur-md transition-all sm:px-4 ${
                isCustomUpload
                  ? "border-[#C8A97E] bg-[#C8A97E] text-[#0B0D10]"
                  : "border-[#C8A97E]/65 bg-[#14171D]/65 text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0B0D10]"
              }`}
            >
              <Upload className="h-3.5 w-3.5 shrink-0" />
              <span>Upload Photo</span>
            </button>
          </div>
        </div>

        {/* Analyzer Split Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 7 Cols: Optical Scanner */}
          <div className="flex flex-col border border-[#2A2E35]/80 bg-[#14171D]/65 backdrop-blur-md lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E35] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <Cpu className="h-4 w-4 text-[#C8A97E]" />
                <span className="font-mono text-[11px] tracking-[0.16em] text-[#F5F5F7] uppercase">
                  {isScanning
                    ? "OPENROUTER VISION INSPECTING IMAGE..."
                    : liveAnalysis
                      ? `LIVE AI DIAGNOSIS · ${currentDirtLevel.toUpperCase()} DIRT`
                      : `PRESET INSPECTION · ${currentDirtLevel.toUpperCase()} DIRT`}
                </span>
                {isCustomUpload && uploadStatus === "synced" && (
                  <span className="inline-flex items-center gap-1 border border-emerald-500/40 bg-emerald-950/30 px-2 py-0.5 font-mono text-[9px] text-emerald-300">
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    CAR-SCANS SYNCED
                  </span>
                )}
                {isCustomUpload && uploadStatus === "uploading" && (
                  <span className="border border-[#C8A97E]/40 bg-[#0B0D10] px-2 py-0.5 font-mono text-[9px] text-[#C8A97E]">
                    UPLOADING...
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleReScanWithOpenRouter}
                disabled={isScanning}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-[#2A2E35] bg-[#0B0D10] px-3 py-1 font-mono text-[10px] tracking-wider text-[#C8A97E] uppercase transition-colors hover:border-[#C8A97E] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isScanning ? "animate-spin" : ""}`}
                />
                <span>Run Live AI Scan</span>
              </button>
            </div>

            <div className="relative aspect-video w-full overflow-hidden bg-[#0B0D10]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeImageSrc}
                alt={isCustomUpload ? "Uploaded Vehicle" : activePreset.name}
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0D10]/80 via-transparent to-[#0B0D10]/30" />

              <div className="pointer-events-none absolute top-4 left-4 h-6 w-6 border-t-2 border-l-2 border-[#C8A97E]/75" />
              <div className="pointer-events-none absolute top-4 right-4 h-6 w-6 border-t-2 border-r-2 border-[#C8A97E]/75" />
              <div className="pointer-events-none absolute bottom-4 left-4 h-6 w-6 border-b-2 border-l-2 border-[#C8A97E]/75" />
              <div className="pointer-events-none absolute right-4 bottom-4 h-6 w-6 border-r-2 border-b-2 border-[#C8A97E]/75" />

              <div
                className={`pointer-events-none absolute right-0 left-0 h-[2px] bg-gradient-to-r from-transparent via-[#C8A97E] to-transparent shadow-[0_0_24px_4px_rgba(200,169,126,0.65)] animate-scan-beam ${
                  isScanning ? "opacity-100" : "opacity-55"
                }`}
              />

              {!isScanning &&
                currentFindings.map((item) => {
                  const isFocused = activeAnnotationId === item.id;
                  return (
                    <div
                      key={item.id}
                      style={{
                        left: `${item.xPercent}%`,
                        top: `${item.yPercent}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setActiveAnnotationId(isFocused ? null : item.id)
                        }
                        className="group relative flex cursor-pointer items-center gap-2"
                      >
                        <span className="relative flex h-4 w-4 items-center justify-center">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#C8A97E] opacity-55" />
                          <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-[#0B0D10] bg-[#C8A97E]" />
                        </span>
                        <span
                          className={`max-w-[200px] border px-2.5 py-1 text-left backdrop-blur-md transition-all ${
                            isFocused
                              ? "border-[#C8A97E] bg-[#0B0D10]/95 shadow-lg"
                              : "border-[#C8A97E]/50 bg-[#0B0D10]/85 group-hover:border-[#C8A97E]"
                          }`}
                        >
                          <span className="block truncate font-mono text-[9px] tracking-wider text-[#C8A97E] uppercase">
                            {item.zone}
                          </span>
                          <span className="block truncate text-[11px] font-semibold text-[#F5F5F7]">
                            {item.finding}
                          </span>
                        </span>
                      </button>
                    </div>
                  );
                })}
            </div>

            {aiError && (
              <div className="flex items-center gap-2 border-t border-amber-500/40 bg-amber-950/30 px-5 py-2.5 text-xs text-amber-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{aiError}</span>
              </div>
            )}

            {/* Dynamic Issues Breakdown */}
            <div className="grid grid-cols-1 divide-y divide-[#2A2E35] border-t border-[#2A2E35] sm:grid-cols-2 lg:grid-cols-3 sm:divide-x sm:divide-y-0">
              {currentFindings.slice(0, 3).map((ann) => (
                <div
                  key={ann.id}
                  onMouseEnter={() => setActiveAnnotationId(ann.id)}
                  onMouseLeave={() => setActiveAnnotationId(null)}
                  className="p-4 transition-colors hover:bg-[#1A1E26]"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                      {ann.zone}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#C8A97E]">
                      {ann.severityPercent}%
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[#F5F5F7]">
                    {ann.finding}
                  </div>
                  <div className="mt-2.5 h-1 w-full bg-[#0B0D10]">
                    <div
                      className="h-full bg-[#C8A97E] transition-all duration-500"
                      style={{ width: `${ann.severityPercent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right 5 Cols: Auto-Recommendation Card */}
          <div className="flex flex-col justify-between border border-[#C8A97E]/50 bg-[#14171D]/65 p-6 backdrop-blur-md sm:p-7 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between border-b border-[#2A2E35] pb-4">
                <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Recommended Package
                </span>
                <span className="border border-[#C8A97E]/50 bg-[#0B0D10] px-2.5 py-0.5 font-mono text-[10px] text-[#C8A97E] uppercase">
                  Dirt: {currentDirtLevel}
                </span>
              </div>

              <div className="mt-5">
                <div className="font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                  Best Matching Tier
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-3xl font-bold tracking-wide text-[#F5F5F7]">
                    {recommendedTier.name}
                  </h3>
                  <div className="text-right">
                    <div className="font-mono text-xl font-bold text-[#C8A97E]">
                      {formatInr(recommendedTotalInr)}
                    </div>
                    <div className="font-mono text-[11px] text-[#94A3B8]">
                      ({formatUsdApprox(recommendedTotalInr)} USD)
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#94A3B8]">
                  {activeSummary}
                </p>
              </div>

              {/* Detected Findings List */}
              <div className="mt-6 space-y-2.5 border border-[#2A2E35] bg-[#0B0D10] p-4">
                <div className="font-mono text-[10px] tracking-[0.16em] text-[#C8A97E] uppercase">
                  Detected Condition Notes ({currentFindings.length})
                </div>
                {currentFindings.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-start justify-between gap-3 text-xs"
                  >
                    <span className="text-[#94A3B8]">{f.zone}</span>
                    <span className="text-right font-mono text-[#F5F5F7]">
                      {f.finding}
                    </span>
                  </div>
                ))}
              </div>

              {/* Suggested Add-Ons */}
              <div className="mt-5">
                <span className="block font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                  Suggested Add-Ons
                </span>
                {recommendedAddons.length > 0 ? (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {recommendedAddons.map((addon) => (
                      <span
                        key={addon.id}
                        className="inline-flex items-center gap-1.5 border border-[#2A2E35] bg-[#0B0D10] px-2.5 py-1 text-[11px] text-[#F5F5F7]"
                      >
                        <Plus className="h-3 w-3 text-[#C8A97E]" />
                        <span>{addon.name}</span>
                        <span className="font-mono text-[#C8A97E]">
                          {formatInr(addon.priceInr)}
                        </span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 font-mono text-[11px] text-[#94A3B8]">
                    None required — base wash covers detected condition.
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleBookClick}
              disabled={isScanning}
              className="mt-7 flex w-full cursor-pointer items-center justify-center gap-2.5 border border-[#C8A97E] bg-[#C8A97E] py-3.5 text-xs font-bold tracking-[0.16em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93] disabled:opacity-60"
            >
              <span>Book This Package</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
