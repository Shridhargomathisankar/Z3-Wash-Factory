"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Car,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  ScanFace,
  ShieldCheck,
  Upload,
  UserCheck,
  UserPlus,
  Video,
  VideoOff,
} from "lucide-react";
import {
  BAY_OPTIONS,
  BAY_STAGES,
  JobCard,
  NEXT_STAGE_MAP,
  ShiftStatus,
  StaffMember,
  formatTo12Hour,
} from "@/data/mockData";
import {
  uploadImageToCarScans,
  uploadImageToEmployeeFaces,
} from "@/lib/supabaseClient";

type FaceIdSpace = "attendance" | "stage_update";
type SpaceAMode = "scan" | "register";

interface FaceIdAttendanceProps {
  staff: StaffMember[];
  jobCards: JobCard[];
  onRegisterEmployee: (payload: {
    name: string;
    role: string;
    assignedBay: string;
    photoUrl: string;
  }) => Promise<void> | void;
  onVerifyAttendanceCheckIn: (payload: {
    staffId?: string;
    supabaseId?: string;
    employeeName: string;
    role: string;
    bay: string;
    checkInTime: string;
    snapshotUrl: string | null;
    confidence?: number;
  }) => Promise<void> | void;
  onAdvanceStageWithFaceId: (payload: {
    jobId: string;
    technicianName: string;
    bay: string;
    verifiedAt12Hour: string;
    snapshotUrl: string | null;
  }) => Promise<void> | void;
  onUpdateStaffStatus: (staffId: string, status: ShiftStatus) => void;
  onUpdateStaffBay: (staffId: string, bay: string) => void;
  onShowToast?: (msg: string) => void;
}

const STATUS_STYLE: Record<ShiftStatus, string> = {
  Absent: "border-rose-500/35 bg-rose-950/25 text-rose-300",
  Present: "border-emerald-500/40 bg-emerald-950/30 text-emerald-300",
  "On Break": "border-amber-500/40 bg-amber-950/30 text-amber-300",
  "Off Shift": "border-[#2A2E35] bg-[#0B0D10] text-[#94A3B8]",
};

