"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Car,
  CheckCircle2,
  Clock,
  Loader2,
  LogOut,
  ScanFace,
  ShieldCheck,
  UserCheck,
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
import { uploadImageToCarScans } from "@/lib/supabaseClient";

type FaceIdSpace = "attendance" | "stage_update";

interface FaceIdAttendanceProps {
  staff: StaffMember[];
  jobCards: JobCard[];
  onVerifyAttendanceCheckIn: (payload: {
    staffId?: string;
    employeeName: string;
    role: string;
    bay: string;
    checkInTime: string;
    snapshotUrl: string | null;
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
}

const STATUS_STYLE: Record<ShiftStatus, string> = {
  Present: "border-emerald-500/40 bg-emerald-950/30 text-emerald-300",
  "On Break": "border-amber-500/40 bg-amber-950/30 text-amber-300",
  "Off Shift": "border-[#2A2E35] bg-[#0B0D10] text-[#94A3B8]",
};

export default function FaceIdAttendance({
  staff,
  jobCards,
  onVerifyAttendanceCheckIn,
  onAdvanceStageWithFaceId,
  onUpdateStaffStatus,
  onUpdateStaffBay,
}: FaceIdAttendanceProps) {
  const [activeSpace, setActiveSpace] = useState<FaceIdSpace>("attendance");

  // Space A: Staff Attendance State
  const defaultOffShift =
    staff.find((s) => s.status === "Off Shift") ?? staff[0];
  const [selectedStaffId, setSelectedStaffId] = useState<string>(
    defaultOffShift?.id ?? ""
  );
  const [customEntryMode, setCustomEntryMode] = useState<boolean>(false);
  const [employeeNameInput, setEmployeeNameInput] = useState<string>(
    defaultOffShift?.name ?? ""
  );
  const [employeeRoleInput, setEmployeeRoleInput] = useState<string>(
    defaultOffShift?.role ?? "Detailing Technician"
  );
  const [attendanceBay, setAttendanceBay] = useState<string>(
    defaultOffShift?.assignedBay ?? "BAY 05"
  );
  const [verifyingAttendance, setVerifyingAttendance] =
    useState<boolean>(false);
  const [attendanceBanner, setAttendanceBanner] = useState<string | null>(null);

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

  // Shared WebRTC Camera Management (Strictly stops tracks on space switch or unmount)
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

  // Space A Handler: Attendance Only (Does NOT touch bookings/stages)
  const handleAttendanceSubmit = async () => {
    const cleanName = employeeNameInput.trim() || "Z3 Technician";
    const cleanRole = employeeRoleInput.trim() || "Detailing Specialist";

    setVerifyingAttendance(true);
    setAttendanceBanner(null);

    const checkInTime = formatTo12Hour(new Date());
    const { blob, dataUrl } = await captureSnapshotBlob(
      cleanName,
      `CLOCK IN · ${checkInTime}`,
      videoRefA.current
    );

    const { publicUrl } = await uploadImageToCarScans(
      blob,
      "attendance",
      `attendance-${Date.now()}.png`
    );

    const snapshotUrl = publicUrl ?? dataUrl;

    await onVerifyAttendanceCheckIn({
      staffId: customEntryMode ? undefined : selectedStaffId,
      employeeName: cleanName,
      role: cleanRole,
      bay: attendanceBay,
      checkInTime,
      snapshotUrl,
    });

    setVerifyingAttendance(false);
    setAttendanceBanner(
      `${cleanName} (${cleanRole}) clocked in as Present at ${checkInTime} (${attendanceBay}).`
    );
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

  const activeTechnicians = staff.filter((s) => s.status !== "Off Shift");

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

        {/* SPACE A: STAFF ATTENDANCE (Clock In / Clock Out — Does NOT modify car bookings) */}
        {activeSpace === "attendance" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full items-start">
            {/* Left 5 Cols: Attendance Webcam Kiosk */}
            <div className="lg:col-span-5 w-full min-w-0 flex flex-col justify-between border border-[#2A2E35]/80 bg-[#14171D]/75 p-6 backdrop-blur-md">
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-[#2A2E35] pb-3.5">
                  <span className="inline-flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#C8A97E] uppercase">
                    <Camera className="h-3.5 w-3.5 shrink-0" />
                    Space A · Shift Attendance Kiosk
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

                  {verifyingAttendance && (
                    <div className="pointer-events-none absolute right-0 left-0 h-[2px] bg-[#C8A97E] shadow-[0_0_18px_3px_rgba(200,169,126,0.7)] animate-scan-beam" />
                  )}

                  {!webcamActive && (
                    <>
                      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#C8A97E]/70 bg-[#14171D]">
                        <ScanFace className="h-8 w-8 text-[#C8A97E]" />
                      </div>
                      <div className="mt-3 text-sm font-semibold text-[#F5F5F7]">
                        {employeeNameInput || "Select or Enter Employee"}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-[#C8A97E]">
                        ATTENDANCE ONLY · NO BAY BOOKING CHANGES
                      </div>
                    </>
                  )}
                </div>

                {webcamError && (
                  <p className="mt-2 font-mono text-[10px] text-amber-300">
                    {webcamError}
                  </p>
                )}

                {/* Employee Name, Role & Assigned Bay */}
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="font-mono text-[10px] tracking-wider text-[#94A3B8] uppercase">
                      Employee Profile
                    </label>
                    <button
                      type="button"
                      onClick={() => setCustomEntryMode((v) => !v)}
                      className="cursor-pointer font-mono text-[10px] text-[#C8A97E] underline-offset-2 hover:underline"
                    >
                      {customEntryMode
                        ? "Choose from Roster"
                        : "+ Enter Custom Name"}
                    </button>
                  </div>

                  {customEntryMode ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={employeeNameInput}
                        onChange={(e) => setEmployeeNameInput(e.target.value)}
                        placeholder="Employee Full Name"
                        className="w-full border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 text-xs text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                      />
                      <input
                        type="text"
                        value={employeeRoleInput}
                        onChange={(e) => setEmployeeRoleInput(e.target.value)}
                        placeholder="Role (e.g., Foam Detailer)"
                        className="w-full border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 text-xs text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <select
                        value={selectedStaffId}
                        onChange={(e) => {
                          const emp = staff.find(
                            (s) => s.id === e.target.value
                          );
                          setSelectedStaffId(e.target.value);
                          if (emp) {
                            setEmployeeNameInput(emp.name);
                            setEmployeeRoleInput(emp.role);
                            setAttendanceBay(emp.assignedBay);
                          }
                        }}
                        className="w-full border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 text-xs text-[#F5F5F7] outline-none focus:border-[#C8A97E]"
                      >
                        {staff.map((emp) => (
                          <option key={emp.id} value={emp.id}>
                            {emp.name} ({emp.status})
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={employeeRoleInput}
                        onChange={(e) => setEmployeeRoleInput(e.target.value)}
                        aria-label="Employee Role"
                        className="w-full border border-[#2A2E35] bg-[#0B0D10] px-3 py-2.5 text-xs text-[#94A3B8] outline-none focus:border-[#C8A97E]"
                      />
                    </div>
                  )}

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
                </div>
              </div>

              <div className="mt-5">
                {attendanceBanner && (
                  <div className="mb-3 flex items-center gap-2 border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{attendanceBanner}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleAttendanceSubmit}
                  disabled={verifyingAttendance}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 border border-[#C8A97E] bg-[#C8A97E] py-3.5 text-xs font-bold tracking-[0.14em] text-[#0B0D10] uppercase transition-all hover:bg-[#D9BC93] disabled:opacity-70"
                >
                  {verifyingAttendance ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Verifying Face ID &amp; Clocking In...</span>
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

            {/* Right 7 Cols: Live Attendance Roster (Clock In / Clock Out) */}
            <div className="lg:col-span-7 w-full min-w-0 border border-[#2A2E35]/80 bg-[#14171D]/75 p-6 backdrop-blur-md">
              <div className="mb-4 flex items-center justify-between border-b border-[#2A2E35] pb-3.5">
                <span className="font-mono text-[10px] tracking-[0.2em] text-[#C8A97E] uppercase">
                  Today&apos;s Shift Roster ({activeTechnicians.length} /{" "}
                  {staff.length} On Shift)
                </span>
                <span className="font-mono text-[10px] text-[#94A3B8]">
                  12-HR AM/PM · ATTENDANCE TABLE
                </span>
              </div>

              <div className="grid max-h-[470px] grid-cols-1 gap-2.5 overflow-y-auto pr-1">
                {staff.map((emp) => (
                  <div
                    key={emp.id}
                    className="flex flex-col justify-between gap-3 border border-[#2A2E35] bg-[#0B0D10] px-4 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-3">
                      {emp.snapshotUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={emp.snapshotUrl}
                          alt={emp.name}
                          className="h-9 w-9 shrink-0 border border-[#C8A97E] object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#C8A97E]/50 bg-[#14171D] font-mono text-xs font-bold text-[#C8A97E]">
                          {emp.initials}
                        </div>
                      )}
                      <div>
                        <div className="text-xs font-semibold text-[#F5F5F7]">
                          {emp.name}
                        </div>
                        <div className="text-[11px] text-[#94A3B8]">
                          {emp.role}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#94A3B8]">
                        <Clock className="h-3 w-3 text-[#C8A97E]" />
                        {emp.checkedInAt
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
                        <option value="Present">Present</option>
                        <option value="On Break">On Break</option>
                        <option value="Off Shift">Off Shift</option>
                      </select>

                      {emp.status !== "Off Shift" && (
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
                ))}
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
