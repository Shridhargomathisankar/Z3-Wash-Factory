"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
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
import CeoImpactStrip from "@/components/factory/CeoImpactStrip";
import type { ControlTowerBay } from "@/components/FactoryControlTower";
import FaceIdAttendance from "@/components/factory/FaceIdAttendance";
import IntakePhotosReview from "@/components/factory/IntakePhotosReview";
import FactoryBayWorkflow from "@/components/factory/FactoryBayWorkflow";
import QueriesInbox from "@/components/factory/QueriesInbox";
import {
  ADD_ONS,
  BAY_STAGES,
  BOTTLENECK_THRESHOLD_MINS,
  BayStage,
  CustomerQuery,
  DirtSeverity,
  INITIAL_CUSTOMER_QUERIES,
  INITIAL_INTAKE_REPORTS,
  INITIAL_JOB_CARDS,
  INITIAL_STAFF_MEMBERS,
  INITIAL_STOCK_ITEMS,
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
  StockItem,
  TIME_SLOTS,
  VehicleSize,
  addonIdsFromNames,
  buildStageStatusMessage,
  formatTo12Hour,
} from "@/data/mockData";
import {
  isSupabaseConfigured,
  supabase,
  uploadImageToCarScans,
} from "@/lib/supabaseClient";

const FactoryControlTower = dynamic(
  () => import("@/components/FactoryControlTower"),
  { ssr: false }
);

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
  after_image_url?: string | null;
  status_message?: string | null;
  status_updated_at?: string | null;
  ai_notes: {
    dirtLevel?: DirtSeverity;
    issues?: string[];
    suggestedAddOns?: string[];
    statusMessage?: string;
    statusUpdatedAt?: string;
    afterImageUrl?: string;
  } | null;
  elapsed_minutes: number;
  created_at?: string;
}

interface SupabaseStockRow {
  id: string;
  name: string;
  category: string;
  percent: number;
  unit_label: string;
  reorder_threshold: number;
}