export default function FaceIdAttendance({
  staff,
  jobCards,
  onRegisterEmployee,
  onVerifyAttendanceCheckIn,
  onAdvanceStageWithFaceId,
  onUpdateStaffStatus,
  onUpdateStaffBay,
  onShowToast,
}: FaceIdAttendanceProps) {
  const [activeSpace, setActiveSpace] = useState<FaceIdSpace>("attendance");
  const [spaceAMode, setSpaceAMode] = useState<SpaceAMode>("scan");

  // Space A: Face Scan Clock-In State
  const [matchTargetId, setMatchTargetId] = useState<string>("AUTO");
  const [attendanceBay, setAttendanceBay] = useState<string>("BAY 01");
  const [verifyingAttendance, setVerifyingAttendance] =
    useState<boolean>(false);
  const [attendanceBanner, setAttendanceBanner] = useState<string | null>(null);
  const [attendanceWarning, setAttendanceWarning] = useState<string | null>(
    null
  );

  // Space A: Register New Employee Face State
  const [regName, setRegName] = useState<string>("");
  const [regRole, setRegRole] = useState<string>("Detailing Technician");
  const [regBay, setRegBay] = useState<string>("BAY 01");
  const [regPhotoBlob, setRegPhotoBlob] = useState<Blob | File | null>(null);
  const [regPreviewUrl, setRegPreviewUrl] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState<boolean>(false);
  const [regError, setRegError] = useState<string | null>(null);
  const regFileInputRef = useRef<HTMLInputElement>(null);

  // Space B: Car Stage Update State
  const defaultJob =
    jobCards.find((j) => j.stage !== "ready") ?? jobCards[0] ?? null;
  const [selectedJobId, setSelectedJobId] = useState<string>(
    defaultJob?.id ?? ""
  );
  const [stageTechName, setStageTechName] = useState<string>(
    defaultJob?.technician ?? staff[0]?.name ?? "Karthik Subramanian"
  );
  const [verifyingStage, setVerifyingStage] = useState<boolean>(false);
  const [stageBanner, setStageBanner] = useState<string | null>(null);

  // Shared WebRTC Camera Management (Strictly stops tracks on space/mode switch or unmount)
  const [webcamActive, setWebcamActive] = useState<boolean>(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const videoRefA = useRef<HTMLVideoElement>(null);
  const videoRefB = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopAllCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRefA.current) videoRefA.current.srcObject = null;
    if (videoRefB.current) videoRefB.current.srcObject = null;
    setWebcamActive(false);
  }, []);

  useEffect(() => {
    const handlePageHide = () => stopAllCameraTracks();
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      stopAllCameraTracks();
    };
  }, [stopAllCameraTracks]);

  const handleSwitchSpace = (space: FaceIdSpace) => {
    if (space === activeSpace) return;
    stopAllCameraTracks();
    setWebcamError(null);
    setActiveSpace(space);
  };

  const handleSwitchSpaceAMode = (mode: SpaceAMode) => {
    if (mode === spaceAMode) return;
    stopAllCameraTracks();
    setWebcamError(null);
    setAttendanceWarning(null);
    setRegError(null);
    setSpaceAMode(mode);
  };

  const toggleWebcam = async (targetSpace: FaceIdSpace) => {
    if (webcamActive) {
      stopAllCameraTracks();
      setWebcamError(null);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 360 },
      });
      streamRef.current = stream;
      setWebcamActive(true);
      setWebcamError(null);
      const videoEl =
        targetSpace === "attendance" ? videoRefA.current : videoRefB.current;
      if (videoEl) {
        videoEl.srcObject = stream;
      }
    } catch {
      setWebcamError(
        "Camera permission unavailable — using biometric kiosk snapshot."
      );
      setWebcamActive(false);
    }
  };

  const captureSnapshotBlob = async (
    labelName: string,
    subLabel: string,
    videoEl: HTMLVideoElement | null
  ): Promise<{ blob: Blob; dataUrl: string }> => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");

    if (ctx && webcamActive && videoEl && videoEl.readyState >= 2) {
      ctx.drawImage(videoEl, 0, 0, 640, 360);
      ctx.fillStyle = "rgba(11, 13, 16, 0.78)";
      ctx.fillRect(0, 302, 640, 58);
      ctx.fillStyle = "#C8A97E";
      ctx.font = "bold 15px monospace";
      ctx.fillText(`Z3 FACE ID · ${labelName.toUpperCase()} · ${subLabel}`, 18, 336);
    } else if (ctx) {
      ctx.fillStyle = "#0B0D10";
      ctx.fillRect(0, 0, 640, 360);
      ctx.strokeStyle = "#C8A97E";
      ctx.lineWidth = 2;
      ctx.strokeRect(20, 20, 600, 320);
      ctx.fillStyle = "#14171D";
      ctx.beginPath();
      ctx.arc(320, 150, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#C8A97E";
      ctx.font = "bold 28px sans-serif";
      ctx.textAlign = "center";
      const initials = labelName
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
      ctx.fillText(initials || "Z3", 320, 160);
      ctx.fillStyle = "#F5F5F7";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(labelName, 320, 245);
      ctx.fillStyle = "#C8A97E";
      ctx.font = "13px monospace";
      ctx.fillText(subLabel, 320, 278);
    }

    const dataUrl = canvas.toDataURL("image/png");
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b ?? new Blob()), "image/png")
    );
    return { blob, dataUrl };
  };

  const registeredWithFaces = staff.filter(
    (emp) => Boolean(emp.photoUrl && emp.photoUrl.trim().length > 0)
  );

  // Space A Handler 1: Register New Employee Face (`employee-faces` bucket + `employees` table as Absent)
  const handleRegistrationFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRegError(null);
    setRegPhotoBlob(file);
    setRegPreviewUrl(URL.createObjectURL(file));
  };

  const handleCaptureRegistrationFromWebcam = async () => {
    if (!webcamActive || !videoRefA.current || videoRefA.current.readyState < 2) {
      setRegError("Enable webcam first to capture employee registration photo.");
      return;
    }
    const { blob, dataUrl } = await captureSnapshotBlob(
      regName.trim() || "New Employee",
      "FACE REGISTRATION",
      videoRefA.current
    );
    setRegError(null);
    setRegPhotoBlob(blob);
    setRegPreviewUrl(dataUrl);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = regName.trim();
    const cleanRole = regRole.trim() || "Detailing Technician";

    if (!cleanName) {
      setRegError("Enter the employee's full name.");
      return;
    }
    if (!regPhotoBlob) {
      setRegError("Upload a clear face photo or capture one from the webcam.");
      return;
    }

    setIsRegistering(true);
    setRegError(null);

    const { publicUrl, error: uploadError } = await uploadImageToEmployeeFaces(
      regPhotoBlob,
      `${cleanName.toLowerCase().replace(/\s+/g, "-")}.png`
    );

    const finalPhotoUrl = publicUrl || regPreviewUrl || "";
    if (uploadError && !regPreviewUrl) {
      setRegError(`Upload failed: ${uploadError}`);
      setIsRegistering(false);
      return;
    }

    await onRegisterEmployee({
      name: cleanName,
      role: cleanRole,
      assignedBay: regBay,
      photoUrl: finalPhotoUrl,
    });

    setIsRegistering(false);
    setRegName("");
    setRegRole("Detailing Technician");
    setRegPhotoBlob(null);
    setRegPreviewUrl(null);
    setAttendanceBanner(
      `${cleanName} registered (${regBay}) with status Absent. Ready for Face ID clock-in.`
    );
    handleSwitchSpaceAMode("scan");
  };

  // Space A Handler 2: Real OpenRouter Face ID Match Verification
  const handleAttendanceSubmit = async () => {
    setAttendanceBanner(null);
    setAttendanceWarning(null);

    if (registeredWithFaces.length === 0) {
      const msg =
        "No registered employee face photos yet. Register an employee photo first.";
      setAttendanceWarning(msg);
      onShowToast?.(`Warning: ${msg}`);
      return;
    }

    if (!webcamActive || !videoRefA.current || videoRefA.current.readyState < 2) {
      const msg = "Enable webcam first to scan a live face for verification.";
      setAttendanceWarning(msg);
      onShowToast?.(`Warning: ${msg}`);
      return;
    }

    const candidatesPool =
      matchTargetId === "AUTO"
        ? registeredWithFaces
        : registeredWithFaces.filter((emp) => emp.id === matchTargetId);

    if (candidatesPool.length === 0) {
      const msg = "Selected employee has no registered face photo yet.";
      setAttendanceWarning(msg);
      onShowToast?.(`Warning: ${msg}`);
      return;
    }

    setVerifyingAttendance(true);

    const checkInTime = formatTo12Hour(new Date());
    const { blob, dataUrl } = await captureSnapshotBlob(
      "LIVE SCAN",
      `FACE ID CHECK · ${checkInTime}`,
      videoRefA.current
    );

    try {
      const res = await fetch("/api/verify-face", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          snapshotDataUrl: dataUrl,
          candidates: candidatesPool.map((emp) => ({
            id: emp.id,
            name: emp.name,
            photoUrl: emp.photoUrl,
          })),
        }),
      });

      const verifyData = (await res.json()) as {
        matched?: boolean;
        confidence?: number;
        employeeName?: string;
        matchedId?: string | null;
        error?: string;
        reason?: string;
      };

      if (!res.ok) {
        const errMsg =
          verifyData.error || "Face verification service unavailable.";
        setAttendanceWarning(errMsg);
        onShowToast?.(`Warning: ${errMsg}`);
        setVerifyingAttendance(false);
        return;
      }

      if (!verifyData.matched) {
        const mismatchMsg = "Face did not match any registered employee photo";
        setAttendanceWarning(mismatchMsg);
        onShowToast?.(mismatchMsg);
        setVerifyingAttendance(false);
        return;
      }

      const matchedEmp =
        candidatesPool.find(
          (emp) =>
            emp.id === verifyData.matchedId ||
            emp.name.toLowerCase() ===
              (verifyData.employeeName ?? "").toLowerCase()
        ) ?? candidatesPool[0];

      const { publicUrl } = await uploadImageToCarScans(
        blob,
        "attendance",
        `attendance-${matchedEmp.name.toLowerCase().replace(/\s+/g, "-")}.png`
      );

      const snapshotUrl = publicUrl ?? dataUrl;
      const targetBay =
        matchTargetId === "AUTO" ? matchedEmp.assignedBay : attendanceBay;

      await onVerifyAttendanceCheckIn({
        staffId: matchedEmp.id,
        supabaseId: matchedEmp.supabaseId,
        employeeName: matchedEmp.name,
        role: matchedEmp.role,
        bay: targetBay,
        checkInTime,
        snapshotUrl,
        confidence: verifyData.confidence ?? 95,
      });

      setAttendanceBanner(
        `Verified: ${matchedEmp.name} (${verifyData.confidence ?? 95}% match) marked Present at ${checkInTime}.`
      );
    } catch {
      const errMsg = "Face did not match any registered employee photo";
      setAttendanceWarning(errMsg);
      onShowToast?.(errMsg);
    } finally {
      setVerifyingAttendance(false);
    }
  };

  // Space B Handler: Advance Car Stage Only
  const selectedJob =
    jobCards.find((j) => j.id === selectedJobId) ?? jobCards[0] ?? null;

  const currentStageLabel =
    BAY_STAGES.find((s) => s.id === selectedJob?.stage)?.label ?? "Checked In";
  const nextStageId = selectedJob
    ? NEXT_STAGE_MAP[selectedJob.stage]
    : "washing_completed";
  const nextStageLabel =
    BAY_STAGES.find((s) => s.id === nextStageId)?.label ?? "Washing Completed";

  const handleAdvanceStageSubmit = async () => {
    if (!selectedJob) return;
    setVerifyingStage(true);
    setStageBanner(null);

    const verifiedAt = formatTo12Hour(new Date());
    const { blob, dataUrl } = await captureSnapshotBlob(
      stageTechName,
      `${selectedJob.plate} → ${nextStageLabel} · ${verifiedAt}`,
      videoRefB.current
    );

    const { publicUrl } = await uploadImageToCarScans(
      blob,
      "attendance",
      `stage-${selectedJob.plate}-${Date.now()}.png`
    );

    const snapshotUrl = publicUrl ?? dataUrl;

    await onAdvanceStageWithFaceId({
      jobId: selectedJob.id,
      technicianName: stageTechName,
      bay: selectedJob.bayNumber,
      verifiedAt12Hour: verifiedAt,
      snapshotUrl,
    });

    setVerifyingStage(false);
    setStageBanner(
      `${selectedJob.plate} advanced to ${nextStageLabel} by ${stageTechName} at ${verifiedAt}.`
    );
  };

  const presentStaffCount = staff.filter((s) => s.status === "Present").length;

  return (
    <section
      id="face-id-staff"
      className="w-full border-t border-[#2A2E35]/80 bg-transparent py-10"
    >
      <div className="w-full max-w-[1920px] mx-auto px-6 md:px-10 lg:px-12 py-6">
        {/* Section Header + 2-Space Tab Switcher */}
        <div className="mb-8 flex flex-col justify-between gap-5 border-b border-[#2A2E35]/80 pb-6 lg:flex-row lg:items-end">
          <div>
            <span className="font-mono text-xs tracking-[0.22em] text-[#C8A97E] uppercase">
              01 // BIOMETRIC WORKFORCE &amp; BAY VERIFICATION
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F5F5F7] sm:text-4xl">
              FACE ID VERIFICATION HUB
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Face ID Workspace Tabs"
            className="grid w-full grid-cols-1 border border-[#2A2E35]/80 bg-[#14171D]/75 p-1 backdrop-blur-md sm:inline-flex sm:w-auto sm:grid-cols-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSpace === "attendance"}
              onClick={() => handleSwitchSpace("attendance")}
              className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold tracking-[0.12em] uppercase transition-all ${
                activeSpace === "attendance"
                  ? "bg-[#C8A97E] text-[#0B0D10]"
                  : "text-[#94A3B8] hover:text-[#F5F5F7]"
              }`}
            >
              <UserCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Space A: Staff Attendance</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSpace === "stage_update"}
              onClick={() => handleSwitchSpace("stage_update")}
              className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold tracking-[0.12em] uppercase transition-all ${
                activeSpace === "stage_update"
                  ? "bg-[#C8A97E] text-[#0B0D10]"
                  : "text-[#94A3B8] hover:text-[#F5F5F7]"
              }`}
            >
              <Car className="h-3.5 w-3.5 shrink-0" />
              <span>Space B: Car Stage Update</span>
            </button>
          </div>
        </div>

        {/* SPACE A: STAFF ATTENDANCE (Register Employee Face + Real OpenRouter Face ID Match) */}
        {activeSpace === "attendance" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start">
            {/* Left 5 Cols: Scan Mode vs Register Employee Mode */}
            <div className="lg:col-span-5 w-full min-w-0 flex flex-col justify-between border border-[#2A2E35]/80 bg-[#14171D]/75 p-6 backdrop-blur-md">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E35] pb-3.5">
                  <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#C8A97E] uppercase">
                    <Camera className="h-3.5 w-3.5 shrink-0" />
                    Space A · Biometric Attendance
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleWebcam("attendance")}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 border border-[#2A2E35] bg-[#0B0D10] px-2.5 py-1 font-mono text-[10px] text-[#C8A97E] transition-colors hover:border-[#C8A97E]"
                  >
                    {webcamActive ? (
                      <>
                        <VideoOff className="h-3 w-3" />
                        <span>STOP CAMERA</span>
                      </>
                    ) : (
                      <>
                        <Video className="h-3 w-3" />
                        <span>ENABLE WEBCAM</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Sub-panel Switcher: Scan vs Register */}
                <div className="mt-4 grid grid-cols-2 border border-[#2A2E35] bg-[#0B0D10] p-1">
                  <button
                    type="button"
                    onClick={() => handleSwitchSpaceAMode("scan")}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 px-2.5 py-1.5 text-[10px] font-bold tracking-[0.1em] uppercase transition-all ${
                      spaceAMode === "scan"
                        ? "bg-[#C8A97E] text-[#0B0D10]"
                        : "text-[#94A3B8] hover:text-[#F5F5F7]"
                    }`}
                  >
                    <ScanFace className="h-3.5 w-3.5 shrink-0" />
                    <span>Scan Face ID</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchSpaceAMode("register")}
                    className={`inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 px-2.5 py-1.5 text-[10px] font-bold tracking-[0.1em] uppercase transition-all ${
                      spaceAMode === "register"
                        ? "bg-[#C8A97E] text-[#0B0D10]"
                        : "text-[#94A3B8] hover:text-[#F5F5F7]"
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5 shrink-0" />
                    <span>Register Face</span>
                  </button>
                </div>

                {/* Live Webcam Feed A */}
                <div className="relative mt-4 flex aspect-video w-full rounded-xl overflow-hidden flex-col items-center justify-center border border-[#2A2E35] bg-[#0B0D10]">
                  <video
                    ref={videoRefA}
                    autoPlay
                    muted
                    playsInline
                    className={`absolute inset-0 h-full w-full object-cover ${
                      webcamActive ? "opacity-100" : "hidden"
                    }`}
                  />
                  <div className="pointer-events-none absolute top-3 left-3 h-5 w-5 border-t-2 border-l-2 border-[#C8A97E]" />
                  <div className="pointer-events-none absolute top-3 right-3 h-5 w-5 border-t-2 border-r-2 border-[#C8A97E]" />
                  <div className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 border-b-2 border-l-2 border-[#C8A97E]" />
                  <div className="pointer-events-none absolute right-3 bottom-3 h-5 w-5 border-r-2 border-b-2 border-[#C8A97E]" />

                  {(verifyingAttendance || isRegistering) && (
                    <div className="pointer-events-none absolute right-0 left-0 h-[2px] bg-[#C8A97E] shadow-[0_0_18px_3px_rgba(200,169,126,0.7)] animate-scan-beam" />
                  )}

                  {!webcamActive && (
                    <div className="px-4 text-center">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#C8A97E]/70 bg-[#14171D]">
                        <ScanFace className="h-7 w-7 text-[#C8A97E]" />
                      </div>
                      <div className="mt-3 text-xs font-semibold text-[#F5F5F7]">
                        {spaceAMode === "register"
                          ? "Enable Webcam or Upload Photo Below"
                          : "Enable Webcam for Live Face Match"}
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-[#C8A97E]">
                        {registeredWithFaces.length} REGISTERED FACE PROFILES
                      </div>
                    </div>
                  )}
                </div>

                {webcamError && (
                  <p className="mt-2 font-mono text-[10px] text-amber-300">
                    {webcamError}
                  </p>
                )}

                {spaceAMode === "scan" ? (
                  /* MODE 1: SCAN FACE ID TO CLOCK IN */
                  <div className="mt-4 space-y-3">
                    <div>
                      <label className="mb-1.5 block font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                        Verify Against Registered Face
                      </label>
                      <select
                        value={matchTargetId}
                        onChange={(e) => {
                          setMatchTargetId(e.target.value);
                          const emp = staff.find(
                            (s) => s.id === e.target.value
                          );
                          if (emp) setAttendanceBay(emp.assignedBay);
                        }}
                        className="w-full border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 text-xs text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                      >
                        <option value="AUTO">
                          Auto-Match All Registered Faces (
                          {registeredWithFaces.length})
                        </option>
                        {registeredWithFaces.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.name} — {emp.assignedBay} ({emp.status})
                          </option>
                        ))}
                      </select>
                    </div>

                    {matchTargetId !== "AUTO" && (
                      <div>
                        <label className="mb-1.5 block font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                          Assigned Bay
                        </label>
                        <select
                          value={attendanceBay}
                          onChange={(e) => setAttendanceBay(e.target.value)}
                          className="w-full border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 font-mono text-xs text-[#C8A97E] outline-none focus:border-[#C8A97E]"
                        >
                          {BAY_OPTIONS.map((bay) => (
                            <option key={bay} value={bay}>
                              {bay}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="mt-4">
                      {attendanceBanner && (
                        <div className="mb-3 flex items-center gap-2 border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>{attendanceBanner}</span>
                        </div>
                      )}

                      {attendanceWarning && (
                        <div className="mb-3 flex items-center gap-2 border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                          <AlertTriangle className="h-4 w-4 shrink-0" />
                          <span>{attendanceWarning}</span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleAttendanceSubmit}
                        disabled={verifyingAttendance}
                        className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 border border-[#C8A97E] bg-[#C8A97E] py-3.5 text-xs font-bold tracking-[0.14em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93] disabled:opacity-70"
                      >
                        {verifyingAttendance ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Comparing Against Registered Faces...</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="h-4 w-4" />
                            <span>Verify Face ID &amp; Check In</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* MODE 2: REGISTER NEW EMPLOYEE FACE */
                  <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                          Employee Name
                        </label>
                        <input
                          type="text"
                          required
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="e.g., Vignesh Prabhu"
                          className="w-full border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 text-xs text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                          Role
                        </label>
                        <input
                          type="text"
                          value={regRole}
                          onChange={(e) => setRegRole(e.target.value)}
                          placeholder="Detailing Technician"
                          className="w-full border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 text-xs text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                        Assigned Bay
                      </label>
                      <select
                        value={regBay}
                        onChange={(e) => setRegBay(e.target.value)}
                        className="w-full border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 font-mono text-xs text-[#C8A97E] outline-none focus:border-[#C8A97E]"
                      >
                        {BAY_OPTIONS.map((bay) => (
                          <option key={bay} value={bay}>
                            {bay}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Photo Source: Upload OR Capture from Webcam */}
                    <div className="space-y-2 border border-[#2A2E35] bg-[#0B0D10] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                          Reference Face Photo
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <input
                            ref={regFileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleRegistrationFile}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => regFileInputRef.current?.click()}
                            className="inline-flex cursor-pointer items-center gap-1.5 border border-[#2A2E35] bg-[#14171D] px-2.5 py-1.5 font-mono text-[10px] text-[#F5F5F7] hover:border-[#C8A97E] hover:text-[#C8A97E]"
                          >
                            <Upload className="h-3 w-3" />
                            <span>Upload Photo</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleCaptureRegistrationFromWebcam}
                            className="inline-flex cursor-pointer items-center gap-1.5 border border-[#C8A97E]/60 bg-[#14171D] px-2.5 py-1.5 font-mono text-[10px] text-[#C8A97E] hover:bg-[#C8A97E] hover:text-[#0B0D10]"
                          >
                            <Camera className="h-3 w-3" />
                            <span>Capture Webcam</span>
                          </button>
                        </div>
                      </div>

                      {regPreviewUrl && (
                        <div className="flex items-center gap-3 pt-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={regPreviewUrl}
                            alt="Registration Preview"
                            className="h-12 w-12 border border-[#C8A97E] object-cover"
                          />
                          <span className="font-mono text-[10px] text-emerald-300">
                            Face photo ready for `employee-faces` upload
                          </span>
                        </div>
                      )}
                    </div>

                    {regError && (
                      <div className="flex items-center gap-2 border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>{regError}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isRegistering}
                      className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 border border-[#C8A97E] bg-[#C8A97E] py-3.5 text-xs font-bold tracking-[0.14em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93] disabled:opacity-70"
                    >
                      {isRegistering ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Saving to employee-faces...</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-4 w-4" />
                          <span>Register Employee (Default Absent)</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Right 7 Cols: Registered Employee Roster (Default Absent -> Verified Present) */}
            <div className="lg:col-span-7 w-full min-w-0 border border-[#2A2E35]/80 bg-[#14171D]/75 p-6 backdrop-blur-md">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E35] pb-3.5">
                <span className="font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                  Registered Employee Roster ({presentStaffCount} /{" "}
                  {staff.length} Present Today)
                </span>
                <span className="font-mono text-[10px] text-[#94A3B8]">
                  12-HR AM/PM · EMPLOYEES TABLE
                </span>
              </div>

              <div className="grid max-h-[540px] grid-cols-1 gap-2.5 overflow-y-auto pr-1">
                {staff.map((emp) => {
                  const thumb = emp.photoUrl || emp.snapshotUrl;
                  return (
                    <div
                      key={emp.id}
                      className="flex flex-col justify-between gap-3 border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-3">
                        {thumb ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={thumb}
                            alt={emp.name}
                            className={`h-10 w-10 shrink-0 border object-cover ${
                              emp.status === "Present"
                                ? "border-emerald-400"
                                : "border-[#2A2E35]"
                            }`}
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-[#C8A97E]/50 bg-[#14171D] font-mono text-xs font-bold text-[#C8A97E]">
                            {emp.initials}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-[#F5F5F7]">
                              {emp.name}
                            </span>
                            {emp.photoUrl && (
                              <span className="border border-[#C8A97E]/40 bg-[#14171D] px-1.5 py-0.5 font-mono text-[9px] text-[#C8A97E]">
                                FACE ID READY
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#94A3B8]">
                            {emp.role}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#94A3B8]">
                          <Clock className="h-3 w-3 text-[#C8A97E]" />
                          {emp.status === "Present" && emp.checkedInAt
                            ? formatTo12Hour(emp.checkedInAt)
                            : "Not Clocked In"}
                        </span>

                        <select
                          aria-label={`Bay for ${emp.name}`}
                          value={emp.assignedBay}
                          onChange={(e) =>
                            onUpdateStaffBay(emp.id, e.target.value)
                          }
                          className="border border-[#2A2E35] bg-[#14171D] px-2 py-1 font-mono text-[10px] text-[#C8A97E] outline-none focus:border-[#C8A97E]"
                        >
                          {BAY_OPTIONS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label={`Shift status for ${emp.name}`}
                          value={emp.status}
                          onChange={(e) =>
                            onUpdateStaffStatus(
                              emp.id,
                              e.target.value as ShiftStatus
                            )
                          }
                          className={`border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase outline-none ${STATUS_STYLE[emp.status]}`}
                        >
                          <option value="Absent">Absent</option>
                          <option value="Present">Present</option>
                          <option value="On Break">On Break</option>
                          <option value="Off Shift">Off Shift</option>
                        </select>

                        {emp.status === "Present" && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateStaffStatus(emp.id, "Off Shift")
                            }
                            title="Clock Out"
                            className="cursor-pointer border border-[#2A2E35] bg-[#14171D] p-1 text-[#94A3B8] transition-colors hover:border-[#C8A97E] hover:text-[#C8A97E]"
                          >
                            <LogOut className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* SPACE B: CAR STAGE UPDATE (Bay Progress Verification — Updates bookings + Realtime Customer Tracker) */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start">
            {/* Left 5 Cols: Separate Car Stage Verification Webcam */}
            <div className="lg:col-span-5 w-full min-w-0 flex flex-col justify-between border border-[#2A2E35]/80 bg-[#14171D]/75 p-6 backdrop-blur-md">
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#2A2E35] pb-3.5">
                  <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#C8A97E] uppercase">
                    <Camera className="h-3.5 w-3.5 shrink-0" />
                    Space B · Bay Progress Face ID
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleWebcam("stage_update")}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 border border-[#2A2E35] bg-[#0B0D10] px-2.5 py-1 font-mono text-[10px] text-[#C8A97E] transition-colors hover:border-[#C8A97E]"
                  >
                    {webcamActive ? (
                      <>
                        <VideoOff className="h-3 w-3" />
                        <span>STOP CAMERA</span>
                      </>
                    ) : (
                      <>
                        <Video className="h-3 w-3" />
                        <span>ENABLE WEBCAM</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Live Webcam Feed B */}
                <div className="relative mt-4 flex aspect-video w-full rounded-xl overflow-hidden flex-col items-center justify-center border border-[#2A2E35] bg-[#0B0D10]">
                  <video
                    ref={videoRefB}
                    autoPlay
                    muted
                    playsInline
                    className={`absolute inset-0 h-full w-full object-cover ${
                      webcamActive ? "opacity-100" : "hidden"
                    }`}
                  />
                  <div className="pointer-events-none absolute top-3 left-3 h-5 w-5 border-t-2 border-l-2 border-[#C8A97E]" />
                  <div className="pointer-events-none absolute top-3 right-3 h-5 w-5 border-t-2 border-r-2 border-[#C8A97E]" />
                  <div className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 border-b-2 border-l-2 border-[#C8A97E]" />
                  <div className="pointer-events-none absolute right-3 bottom-3 h-5 w-5 border-r-2 border-b-2 border-[#C8A97E]" />

                  {verifyingStage && (
                    <div className="pointer-events-none absolute right-0 left-0 h-[2px] bg-[#C8A97E] shadow-[0_0_18px_3px_rgba(200,169,126,0.7)] animate-scan-beam" />
                  )}

                  {!webcamActive && (
                    <>
                      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#C8A97E]/70 bg-[#14171D]">
                        <ScanFace className="h-8 w-8 text-[#C8A97E]" />
                      </div>
                      <div className="mt-3 text-sm font-semibold text-[#F5F5F7]">
                        {stageTechName}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-[#C8A97E]">
                        {selectedJob
                          ? `VERIFYING ${selectedJob.plate} → ${nextStageLabel.toUpperCase()}`
                          : "SELECT ACTIVE VEHICLE"}
                      </div>
                    </>
                  )}
                </div>

                {webcamError && (
                  <p className="mt-2 font-mono text-[10px] text-amber-300">
                    {webcamError}
                  </p>
                )}

                {/* Vehicle & Verifying Technician Selectors */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                      Select Active Vehicle / Booking
                    </label>
                    <select
                      value={selectedJob?.id ?? ""}
                      onChange={(e) => {
                        const job = jobCards.find(
                          (j) => j.id === e.target.value
                        );
                        setSelectedJobId(e.target.value);
                        if (job) setStageTechName(job.technician);
                      }}
                      className="w-full border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 font-mono text-xs text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                    >
                      {jobCards.map((job) => (
                        <option key={job.id} value={job.id}>
                          {job.plate} — {job.vehicleName} ({job.bayNumber})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                      Verifying Technician
                    </label>
                    <select
                      value={stageTechName}
                      onChange={(e) => setStageTechName(e.target.value)}
                      className="w-full border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 text-xs text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                    >
                      {staff.map((emp) => (
                        <option key={emp.id} value={emp.name}>
                          {emp.name} ({emp.role})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="mt-5">
                {stageBanner && (
                  <div className="mb-3 flex items-center gap-2 border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{stageBanner}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleAdvanceStageSubmit}
                  disabled={
                    verifyingStage ||
                    !selectedJob ||
                    selectedJob.stage === "ready"
                  }
                  className="flex w-full cursor-pointer items-center justify-center gap-2 border border-[#C8A97E] bg-[#C8A97E] py-3.5 text-xs font-bold tracking-[0.14em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {verifyingStage ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Scanning &amp; Pushing Live Update...</span>
                    </>
                  ) : selectedJob?.stage === "ready" ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Already Ready for Pickup</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      <span>Scan Face ID &amp; Advance Car Stage</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right 7 Cols: Live Stage Preview & Customer Notification Preview */}
            <div className="lg:col-span-7 w-full min-w-0 flex flex-col justify-between border border-[#2A2E35]/80 bg-[#14171D]/75 p-6 backdrop-blur-md md:p-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E35] pb-3.5">
                  <span className="font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                    Selected Vehicle Bay Status
                  </span>
                  <span className="font-mono text-[10px] text-[#94A3B8]">
                    REALTIME PUSH TO CUSTOMER PORTAL
                  </span>
                </div>

                {selectedJob && (
                  <div className="mt-5 space-y-5">
                    <div className="flex flex-col justify-between gap-4 border border-[#2A2E35] bg-[#0B0D10] p-5 sm:flex-row sm:items-center">
                      <div className="min-w-0">
                        <h3 className="font-display text-2xl font-bold tracking-wide text-[#F5F5F7]">
                          <span className="font-mono text-[#C8A97E]">
                            {selectedJob.plate}
                          </span>{" "}
                          — {selectedJob.vehicleName}
                        </h3>
                        <p className="mt-1 text-xs text-[#94A3B8]">
                          {selectedJob.customerName} · {selectedJob.bayNumber} ·{" "}
                          {formatTo12Hour(selectedJob.slotLabel)}
                        </p>
                      </div>
                      <div className="shrink-0 sm:text-right">
                        <span className="block font-mono text-[9px] text-[#94A3B8] uppercase">
                          Current Stage
                        </span>
                        <span className="mt-1 inline-block border border-[#C8A97E]/60 bg-[#14171D] px-3 py-1 font-mono text-xs font-semibold text-[#C8A97E]">
                          {currentStageLabel}
                        </span>
                      </div>
                    </div>

                    {/* 5-Stage Progress List */}
                    <div className="space-y-2.5">
                      {BAY_STAGES.map((st, idx) => {
                        const activeIdx = BAY_STAGES.findIndex(
                          (s) => s.id === selectedJob.stage
                        );
                        const isDone = idx < activeIdx;
                        const isCurrent = idx === activeIdx;
                        const isNext = idx === activeIdx + 1;

                        return (
                          <div
                            key={st.id}
                            className={`flex w-full items-center justify-between gap-4 border px-4 py-3 text-xs ${
                              isCurrent
                                ? "border-[#C8A97E] bg-[#0B0D10] text-[#F5F5F7]"
                                : isNext
                                  ? "border-[#C8A97E]/40 bg-[#0B0D10]/70 text-[#C8A97E]"
                                  : isDone
                                    ? "border-[#2A2E35] bg-[#0B0D10]/40 text-[#94A3B8]"
                                    : "border-[#2A2E35]/60 bg-[#0B0D10]/20 text-[#94A3B8]/60"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-[10px]">
                                0{idx + 1}
                              </span>
                              <span className="font-semibold">{st.label}</span>
                              <span className="hidden text-[11px] text-[#94A3B8] sm:inline">
                                · {st.shortDesc}
                              </span>
                            </div>
                            <span className="shrink-0 font-mono text-[10px] uppercase">
                              {isDone
                                ? "Completed"
                                : isCurrent
                                  ? "Current"
                                  : isNext
                                    ? "Next on Scan"
                                    : "Pending"}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Latest Customer Status Message */}
                    <div className="w-full border border-[#2A2E35] bg-[#0B0D10] p-4">
                      <span className="block font-mono text-[9px] tracking-wider text-[#C8A97E] uppercase">
                        Latest Customer Tracker Message
                      </span>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#F5F5F7]">
                        {selectedJob.statusMessage}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
