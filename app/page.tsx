"use client";

import React, { useCallback, useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import CustomerHero from "@/components/customer/CustomerHero";
import ServicesCatalog from "@/components/customer/ServicesCatalog";
import AiDirtAnalyzer, {
  AnalyzedPackagePayload,
} from "@/components/customer/AiDirtAnalyzer";
import SlotBookingSection, {
  BookingDraft,
} from "@/components/customer/SlotBookingSection";
import LiveStatusTracker from "@/components/customer/LiveStatusTracker";
import UpiCheckoutModal, {
  CheckoutPayload,
} from "@/components/customer/UpiCheckoutModal";
import ContactSection from "@/components/customer/ContactSection";
import OperationsOverviewBar from "@/components/factory/OperationsOverviewBar";
import FaceIdAttendance from "@/components/factory/FaceIdAttendance";
import IntakePhotosReview from "@/components/factory/IntakePhotosReview";
import FactoryBayWorkflow from "@/components/factory/FactoryBayWorkflow";
import QueriesInbox from "@/components/factory/QueriesInbox";
import {
  ADD_ONS,
  BayStage,
  CustomerQuery,
  DirtSeverity,
  INITIAL_CUSTOMER_QUERIES,
  INITIAL_INTAKE_REPORTS,
  INITIAL_JOB_CARDS,
  INITIAL_STAFF_MEMBERS,
  IntakeReport,
  JobCard,
  NEXT_STAGE_MAP,
  PaymentStatus,
  PortalMode,
  QueryStatus,
  SAMPLE_VEHICLES,
  SERVICE_TIERS,
  ServiceTierId,
  ShiftStatus,
  StaffMember,
  TIME_SLOTS,
  VehicleSize,
  addonIdsFromNames,
  buildStageStatusMessage,
  formatTo12Hour,
} from "@/data/mockData";
import { isSupabaseConfigured, supabase } from "@/lib/supabaseClient";

interface SupabaseBookingRow {
  id: string;
  job_code: string;
  plate: string;
  vehicle_plate?: string | null;
  vehicle_name: string;
  customer_name: string;
  base_service: ServiceTierId;
  addons: string[] | null;
  slot_date: string;
  slot_time: string;
  total_amount: number;
  advance_paid: number;
  balance_due: number;
  payment_status: string;
  stage: string;
  bay_number: string;
  technician: string;
  image_url: string | null;
  status_message?: string | null;
  status_updated_at?: string | null;
  ai_notes: {
    dirtLevel?: DirtSeverity;
    issues?: string[];
    suggestedAddOns?: string[];
    statusMessage?: string;
    statusUpdatedAt?: string;
  } | null;
  elapsed_minutes: number;
  created_at?: string;
}

interface SupabaseAttendanceRow {
  id: string;
  employee_id: string | null;
  employee_name: string;
  check_in_time: string;
  assigned_bay: string;
  status: ShiftStatus;
  snapshot_url: string | null;
}

interface SupabaseQueryRow {
  id: string;
  customer_name: string;
  contact_info: string;
  vehicle_plate: string | null;
  message: string;
  status: QueryStatus;
  reply_note: string | null;
  created_at?: string;
}

function normalizePaymentStatus(raw?: string): PaymentStatus {
  if (!raw) return "advance_paid";
  return raw.toLowerCase() === "paid" || raw.toLowerCase() === "paid_full"
    ? "Paid"
    : "advance_paid";
}

function normalizeStage(raw?: string): BayStage {
  if (!raw) return "checked_in";
  if (raw === "washing") return "washing_completed";
  if (
    raw === "checked_in" ||
    raw === "washing_completed" ||
    raw === "polishing" ||
    raw === "qc" ||
    raw === "ready"
  ) {
    return raw;
  }
  return "checked_in";
}

function mapBookingRowToJobCard(row: SupabaseBookingRow): JobCard {
  const addonIds = Array.isArray(row.addons) ? row.addons : [];
  const stage = normalizeStage(row.stage);
  const technician = row.technician || "Karthik Subramanian";
  const plateValue = row.vehicle_plate || row.plate;
  const updatedAt = formatTo12Hour(
    row.status_updated_at ||
      row.ai_notes?.statusUpdatedAt ||
      (row.created_at ? new Date(row.created_at) : new Date())
  );
  const statusMsg =
    row.status_message ||
    row.ai_notes?.statusMessage ||
    buildStageStatusMessage(stage, technician, updatedAt);

  return {
    id: row.job_code || row.id.slice(0, 8).toUpperCase(),
    supabaseId: row.id,
    plate: plateValue,
    vehicleName: row.vehicle_name,
    customerName: row.customer_name,
    bayNumber: row.bay_number || "BAY 01",
    stage,
    tierId: row.base_service || "basic",
    addonIds,
    technician,
    elapsedMinutes: row.elapsed_minutes ?? 1,
    totalInr: row.total_amount,
    advancePaid: row.advance_paid ?? 1000,
    balanceDue: row.balance_due ?? Math.max(0, row.total_amount - 1000),
    paymentStatus: normalizePaymentStatus(row.payment_status),
    slotLabel: formatTo12Hour(row.slot_time),
    statusMessage: statusMsg,
    statusUpdatedAt: updatedAt,
  };
}

function mapBookingRowToIntakeReport(row: SupabaseBookingRow): IntakeReport {
  const ai = row.ai_notes ?? {};
  const createdLabel = row.created_at
    ? formatTo12Hour(new Date(row.created_at))
    : formatTo12Hour(new Date());

  return {
    id: `INT-${row.job_code || row.id.slice(0, 6)}`,
    supabaseId: row.id,
    plate: row.vehicle_plate || row.plate,
    vehicleName: row.vehicle_name,
    customerName: row.customer_name,
    imageUrl: row.image_url || "/samples/swift.png",
    uploadedAt: createdLabel,
    slotLabel: `${row.slot_date || "Today"} · ${formatTo12Hour(row.slot_time)}`,
    dirtLevel: ai.dirtLevel || "Moderate",
    issues:
      Array.isArray(ai.issues) && ai.issues.length > 0
        ? ai.issues
        : ["AI inspection findings synced from customer upload"],
    suggestedAddOns: Array.isArray(ai.suggestedAddOns)
      ? ai.suggestedAddOns
      : [],
    recommendedTierId: row.base_service || "basic",
    linkedJobId: row.job_code,
  };
}

function mapQueryRowToUi(row: SupabaseQueryRow): CustomerQuery {
  const statusVal: QueryStatus =
    row.status === "Replied" || row.status === "Resolved" ? row.status : "New";

  return {
    id: `QRY-${row.id.slice(0, 6).toUpperCase()}`,
    supabaseId: row.id,
    customerName: row.customer_name,
    contactInfo: row.contact_info,
    vehiclePlate: row.vehicle_plate || "",
    message: row.message,
    status: statusVal,
    replyNote: row.reply_note || "",
    createdAtLabel: row.created_at
      ? formatTo12Hour(new Date(row.created_at))
      : formatTo12Hour(new Date()),
  };
}

export default function HomePage() {
  const [activePortal, setActivePortal] = useState<PortalMode>("customer");
  const [realtimeConnected, setRealtimeConnected] = useState<boolean>(false);

  // Shared B2B2C Live Operational State
  const [jobCards, setJobCards] = useState<JobCard[]>(INITIAL_JOB_CARDS);
  const [intakeReports, setIntakeReports] = useState<IntakeReport[]>(
    INITIAL_INTAKE_REPORTS
  );
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF_MEMBERS);
  const [queries, setQueries] = useState<CustomerQuery[]>(
    INITIAL_CUSTOMER_QUERIES
  );
  const [dailyThroughput, setDailyThroughput] = useState<number>(48);
  const [revenueTodayInr, setRevenueTodayInr] = useState<number>(34200);

  // Customer Portal Configurator & Booking State
  const [selectedTierId, setSelectedTierId] = useState<ServiceTierId>("basic");
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([
    "ceramic-topup",
  ]);
  const [vehicleSize, setVehicleSize] = useState<VehicleSize>("hatch_sedan");

  const [bookingDraft, setBookingDraft] = useState<BookingDraft>({
    customerName: "Vikramaditya Rao",
    plate: SAMPLE_VEHICLES[0].plate,
    vehicleName: SAMPLE_VEHICLES[0].name,
    date: "Today",
    timeSlot: TIME_SLOTS[4], // 04:00 PM
    attachedPhotoUrl: SAMPLE_VEHICLES[0].imagePath,
    dirtLevel: SAMPLE_VEHICLES[0].dirtLevel,
    issues: SAMPLE_VEHICLES[0].annotations.map((a) => `${a.zone}: ${a.finding}`),
    suggestedAddOns: addonIdsFromNames(
      SAMPLE_VEHICLES[0].recommendedAddonIds
    ).map((id) => ADD_ONS.find((a) => a.id === id)?.name || id),
  });

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutPayload, setCheckoutPayload] =
    useState<CheckoutPayload | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  }, []);

  const upsertBookingRow = useCallback((row: SupabaseBookingRow) => {
    const mappedJob = mapBookingRowToJobCard(row);
    const mappedReport = mapBookingRowToIntakeReport(row);

    setJobCards((prev) => {
      const idx = prev.findIndex(
        (j) =>
          (j.supabaseId && j.supabaseId === row.id) || j.id === mappedJob.id
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = mappedJob;
        return next;
      }
      return [mappedJob, ...prev];
    });

    setIntakeReports((prev) => {
      const idx = prev.findIndex(
        (r) =>
          (r.supabaseId && r.supabaseId === row.id) ||
          r.linkedJobId === mappedJob.id
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = mappedReport;
        return next;
      }
      return [mappedReport, ...prev];
    });
  }, []);

  const upsertQueryRow = useCallback((row: SupabaseQueryRow) => {
    const mapped = mapQueryRowToUi(row);
    setQueries((prev) => {
      const idx = prev.findIndex(
        (q) => (q.supabaseId && q.supabaseId === row.id) || q.id === mapped.id
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = mapped;
        return next;
      }
      return [mapped, ...prev];
    });
  }, []);

  const syncBookingStageToSupabase = useCallback(
    async (
      target: JobCard,
      nextStage: BayStage,
      nextElapsed: number,
      statusMessage: string,
      statusUpdatedAt: string,
      overrideTech?: string,
      overrideBay?: string
    ) => {
      if (!supabase || !isSupabaseConfigured || !target.supabaseId) return;

      const patchPayload: Record<string, unknown> = {
        stage: nextStage,
        elapsed_minutes: nextElapsed,
        status_message: statusMessage,
        status_updated_at: statusUpdatedAt,
      };
      if (overrideTech) patchPayload.technician = overrideTech;
      if (overrideBay) patchPayload.bay_number = overrideBay;

      const { error } = await supabase
        .from("bookings")
        .update(patchPayload)
        .eq("id", target.supabaseId);

      if (error) {
        const fallbackPatch: Record<string, unknown> = {
          stage: nextStage,
          elapsed_minutes: nextElapsed,
          ai_notes: {
            statusMessage,
            statusUpdatedAt,
          },
        };
        if (overrideTech) fallbackPatch.technician = overrideTech;
        if (overrideBay) fallbackPatch.bay_number = overrideBay;
        await supabase
          .from("bookings")
          .update(fallbackPatch)
          .eq("id", target.supabaseId);
      }
    },
    []
  );

  // Fetch initial Supabase data & subscribe to Realtime postgres_changes (bookings + queries)
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) return;

    const client = supabase;
    let isMounted = true;

    const loadInitialData = async () => {
      const [
        { data: bookingRows },
        { data: attendanceRows },
        { data: queryRows },
      ] = await Promise.all([
        client
          .from("bookings")
          .select("*")
          .order("created_at", { ascending: false }),
        client
          .from("attendance")
          .select("*")
          .order("created_at", { ascending: false }),
        client
          .from("queries")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

      if (!isMounted) return;

      if (bookingRows && bookingRows.length > 0) {
        const typedBookings = bookingRows as SupabaseBookingRow[];
        const syncedJobs = typedBookings.map(mapBookingRowToJobCard);
        const syncedReports = typedBookings.map(mapBookingRowToIntakeReport);

        setJobCards([
          ...syncedJobs,
          ...INITIAL_JOB_CARDS.filter(
            (m) => !syncedJobs.some((s) => s.id === m.id)
          ),
        ]);
        setIntakeReports([
          ...syncedReports,
          ...INITIAL_INTAKE_REPORTS.filter(
            (m) => !syncedReports.some((s) => s.linkedJobId === m.linkedJobId)
          ),
        ]);
      }

      if (attendanceRows && attendanceRows.length > 0) {
        const typedAttendance = attendanceRows as SupabaseAttendanceRow[];
        setStaff((prev) =>
          prev.map((emp) => {
            const match = typedAttendance.find(
              (a) => a.employee_id === emp.id || a.employee_name === emp.name
            );
            return match
              ? {
                  ...emp,
                  status: match.status,
                  assignedBay: match.assigned_bay,
                  checkedInAt: formatTo12Hour(match.check_in_time),
                  snapshotUrl: match.snapshot_url,
                }
              : emp;
          })
        );
      }

      if (queryRows && queryRows.length > 0) {
        const syncedQueries = (queryRows as SupabaseQueryRow[]).map(
          mapQueryRowToUi
        );
        setQueries([
          ...syncedQueries,
          ...INITIAL_CUSTOMER_QUERIES.filter(
            (m) => !syncedQueries.some((s) => s.message === m.message)
          ),
        ]);
      }
    };

    loadInitialData();

    const channel = client
      .channel("z3-factory-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        (payload) => {
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "UPDATE"
          ) {
            upsertBookingRow(payload.new as SupabaseBookingRow);
            if (payload.eventType === "INSERT") {
              const inserted = payload.new as SupabaseBookingRow;
              showToast(
                `Realtime Booking Synced: ${inserted.plate} (${formatTo12Hour(inserted.slot_time)})`
              );
            }
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "queries" },
        (payload) => {
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "UPDATE"
          ) {
            upsertQueryRow(payload.new as SupabaseQueryRow);
            if (payload.eventType === "INSERT") {
              const inserted = payload.new as SupabaseQueryRow;
              showToast(
                `New Customer Query from ${inserted.customer_name}`
              );
            }
          }
        }
      )
      .subscribe((status) => {
        if (isMounted) {
          setRealtimeConnected(status === "SUBSCRIBED");
        }
      });

    return () => {
      isMounted = false;
      client.removeChannel(channel);
    };
  }, [showToast, upsertBookingRow, upsertQueryRow]);

  // Customer Portal Handlers
  const handleToggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId)
        ? prev.filter((id) => id !== addonId)
        : [...prev, addonId]
    );
  };

  const handleBookAnalyzedPackage = (payload: AnalyzedPackagePayload) => {
    setSelectedTierId(payload.recommendedTierId);
    setSelectedAddonIds(payload.recommendedAddonIds);
    setVehicleSize(payload.vehicleSize);
    setBookingDraft((prev) => ({
      ...prev,
      plate: payload.plate,
      vehicleName: payload.vehicleName,
      attachedPhotoUrl: payload.imageUrl,
      dirtLevel: payload.dirtLevel,
      issues: payload.issues,
      suggestedAddOns: payload.suggestedAddOns,
    }));
    document
      .getElementById("book-slot")
      ?.scrollIntoView({ behavior: "smooth" });
    showToast(
      `AI Diagnosis attached for ${payload.plate} — pay ₹1,000 advance to lock bay.`
    );
  };

  const handleOpenBookingCheckout = () => {
    const tier =
      SERVICE_TIERS.find((t) => t.id === selectedTierId) ?? SERVICE_TIERS[0];
    const slot12 = formatTo12Hour(bookingDraft.timeSlot);
    setCheckoutPayload({
      plate: bookingDraft.plate,
      customerName: bookingDraft.customerName,
      vehicleName: bookingDraft.vehicleName,
      tierId: selectedTierId,
      addonIds: selectedAddonIds,
      basePriceInr: tier.pricesBySize[vehicleSize],
      slotLabel: `${bookingDraft.date} · ${slot12}`,
    });
    setCheckoutOpen(true);
  };

  const handleCustomerPaymentVerified = async (
    totalAmountInr: number,
    advancePaidInr: number,
    balanceDueInr: number
  ) => {
    const newJobCode = `JC-${Math.floor(1000 + Math.random() * 8999)}`;
    const nextBayIndex = Math.min(6, jobCards.length + 1);
    const assignedBay = `BAY 0${nextBayIndex}`;
    const defaultTech = "Karthik Subramanian";
    const slotTime12 = formatTo12Hour(bookingDraft.timeSlot);
    const now12 = formatTo12Hour(new Date());
    const initialMsg = buildStageStatusMessage("checked_in", defaultTech, now12);
    const suggestedAddOnNames = ADD_ONS.filter((a) =>
      selectedAddonIds.includes(a.id)
    ).map((a) => a.name);

    let insertedRow: SupabaseBookingRow | null = null;

    if (supabase && isSupabaseConfigured) {
      const baseInsertPayload = {
        job_code: newJobCode,
        plate: bookingDraft.plate,
        vehicle_name: bookingDraft.vehicleName || "Customer Car",
        customer_name: bookingDraft.customerName,
        base_service: selectedTierId,
        addons: selectedAddonIds,
        slot_date: bookingDraft.date,
        slot_time: slotTime12,
        total_amount: totalAmountInr,
        advance_paid: advancePaidInr,
        balance_due: balanceDueInr,
        payment_status: balanceDueInr === 0 ? "Paid" : "advance_paid",
        stage: "checked_in",
        bay_number: assignedBay,
        technician: defaultTech,
        image_url: bookingDraft.attachedPhotoUrl,
        ai_notes: {
          dirtLevel: bookingDraft.dirtLevel,
          issues: bookingDraft.issues,
          suggestedAddOns:
            bookingDraft.suggestedAddOns.length > 0
              ? bookingDraft.suggestedAddOns
              : suggestedAddOnNames,
          statusMessage: initialMsg,
          statusUpdatedAt: now12,
        },
        elapsed_minutes: 1,
      };

      const { data, error } = await supabase
        .from("bookings")
        .insert({
          ...baseInsertPayload,
          vehicle_plate: bookingDraft.plate,
          status_message: initialMsg,
          status_updated_at: now12,
        })
        .select()
        .single();

      if (!error && data) {
        insertedRow = data as SupabaseBookingRow;
      } else {
        const retry = await supabase
          .from("bookings")
          .insert(baseInsertPayload)
          .select()
          .single();
        if (!retry.error && retry.data) {
          insertedRow = retry.data as SupabaseBookingRow;
        }
      }
    }

    if (insertedRow) {
      upsertBookingRow(insertedRow);
    } else {
      const fallbackJob: JobCard = {
        id: newJobCode,
        plate: bookingDraft.plate,
        vehicleName: bookingDraft.vehicleName || "Customer Car",
        customerName: bookingDraft.customerName,
        bayNumber: assignedBay,
        stage: "checked_in",
        tierId: selectedTierId,
        addonIds: selectedAddonIds,
        technician: defaultTech,
        elapsedMinutes: 1,
        totalInr: totalAmountInr,
        advancePaid: advancePaidInr,
        balanceDue: balanceDueInr,
        paymentStatus: balanceDueInr === 0 ? "Paid" : "advance_paid",
        slotLabel: slotTime12,
        statusMessage: initialMsg,
        statusUpdatedAt: now12,
      };

      const fallbackReport: IntakeReport = {
        id: `INT-${newJobCode}`,
        plate: bookingDraft.plate,
        vehicleName: bookingDraft.vehicleName || "Customer Car",
        customerName: bookingDraft.customerName,
        imageUrl: bookingDraft.attachedPhotoUrl,
        uploadedAt: now12,
        slotLabel: `${bookingDraft.date} · ${slotTime12}`,
        dirtLevel: bookingDraft.dirtLevel,
        issues: bookingDraft.issues,
        suggestedAddOns:
          bookingDraft.suggestedAddOns.length > 0
            ? bookingDraft.suggestedAddOns
            : suggestedAddOnNames,
        recommendedTierId: selectedTierId,
        linkedJobId: newJobCode,
      };

      setJobCards((prev) => [fallbackJob, ...prev]);
      setIntakeReports((prev) => [fallbackReport, ...prev]);
    }

    setRevenueTodayInr((prev) => prev + advancePaidInr);
    setDailyThroughput((prev) => prev + 1);
    showToast(
      `₹${advancePaidInr.toLocaleString("en-IN")} advance verified for ${bookingDraft.plate} — live tracker active.`
    );
  };

  // Customer Portal: Submit Query -> Supabase `queries` table
  const handleSubmitCustomerQuery = async (payload: {
    customerName: string;
    contactInfo: string;
    vehiclePlate: string;
    message: string;
  }) => {
    const now12 = formatTo12Hour(new Date());

    if (supabase && isSupabaseConfigured) {
      const { data, error } = await supabase
        .from("queries")
        .insert({
          customer_name: payload.customerName,
          contact_info: payload.contactInfo,
          vehicle_plate: payload.vehiclePlate || null,
          message: payload.message,
          status: "New",
        })
        .select()
        .single();

      if (!error && data) {
        upsertQueryRow(data as SupabaseQueryRow);
        showToast("Query sent! Our studio desk received it live.");
        return;
      }
    }

    const fallbackQuery: CustomerQuery = {
      id: `QRY-${Math.floor(100 + Math.random() * 899)}`,
      customerName: payload.customerName,
      contactInfo: payload.contactInfo,
      vehiclePlate: payload.vehiclePlate,
      message: payload.message,
      status: "New",
      replyNote: "",
      createdAtLabel: now12,
    };
    setQueries((prev) => [fallbackQuery, ...prev]);
    showToast("Query sent! Our studio desk received it live.");
  };

  // Factory Portal: Reply / Mark Resolved on Queries
  const handleReplyQuery = async (queryId: string, replyNote: string) => {
    const target = queries.find((q) => q.id === queryId);
    if (!target || !replyNote.trim()) return;

    setQueries((prev) =>
      prev.map((q) =>
        q.id === queryId ? { ...q, status: "Replied", replyNote } : q
      )
    );
    showToast(`Reply saved for ${target.customerName}.`);

    if (supabase && isSupabaseConfigured && target.supabaseId) {
      await supabase
        .from("queries")
        .update({ status: "Replied", reply_note: replyNote })
        .eq("id", target.supabaseId);
    }
  };

  const handleResolveQuery = async (queryId: string, replyNote?: string) => {
    const target = queries.find((q) => q.id === queryId);
    if (!target) return;
    const finalNote = replyNote?.trim() || target.replyNote || "Resolved by studio desk.";

    setQueries((prev) =>
      prev.map((q) =>
        q.id === queryId
          ? { ...q, status: "Resolved", replyNote: finalNote }
          : q
      )
    );
    showToast(`Query marked Resolved for ${target.customerName}.`);

    if (supabase && isSupabaseConfigured && target.supabaseId) {
      await supabase
        .from("queries")
        .update({ status: "Resolved", reply_note: finalNote })
        .eq("id", target.supabaseId);
    }
  };

  // Space A: Staff Attendance Check-In ONLY
  const handleVerifyAttendanceCheckIn = async (payload: {
    staffId?: string;
    employeeName: string;
    role: string;
    bay: string;
    checkInTime: string;
    snapshotUrl: string | null;
  }) => {
    const time12 = formatTo12Hour(payload.checkInTime);

    setStaff((prev) => {
      if (payload.staffId && prev.some((s) => s.id === payload.staffId)) {
        return prev.map((emp) =>
          emp.id === payload.staffId
            ? {
                ...emp,
                name: payload.employeeName,
                role: payload.role,
                status: "Present",
                assignedBay: payload.bay,
                checkedInAt: time12,
                snapshotUrl: payload.snapshotUrl,
              }
            : emp
        );
      }

      const initials = payload.employeeName
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

      const customMember: StaffMember = {
        id: `EMP-${Math.floor(200 + Math.random() * 799)}`,
        name: payload.employeeName,
        role: payload.role,
        initials: initials || "Z3",
        assignedBay: payload.bay,
        status: "Present",
        checkedInAt: time12,
        faceIdConfidence: 99.4,
        snapshotUrl: payload.snapshotUrl,
      };
      return [customMember, ...prev];
    });

    if (supabase && isSupabaseConfigured) {
      await supabase.from("attendance").insert({
        employee_id: payload.staffId ?? null,
        employee_name: payload.employeeName,
        check_in_time: time12,
        assigned_bay: payload.bay,
        status: "Present",
        snapshot_url: payload.snapshotUrl,
      });
    }

    showToast(
      `Attendance verified: ${payload.employeeName} clocked in at ${time12}.`
    );
  };

  // Space B: Car Stage Update via Face ID
  const handleAdvanceStageWithFaceId = async (payload: {
    jobId: string;
    technicianName: string;
    bay: string;
    verifiedAt12Hour: string;
    snapshotUrl: string | null;
  }) => {
    const targetJob = jobCards.find((j) => j.id === payload.jobId);
    if (!targetJob) return;

    const time12 = formatTo12Hour(payload.verifiedAt12Hour);
    const nextStage = NEXT_STAGE_MAP[targetJob.stage];
    const nextElapsed = targetJob.elapsedMinutes + 12;
    const statusMessage = buildStageStatusMessage(
      nextStage,
      payload.technicianName,
      time12
    );

    setJobCards((prev) =>
      prev.map((card) =>
        card.id === targetJob.id
          ? {
              ...card,
              stage: nextStage,
              bayNumber: payload.bay,
              technician: payload.technicianName,
              elapsedMinutes: nextElapsed,
              statusMessage,
              statusUpdatedAt: time12,
            }
          : card
      )
    );

    await syncBookingStageToSupabase(
      targetJob,
      nextStage,
      nextElapsed,
      statusMessage,
      time12,
      payload.technicianName,
      payload.bay
    );

    showToast("Face ID Verified — Live status update sent to customer!");
  };

  const handleUpdateStaffStatus = (staffId: string, status: ShiftStatus) => {
    setStaff((prev) =>
      prev.map((emp) =>
        emp.id === staffId
          ? {
              ...emp,
              status,
              checkedInAt:
                status === "Off Shift"
                  ? null
                  : emp.checkedInAt ?? formatTo12Hour("09:30"),
            }
          : emp
      )
    );
  };

  const handleUpdateStaffBay = (staffId: string, bay: string) => {
    setStaff((prev) =>
      prev.map((emp) =>
        emp.id === staffId ? { ...emp, assignedBay: bay } : emp
      )
    );
  };

  const handleAdvanceJobStage = async (jobId: string) => {
    const target = jobCards.find((c) => c.id === jobId);
    if (!target) return;
    const nextStage = NEXT_STAGE_MAP[target.stage];
    const nextElapsed = target.elapsedMinutes + 12;
    const now12 = formatTo12Hour(new Date());
    const statusMessage = buildStageStatusMessage(
      nextStage,
      target.technician,
      now12
    );

    setJobCards((prev) =>
      prev.map((card) =>
        card.id === jobId
          ? {
              ...card,
              stage: nextStage,
              elapsedMinutes: nextElapsed,
              statusMessage,
              statusUpdatedAt: now12,
            }
          : card
      )
    );

    await syncBookingStageToSupabase(
      target,
      nextStage,
      nextElapsed,
      statusMessage,
      now12
    );
  };

  const handleAssignJobBay = async (jobId: string, bayNumber: string) => {
    const target = jobCards.find((c) => c.id === jobId);
    setJobCards((prev) =>
      prev.map((card) => (card.id === jobId ? { ...card, bayNumber } : card))
    );

    if (supabase && isSupabaseConfigured && target?.supabaseId) {
      await supabase
        .from("bookings")
        .update({ bay_number: bayNumber })
        .eq("id", target.supabaseId);
    }
  };

  const handleAssignJobTechnician = async (
    jobId: string,
    technician: string
  ) => {
    const target = jobCards.find((c) => c.id === jobId);
    setJobCards((prev) =>
      prev.map((card) => (card.id === jobId ? { ...card, technician } : card))
    );

    if (supabase && isSupabaseConfigured && target?.supabaseId) {
      await supabase
        .from("bookings")
        .update({ technician })
        .eq("id", target.supabaseId);
    }
  };

  const handleCollectBalance = async (jobId: string) => {
    const target = jobCards.find((c) => c.id === jobId);
    if (!target) return;
    const collected = target.balanceDue;
    const now12 = formatTo12Hour(new Date());
    const paidMessage = `Final balance settled — Ready for Pickup (${target.technician} at ${now12})`;

    setJobCards((prev) =>
      prev.map((card) =>
        card.id === jobId
          ? {
              ...card,
              balanceDue: 0,
              paymentStatus: "Paid",
              statusMessage: paidMessage,
              statusUpdatedAt: now12,
            }
          : card
      )
    );
    setRevenueTodayInr((prev) => prev + collected);
    showToast(
      `Collected ₹${collected.toLocaleString("en-IN")} final balance for ${target.plate}.`
    );

    if (supabase && isSupabaseConfigured && target.supabaseId) {
      const { error } = await supabase
        .from("bookings")
        .update({
          payment_status: "Paid",
          balance_due: 0,
          status_message: paidMessage,
          status_updated_at: now12,
        })
        .eq("id", target.supabaseId);
      if (error) {
        await supabase
          .from("bookings")
          .update({
            payment_status: "Paid",
            balance_due: 0,
          })
          .eq("id", target.supabaseId);
      }
    }
  };

  const occupiedBays = Math.min(6, jobCards.length);
  const staffCheckedInCount = staff.filter(
    (s) => s.status !== "Off Shift"
  ).length;
  const newQueriesCount = queries.filter((q) => q.status === "New").length;

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-transparent text-[#F5F5F7]">
      <Navbar
        activePortal={activePortal}
        onSwitchPortal={setActivePortal}
        intakeQueueCount={intakeReports.length}
        newQueriesCount={newQueriesCount}
      />

      {activePortal === "customer" ? (
        <main className="w-full">
          <CustomerHero />
          <ServicesCatalog
            selectedTierId={selectedTierId}
            onSelectTier={setSelectedTierId}
            selectedAddonIds={selectedAddonIds}
            onToggleAddon={handleToggleAddon}
            vehicleSize={vehicleSize}
            onChangeVehicleSize={setVehicleSize}
            onProceedToBooking={() =>
              document
                .getElementById("book-slot")
                ?.scrollIntoView({ behavior: "smooth" })
            }
          />
          <AiDirtAnalyzer onBookPackage={handleBookAnalyzedPackage} />
          <SlotBookingSection
            selectedTierId={selectedTierId}
            selectedAddonIds={selectedAddonIds}
            vehicleSize={vehicleSize}
            bookingDraft={bookingDraft}
            onUpdateDraft={(patch) =>
              setBookingDraft((prev) => ({ ...prev, ...patch }))
            }
            onOpenCheckout={handleOpenBookingCheckout}
          />
          <LiveStatusTracker
            jobCards={jobCards}
            realtimeConnected={realtimeConnected}
          />
          <ContactSection onSubmitQuery={handleSubmitCustomerQuery} />
        </main>
      ) : (
        <main className="w-full bg-[#0B0D10]/45">
          <OperationsOverviewBar
            dailyThroughput={dailyThroughput}
            occupiedBays={occupiedBays}
            totalBays={6}
            staffCheckedIn={staffCheckedInCount}
            totalStaff={staff.length}
            revenueTodayInr={revenueTodayInr}
            realtimeConnected={realtimeConnected}
          />
          <FaceIdAttendance
            staff={staff}
            jobCards={jobCards}
            onVerifyAttendanceCheckIn={handleVerifyAttendanceCheckIn}
            onAdvanceStageWithFaceId={handleAdvanceStageWithFaceId}
            onUpdateStaffStatus={handleUpdateStaffStatus}
            onUpdateStaffBay={handleUpdateStaffBay}
          />
          <IntakePhotosReview reports={intakeReports} />
          <FactoryBayWorkflow
            jobCards={jobCards}
            staff={staff}
            onAdvanceStage={handleAdvanceJobStage}
            onAssignBay={handleAssignJobBay}
            onAssignTechnician={handleAssignJobTechnician}
            onCollectBalance={handleCollectBalance}
          />
          <QueriesInbox
            queries={queries}
            onReplyQuery={handleReplyQuery}
            onResolveQuery={handleResolveQuery}
          />
        </main>
      )}

      {/* Footer */}
      <footer className="border-t border-[#2A2E35]/80 bg-[#0B0D10]/85 py-10 backdrop-blur-md">
        <div className="w-full max-w-[1920px] mx-auto flex flex-col items-center justify-between gap-4 px-6 text-center text-xs text-[#94A3B8] sm:flex-row sm:text-left md:px-10 lg:px-12">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="font-display text-base font-bold tracking-[0.18em] text-[#F5F5F7]">
              Z3 WASH FACTORY
            </span>
            <span className="hidden text-[#2A2E35] sm:inline">|</span>
            <span className="font-mono text-[11px] text-[#C8A97E]">
              Z3 CONNECT B2B2C AUTOMOTIVE OS
            </span>
          </div>
          <div className="font-mono text-[11px]">
            {activePortal === "customer"
              ? "CUSTOMER PORTAL (B2C) · CHENNAI FLAGSHIP"
              : "FACTORY PORTAL (B2B) · LIVE OPERATIONS"}
          </div>
        </div>
      </footer>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed right-4 bottom-4 left-4 z-40 border border-[#C8A97E] bg-[#14171D]/95 px-4 py-3 text-xs font-medium text-[#F5F5F7] shadow-2xl backdrop-blur-md sm:right-6 sm:bottom-6 sm:left-auto sm:max-w-md sm:px-5 sm:py-3.5">
          <span className="mr-2 font-mono text-[#C8A97E]">Z3 OS //</span>
          {toastMessage}
        </div>
      )}

      {/* Customer Razorpay / UPI Checkout Modal */}
      <UpiCheckoutModal
        key={
          checkoutOpen
            ? `${checkoutPayload?.plate ?? "checkout"}-${checkoutPayload?.basePriceInr ?? 0}-${checkoutPayload?.slotLabel ?? ""}`
            : "closed"
        }
        isOpen={checkoutOpen}
        payload={checkoutPayload}
        onClose={() => setCheckoutOpen(false)}
        onPaymentVerified={handleCustomerPaymentVerified}
        onSwitchToFactory={() => {
          setActivePortal("factory");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
    </div>
  );
}