interface SupabaseEmployeeRow {
  id: string;
  name: string;
  role: string;
  assigned_bay: string;
  photo_url: string | null;
  today_status: string;
  last_check_in: string | null;
  created_at?: string;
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
    beforeImageUrl: row.image_url || "/samples/swift.png",
    afterImageUrl:
      row.after_image_url || row.ai_notes?.afterImageUrl || null,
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

function normalizeShiftStatus(raw?: string): ShiftStatus {
  if (raw === "Present" || raw === "On Break" || raw === "Off Shift") {
    return raw;
  }
  return "Absent";
}

function mapEmployeeRowToStaffMember(row: SupabaseEmployeeRow): StaffMember {
  const initials = row.name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const status = normalizeShiftStatus(row.today_status);

  return {
    id: `EMP-${row.id.slice(0, 6).toUpperCase()}`,
    supabaseId: row.id,
    name: row.name,
    role: row.role || "Detailing Technician",
    initials: initials || "Z3",
    assignedBay: row.assigned_bay || "BAY 01",
    status,
    checkedInAt:
      status === "Present" && row.last_check_in
        ? formatTo12Hour(row.last_check_in)
        : null,
    faceIdConfidence: status === "Present" ? 99 : 0,
    photoUrl: row.photo_url,
    snapshotUrl: row.photo_url,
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
  const [stock, setStock] = useState<StockItem[]>(INITIAL_STOCK_ITEMS);
  const [queries, setQueries] = useState<CustomerQuery[]>(
    INITIAL_CUSTOMER_QUERIES
  );
  const [dailyThroughput, setDailyThroughput] = useState<number>(48);
  const [revenueTodayInr, setRevenueTodayInr] = useState<number>(34200);

  // Safe CEO 30-Second Demo Simulation State (Admin-Only Backup)
  const [demoActive, setDemoActive] = useState<boolean>(false);
  const [demoPhaseIndex, setDemoPhaseIndex] = useState<number>(0);
  const [demoPhaseLabel, setDemoPhaseLabel] = useState<string>("");
  const demoTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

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

  const upsertEmployeeRow = useCallback((row: SupabaseEmployeeRow) => {
    const mapped = mapEmployeeRowToStaffMember(row);
    setStaff((prev) => {
      const idx = prev.findIndex(
        (emp) =>
          (emp.supabaseId && emp.supabaseId === row.id) ||
          emp.name.toLowerCase() === row.name.toLowerCase()
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          ...mapped,
          snapshotUrl: mapped.photoUrl || next[idx].snapshotUrl,
        };
        return next;
      }
      return [mapped, ...prev];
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
        { data: employeeRows },
        { data: queryRows },
        { data: stockRows, error: stockErr },
      ] = await Promise.all([
        client
          .from("bookings")
          .select("*")
          .order("created_at", { ascending: false }),
        client
          .from("employees")
          .select("*")
          .order("created_at", { ascending: false }),
        client
          .from("queries")
          .select("*")
          .order("created_at", { ascending: false }),
        client
          .from("stock_items")
          .select("*")
          .order("name", { ascending: true }),
      ]);

      if (!isMounted) return;

      if (!stockErr && stockRows && stockRows.length > 0) {
        setStock(
          (stockRows as SupabaseStockRow[]).map((s) => ({
            id: `STK-${s.id.slice(0, 6).toUpperCase()}`,
            supabaseId: s.id,
            name: s.name,
            category: s.category || "Consumables",
            percent: s.percent,
            unitLabel: s.unit_label || `${s.percent}% Remaining`,
            reorderThreshold: s.reorder_threshold ?? 20,
          }))
        );
      }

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

      if (employeeRows && employeeRows.length > 0) {
        const syncedEmployees = (employeeRows as SupabaseEmployeeRow[]).map(
          mapEmployeeRowToStaffMember
        );
        setStaff(syncedEmployees);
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
        { event: "*", schema: "public", table: "employees" },
        (payload) => {
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "UPDATE"
          ) {
            upsertEmployeeRow(payload.new as SupabaseEmployeeRow);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "stock_items" },
        (payload) => {
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "UPDATE"
          ) {
            const row = payload.new as SupabaseStockRow;
            setStock((prev) => {
              const idx = prev.findIndex(
                (item) =>
                  item.supabaseId === row.id ||
                  item.name.toLowerCase() === row.name.toLowerCase()
              );
              const mapped: StockItem = {
                id: `STK-${row.id.slice(0, 6).toUpperCase()}`,
                supabaseId: row.id,
                name: row.name,
                category: row.category || "Consumables",
                percent: row.percent,
                unitLabel: row.unit_label || `${row.percent}% Remaining`,
                reorderThreshold: row.reorder_threshold ?? 20,
              };
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = mapped;
                return next;
              }
              return [...prev, mapped];
            });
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
  }, [showToast, upsertBookingRow, upsertEmployeeRow, upsertQueryRow]);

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
        beforeImageUrl: bookingDraft.attachedPhotoUrl,
        afterImageUrl: null,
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

  // Space A: Register New Employee Face -> Supabase `employees` (starts Absent)
  const handleRegisterEmployee = async (payload: {
    name: string;
    role: string;
    assignedBay: string;
    photoUrl: string;
  }) => {
    if (supabase && isSupabaseConfigured) {
      const { data, error } = await supabase
        .from("employees")
        .insert({
          name: payload.name,
          role: payload.role,
          assigned_bay: payload.assignedBay,
          photo_url: payload.photoUrl,
          today_status: "Absent",
          last_check_in: null,
        })
        .select()
        .single();

      if (!error && data) {
        upsertEmployeeRow(data as SupabaseEmployeeRow);
        showToast(
          `Registered ${payload.name} (${payload.assignedBay}) — marked Absent until Face ID scan.`
        );
        return;
      }
    }

    const initials = payload.name
      .split(" ")
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

    const fallbackMember: StaffMember = {
      id: `EMP-${Math.floor(200 + Math.random() * 799)}`,
      name: payload.name,
      role: payload.role,
      initials: initials || "Z3",
      assignedBay: payload.assignedBay,
      status: "Absent",
      checkedInAt: null,
      faceIdConfidence: 0,
      photoUrl: payload.photoUrl,
      snapshotUrl: payload.photoUrl,
    };
    setStaff((prev) => [fallbackMember, ...prev]);
    showToast(
      `Registered ${payload.name} (${payload.assignedBay}) — marked Absent until Face ID scan.`
    );
  };

  // Space A: Staff Attendance Check-In ONLY (After OpenRouter Face Verification Match)
  const handleVerifyAttendanceCheckIn = async (payload: {
    staffId?: string;
    supabaseId?: string;
    employeeName: string;
    role: string;
    bay: string;
    checkInTime: string;
    snapshotUrl: string | null;
    confidence?: number;
  }) => {
    const time12 = formatTo12Hour(payload.checkInTime);
    const matchedScore = payload.confidence ?? 98;

    setStaff((prev) =>
      prev.map((emp) =>
        (payload.supabaseId && emp.supabaseId === payload.supabaseId) ||
        (payload.staffId && emp.id === payload.staffId) ||
        emp.name.toLowerCase() === payload.employeeName.toLowerCase()
          ? {
              ...emp,
              status: "Present",
              assignedBay: payload.bay,
              checkedInAt: time12,
              faceIdConfidence: matchedScore,
              snapshotUrl: payload.snapshotUrl || emp.photoUrl,
            }
          : emp
      )
    );

    if (supabase && isSupabaseConfigured) {
      if (payload.supabaseId) {
        await supabase
          .from("employees")
          .update({
            today_status: "Present",
            last_check_in: time12,
            assigned_bay: payload.bay,
          })
          .eq("id", payload.supabaseId);
      } else {
        await supabase
          .from("employees")
          .update({
            today_status: "Present",
            last_check_in: time12,
            assigned_bay: payload.bay,
          })
          .eq("name", payload.employeeName);
      }

      await supabase.from("attendance").insert({
        employee_id: payload.supabaseId ?? payload.staffId ?? null,
        employee_name: payload.employeeName,
        check_in_time: time12,
        assigned_bay: payload.bay,
        status: "Present",
        snapshot_url: payload.snapshotUrl,
      });
    }

    showToast(`Verified: ${payload.employeeName} marked Present at ${time12}`);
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

  const handleUpdateStaffStatus = async (
    staffId: string,
    status: ShiftStatus
  ) => {
    const target = staff.find((s) => s.id === staffId);
    const nextTime =
      status === "Absent" || status === "Off Shift"
        ? null
        : target?.checkedInAt ?? formatTo12Hour(new Date());

    setStaff((prev) =>
      prev.map((emp) =>
        emp.id === staffId
          ? {
              ...emp,
              status,
              checkedInAt: nextTime,
            }
          : emp
      )
    );

    if (supabase && isSupabaseConfigured && target?.supabaseId) {
      await supabase
        .from("employees")
        .update({
          today_status: status,
          last_check_in: nextTime,
        })
        .eq("id", target.supabaseId);
    }
  };

  const handleUpdateStaffBay = async (staffId: string, bay: string) => {
    const target = staff.find((s) => s.id === staffId);
    setStaff((prev) =>
      prev.map((emp) =>
        emp.id === staffId ? { ...emp, assignedBay: bay } : emp
      )
    );

    if (supabase && isSupabaseConfigured && target?.supabaseId) {
      await supabase
        .from("employees")
        .update({ assigned_bay: bay })
        .eq("id", target.supabaseId);
    }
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

  const handleUploadCompletionPhoto = async (jobId: string, file: File) => {
    const target = jobCards.find((c) => c.id === jobId);
    if (!target) return;

    const { publicUrl } = await uploadImageToCarScans(
      file,
      "bookings",
      `after-${target.plate.toLowerCase().replace(/[^a-z0-9]/g, "")}.png`
    );
    const afterUrl = publicUrl || URL.createObjectURL(file);

    setJobCards((prev) =>
      prev.map((card) =>
        card.id === jobId ? { ...card, afterImageUrl: afterUrl } : card
      )
    );
    showToast(`Completion photo attached for ${target.plate} Before/After proof.`);

    if (supabase && isSupabaseConfigured && target.supabaseId) {
      const { error } = await supabase
        .from("bookings")
        .update({ after_image_url: afterUrl })
        .eq("id", target.supabaseId);

      if (error) {
        await supabase
          .from("bookings")
          .update({
            ai_notes: {
              afterImageUrl: afterUrl,
              statusMessage: target.statusMessage,
              statusUpdatedAt: target.statusUpdatedAt,
            },
          })
          .eq("id", target.supabaseId);
      }
    }
  };

  // Safe 30-Second CEO Demo Simulation (Zero-lag offline backup)
  const stopDemoSimulation = useCallback(() => {
    demoTimersRef.current.forEach((t) => clearTimeout(t));
    demoTimersRef.current = [];
    setDemoActive(false);
    setDemoPhaseIndex(0);
    setDemoPhaseLabel("");
  }, []);

  useEffect(() => {
    return () => {
      demoTimersRef.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  const handleToggleDemoMode = () => {
    if (demoActive) {
      stopDemoSimulation();
      showToast("Demo simulation stopped.");
      return;
    }

    const demoId = "JC-DEMO";
    const demoPlate = "TN-01-Z3-2026";
    const now12 = formatTo12Hour(new Date());

    setDemoActive(true);
    setDemoPhaseIndex(1);
    setDemoPhaseLabel("Incoming Car · ANPR Entry Gate");

    // Phase 1 (0s): Incoming car at ANPR gate & Bay 04 intake
    const demoJobStart: JobCard = {
      id: demoId,
      plate: demoPlate,
      vehicleName: "Hyundai Creta SX (Demo)",
      customerName: "Z3 Executive Review",
      bayNumber: "BAY 04",
      stage: "checked_in",
      tierId: "signature",
      addonIds: ["ceramic-topup", "headlight-polishing"],
      technician: "Karthik Subramanian",
      elapsedMinutes: 4,
      totalInr: 4500,
      advancePaid: 1000,
      balanceDue: 3500,
      paymentStatus: "advance_paid",
      slotLabel: now12,
      statusMessage: `ANPR Gate verified ${demoPlate} — assigned to BAY 04 at ${now12}`,
      statusUpdatedAt: now12,
      beforeImageUrl: "/samples/creta.png",
      afterImageUrl: null,
    };

    setJobCards((prev) => [
      demoJobStart,
      ...prev.filter((j) => j.id !== demoId),
    ]);
    setDailyThroughput((n) => n + 1);
    setRevenueTodayInr((r) => r + 1000);
    showToast(`Demo Step 1/5: ${demoPlate} checked in via ANPR Entry Gate.`);

    // Phase 2 (6s): AI Scan + Smart Wash + Snow Foam decrement
    const t2 = setTimeout(() => {
      const ts = formatTo12Hour(new Date());
      setDemoPhaseIndex(2);
      setDemoPhaseLabel("AI Scan · Smart Wash Active");
      setJobCards((prev) =>
        prev.map((j) =>
          j.id === demoId
            ? {
                ...j,
                stage: "washing_completed",
                elapsedMinutes: 14,
                statusMessage: `AI Dirt Scan complete — Smart Snow Foam Wash finished at ${ts}`,
                statusUpdatedAt: ts,
              }
            : j
        )
      );
      setStock((prev) =>
        prev.map((s) =>
          s.id === "STK-SNOW"
            ? { ...s, percent: Math.max(5, s.percent - 4) }
            : s
        )
      );
    }, 6000);

    // Phase 3 (12s): Polishing & Detailing + Shampoo/Ceramic decrement
    const t3 = setTimeout(() => {
      const ts = formatTo12Hour(new Date());
      setDemoPhaseIndex(3);
      setDemoPhaseLabel("Polishing & Detailing · Ceramic");
      setJobCards((prev) =>
        prev.map((j) =>
          j.id === demoId
            ? {
                ...j,
                stage: "polishing",
                elapsedMinutes: 24,
                statusMessage: `Machine polishing & SiO2 coat active in BAY 04 at ${ts}`,
                statusUpdatedAt: ts,
              }
            : j
        )
      );
      setStock((prev) =>
        prev.map((s) =>
          s.id === "STK-SHAMPOO"
            ? { ...s, percent: Math.max(5, s.percent - 4) }
            : s.id === "STK-CERAMIC"
              ? { ...s, percent: Math.max(4, s.percent - 3) }
              : s
        )
      );
    }, 12000);

    // Phase 4 (18s): Quality Control + Microfiber decrement
    const t4 = setTimeout(() => {
      const ts = formatTo12Hour(new Date());
      setDemoPhaseIndex(4);
      setDemoPhaseLabel("Quality Control · LED Inspection");
      setJobCards((prev) =>
        prev.map((j) =>
          j.id === demoId
            ? {
                ...j,
                stage: "qc",
                elapsedMinutes: 30,
                statusMessage: `Optical LED swirl inspection underway by Pranav Venkatesh at ${ts}`,
                statusUpdatedAt: ts,
              }
            : j
        )
      );
      setStock((prev) =>
        prev.map((s) =>
          s.id === "STK-MICRO"
            ? { ...s, percent: Math.max(5, s.percent - 4) }
            : s
        )
      );
    }, 18000);

    // Phase 5 (24s): Ready + Before/After proof + Balance settled
    const t5 = setTimeout(() => {
      const ts = formatTo12Hour(new Date());
      setDemoPhaseIndex(5);
      setDemoPhaseLabel("Ready for Pickup · Proof Ready");
      setJobCards((prev) =>
        prev.map((j) =>
          j.id === demoId
            ? {
                ...j,
                stage: "ready",
                elapsedMinutes: 34,
                balanceDue: 0,
                paymentStatus: "Paid",
                afterImageUrl: "/samples/swift.png",
                statusMessage: `Studio Ready & Final Balance Paid (${ts}) — Before/After proof live.`,
                statusUpdatedAt: ts,
              }
            : j
        )
      );
      setRevenueTodayInr((r) => r + 3500);
      showToast(
        `Demo Step 5/5: ${demoPlate} Ready for Pickup — Before/After proof & stock sync complete.`
      );
    }, 24000);

    // End sequence at 30s
    const t6 = setTimeout(() => {
      stopDemoSimulation();
    }, 30000);

    demoTimersRef.current = [t2, t3, t4, t5, t6];
  };

  const controlTowerBays = useMemo<ControlTowerBay[]>(() => {
    const bayNums = ["BAY 01", "BAY 02", "BAY 03", "BAY 04"];
    return bayNums.map((bayNum) => {
      const card =
        jobCards.find((j) => j.bayNumber === bayNum && j.stage !== "ready") ??
        jobCards.find((j) => j.bayNumber === bayNum);

      if (!card) {
        return { bayNumber: bayNum, occupied: false };
      }

      const stageMeta = BAY_STAGES.find((s) => s.id === card.stage);
      const assignedStaff = staff.find(
        (s) => s.name.toLowerCase() === card.technician.toLowerCase()
      );

      return {
        bayNumber: bayNum,
        occupied: true,
        plate: card.plate,
        vehicleName: card.vehicleName,
        stageId: card.stage,
        stageLabel: stageMeta?.label ?? "Checked In",
        technician: card.technician,
        elapsedMinutes: card.elapsedMinutes,
        isBottleneck:
          card.stage !== "ready" &&
          card.elapsedMinutes > BOTTLENECK_THRESHOLD_MINS,
        faceIdVerified: assignedStaff?.status === "Present",
      };
    });
  }, [jobCards, staff]);

  const occupiedBays = Math.min(6, jobCards.length);
  const queueCount = jobCards.filter((j) => j.stage !== "ready").length;
  const avgWaitMinutes =
    queueCount > 0
      ? Math.max(
          5,
          Math.round(
            jobCards
              .filter((j) => j.stage !== "ready")
              .reduce((acc, j) => acc + j.elapsedMinutes, 0) /
              Math.max(1, queueCount * 2)
          )
        )
      : 0;
  const staffCheckedInCount = staff.filter(
    (s) => s.status === "Present"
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
          <CeoImpactStrip
            jobCards={jobCards}
            revenueTodayInr={revenueTodayInr}
            demoActive={demoActive}
            demoPhaseIndex={demoPhaseIndex}
            demoPhaseLabel={demoPhaseLabel}
            onToggleDemoMode={handleToggleDemoMode}
          />
          <FactoryControlTower
            bays={controlTowerBays}
            stock={stock}
            queueCount={queueCount}
            avgWaitMinutes={avgWaitMinutes}
            demoActive={demoActive}
            demoPhaseIndex={demoPhaseIndex}
            demoPhaseLabel={demoPhaseLabel}
          />
          <FaceIdAttendance
            staff={staff}
            jobCards={jobCards}
            onRegisterEmployee={handleRegisterEmployee}
            onVerifyAttendanceCheckIn={handleVerifyAttendanceCheckIn}
            onAdvanceStageWithFaceId={handleAdvanceStageWithFaceId}
            onUpdateStaffStatus={handleUpdateStaffStatus}
            onUpdateStaffBay={handleUpdateStaffBay}
            onShowToast={showToast}
          />
          <IntakePhotosReview reports={intakeReports} />
          <FactoryBayWorkflow
            jobCards={jobCards}
            staff={staff}
            onAdvanceStage={handleAdvanceJobStage}
            onAssignBay={handleAssignJobBay}
            onAssignTechnician={handleAssignJobTechnician}
            onCollectBalance={handleCollectBalance}
            onUploadCompletionPhoto={handleUploadCompletionPhoto}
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
        <div
          className={`fixed right-4 bottom-4 left-4 z-40 border bg-[#14171D]/95 px-4 py-3 text-xs font-medium shadow-2xl backdrop-blur-md sm:right-6 sm:bottom-6 sm:left-auto sm:max-w-md sm:px-5 sm:py-3.5 ${
            toastMessage.startsWith("Verified:")
              ? "border-emerald-500/70 text-emerald-200"
              : toastMessage.startsWith("Face did not match") ||
                  toastMessage.startsWith("Warning:")
                ? "border-rose-500/70 text-rose-200"
                : "border-[#C8A97E] text-[#F5F5F7]"
          }`}
        >
          <span
            className={`mr-2 font-mono ${
              toastMessage.startsWith("Verified:")
                ? "text-emerald-400"
                : toastMessage.startsWith("Face did not match") ||
                    toastMessage.startsWith("Warning:")
                  ? "text-rose-400"
                  : "text-[#C8A97E]"
            }`}
          >
            Z3 OS //
          </span>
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
