import { useEffect, useMemo, useState } from "react";

import {
  Activity,
  Calendar,
  CheckCircle2,
  Eye,
  FileText,
  Search,
  Stethoscope,
  User,
  X,
} from "lucide-react";

import apiClient from "../../services/api/client";
import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";

/* =========================================================
   TYPES
   ========================================================= */

interface TherapyPlanItem {
  day: number;
  therapyId: string;
  therapyName: string;
  durationMinutes: number;
  sequenceOrder: number;
}

interface TherapyPlan {
  id: string;
  patientId: string;
  doctorId: string;
  planName: string;
  diagnosis: string | null;
  startDate: string;
  endDate: string;
  status: string;
  therapies: TherapyPlanItem[];
}

interface TherapySession {
  id: string;
  therapyPlanId: string;
  status: string;
}

interface Patient {
  id: string;
  userId?: string;
  fullName: string;
  email?: string;
  phone?: string;
}

interface Doctor {
  id: string;
  userId?: string;
  fullName: string;
  email?: string;
  phone?: string;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

/* =========================================================
   HELPERS
   ========================================================= */

function formatDate(date: string) {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateRange(startDate: string, endDate: string) {
  if (!startDate && !endDate) {
    return "—";
  }

  if (startDate === endDate) {
    return formatDate(startDate);
  }

  return `${formatDate(startDate)} – ${formatDate(endDate)}`;
}

function formatStatus(status: string) {
  switch (status?.toUpperCase()) {
    case "IN_PROGRESS":
      return "In Progress";

    case "ACTIVE":
      return "Active";

    case "COMPLETED":
      return "Completed";

    case "CANCELLED":
      return "Cancelled";

    case "PLANNED":
      return "Planned";

    default:
      return status
        ? status
            .toLowerCase()
            .replace(/\_/g, " ")
            .replace(/\b\w/g, (char) => char.toUpperCase())
        : "Unknown";
  }
}

type PlanCardFilter = "ALL" | "ACTIVE_GROUP" | "COMPLETED" | "CANCELLED";

const CARD_FILTER_LABELS: Record<PlanCardFilter, string> = {
  ALL: "All Plans",
  ACTIVE_GROUP: "Active Plans",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

function getStatusClasses(status: string) {
  switch (status?.toUpperCase()) {
    case "COMPLETED":
      return {
        badge: "border-[#DED6ED] bg-[#F0EDF7] text-[#76649A]",
        dot: "bg-[#76649A]",
      };

    case "CANCELLED":
      return {
        badge: "border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145]",
        dot: "bg-[#9A5145]",
      };

    case "ACTIVE":
    case "IN_PROGRESS":
      return {
        badge: "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]",
        dot: "bg-[#34765E]",
      };

    case "PLANNED":
      return {
        badge: "border-[#EEDCCB] bg-[#FBF1E8] text-[#A46A4C]",
        dot: "bg-[#A46A4C]",
      };

    default:
      return {
        badge: "border-[#E7E1D5] bg-[#F3F4F0] text-[#68756B]",
        dot: "bg-[#8A948C]",
      };
  }
}

/* =========================================================
   COMPONENT
   ========================================================= */

function AdminTherapyPlansPage() {
  const [therapyPlans, setTherapyPlans] = useState<TherapyPlan[]>([]);
  const [therapySessions, setTherapySessions] = useState<TherapySession[]>(
    []
  );

  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [cardFilter, setCardFilter] = useState<PlanCardFilter>("ALL");

  const [selectedPlan, setSelectedPlan] = useState<TherapyPlan | null>(null);

  /* =========================================================
     LOAD DATA
     ========================================================= */

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError("");

        const [
          therapyPlansResponse,
          therapySessionsResponse,
          patientsResponse,
          doctorsResponse,
        ] = await Promise.all([
          apiClient.get<ApiResponse<TherapyPlan[]>>("/therapy-plans"),

          apiClient.get<ApiResponse<TherapySession[]>>(
            "/therapy-sessions"
          ),

          apiClient.get<ApiResponse<Patient[]>>("/patients"),

          apiClient.get<ApiResponse<Doctor[]>>("/doctors"),
        ]);

        setTherapyPlans(therapyPlansResponse.data.data ?? []);

        setTherapySessions(therapySessionsResponse.data.data ?? []);

        setPatients(patientsResponse.data.data ?? []);

        setDoctors(doctorsResponse.data.data ?? []);
      } catch (err: any) {
        console.error("Failed to load therapy plans:", err);

        setError(
          err?.response?.data?.message ||
            "Unable to load therapy plans. Please try again."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  /* =========================================================
     PATIENT / DOCTOR LOOKUP
     ========================================================= */

  const patientMap = useMemo(() => {
    const map = new Map<string, Patient>();

    patients.forEach((patient) => {
      if (patient.id) {
        map.set(patient.id, patient);
      }
    });

    return map;
  }, [patients]);

  const doctorMap = useMemo(() => {
    const map = new Map<string, Doctor>();

    doctors.forEach((doctor) => {
      if (doctor.id) {
        map.set(doctor.id, doctor);
      }
    });

    return map;
  }, [doctors]);

  const getPatientName = (patientId: string) => {
    return patientMap.get(patientId)?.fullName || "Unknown Patient";
  };

  const getDoctorName = (doctorId: string) => {
    return doctorMap.get(doctorId)?.fullName || "Unknown Doctor";
  };

  /* =========================================================
     PROGRESS
     ========================================================= */

  const getPlanProgress = (planId: string) => {
    const sessions = therapySessions.filter(
      (session) => session.therapyPlanId === planId
    );

    const total = sessions.length;

    const completed = sessions.filter(
      (session) => session.status?.toUpperCase() === "COMPLETED"
    ).length;

    const percentage =
      total === 0 ? 0 : Math.round((completed / total) * 100);

    return {
      completed,
      total,
      percentage,
    };
  };

  const handleSelectCardFilter = (nextFilter: PlanCardFilter) => {
    if (nextFilter === "ALL") {
      setCardFilter("ALL");
      return;
    }
    setCardFilter((prev) => (prev === nextFilter ? "ALL" : nextFilter));
  };

  /* =========================================================
     SEARCH + FILTER
     ========================================================= */

  const filteredPlans = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return therapyPlans.filter((plan) => {
      const patientName = getPatientName(plan.patientId).toLowerCase();

      const doctorName = getDoctorName(plan.doctorId).toLowerCase();

      const normalizedStatus = plan.status?.toUpperCase();

      const matchesSearch =
        !query ||
        plan.planName?.toLowerCase().includes(query) ||
        plan.patientId?.toLowerCase().includes(query) ||
        plan.doctorId?.toLowerCase().includes(query) ||
        plan.diagnosis?.toLowerCase().includes(query) ||
        patientName.includes(query) ||
        doctorName.includes(query);

      const matchesCard =
        cardFilter === "ALL" ||
        (cardFilter === "ACTIVE_GROUP"
          ? ["ACTIVE", "IN_PROGRESS"].includes(normalizedStatus)
          : normalizedStatus === cardFilter);

      const matchesStatus =
        statusFilter === "ALL" ||
        normalizedStatus === statusFilter;

      return matchesSearch && matchesCard && matchesStatus;
    });
  }, [
    therapyPlans,
    therapySessions,
    searchQuery,
    cardFilter,
    statusFilter,
    patientMap,
    doctorMap,
  ]);

  /* =========================================================
     STATS
     ========================================================= */

  const totalPlans = therapyPlans.length;

  const activePlans = therapyPlans.filter((plan) =>
    ["ACTIVE", "IN_PROGRESS"].includes(plan.status?.toUpperCase())
  ).length;

  const completedPlans = therapyPlans.filter(
    (plan) => plan.status?.toUpperCase() === "COMPLETED"
  ).length;

  const cancelledPlans = therapyPlans.filter(
    (plan) => plan.status?.toUpperCase() === "CANCELLED"
  ).length;

  /* =========================================================
     RENDER
     ========================================================= */

  return (
    <div className="flex min-h-screen bg-[#F8F6F0]">
      <Sidebar role="ADMIN" />

      <div className="flex min-w-0 flex-1 flex-col lg:ml-72">
        <Topbar
          title="Admin Portal"
          userName="Riya Maurya"
          role="ADMIN"
        />

        <main className="flex-1 p-4 md:p-6">
          <div className="mx-auto max-w-[1450px] space-y-4">
            {/* =====================================================
                HEADER
               ===================================================== */}

            <div>
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
                Clinical Care Oversight
              </p>

              <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
                Therapy Plans
              </h1>

              <p className="mt-2 text-sm font-normal leading-relaxed text-[#6B7468]">
                Monitor and review patient treatment plans, schedules, and completion progress.
              </p>
            </div>

            {/* =====================================================
                STATS (CLICKABLE FILTERS)
               ===================================================== */}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
              {/* Total */}

              <button
                type="button"
                onClick={() => handleSelectCardFilter("ALL")}
                aria-pressed={cardFilter === "ALL"}
                className={`group flex flex-col justify-between rounded-2xl border p-4 text-left shadow-xs transition duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-sm ${
                  cardFilter === "ALL"
                    ? "border-[#365F91] bg-[#EEF3FA] ring-2 ring-[#365F91]/25"
                    : "border-[#D5E1F0] bg-[#EEF3FA] hover:border-[#ABC3E0]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#365F91]">
                      Total Plans
                    </p>

                    <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#1F3D2E]">
                      {totalPlans}
                    </p>
                  </div>

                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91] transition group-hover:scale-105">
                    <FileText size={18} />
                  </div>
                </div>

                <p className="mt-2 text-[11px] text-[#546B87]">All prescribed plans</p>
              </button>

              {/* Active */}

              <button
                type="button"
                onClick={() => handleSelectCardFilter("ACTIVE_GROUP")}
                aria-pressed={cardFilter === "ACTIVE_GROUP"}
                className={`group flex flex-col justify-between rounded-2xl border p-4 text-left shadow-xs transition duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-sm ${
                  cardFilter === "ACTIVE_GROUP"
                    ? "border-[#1F3D2E] bg-[#EAF3EF] ring-2 ring-[#1F3D2E]/25"
                    : "border-[#CFE4D9] bg-[#EAF3EF] hover:border-[#9ECBB4]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#34765E]">
                      Active Plans
                    </p>

                    <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#1F3D2E]">
                      {activePlans}
                    </p>
                  </div>

                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E] transition group-hover:scale-105">
                    <Activity size={18} />
                  </div>
                </div>

                <p className="mt-2 text-[11px] text-[#547366]">Active & in progress</p>
              </button>

              {/* Completed */}

              <button
                type="button"
                onClick={() => handleSelectCardFilter("COMPLETED")}
                aria-pressed={cardFilter === "COMPLETED"}
                className={`group flex flex-col justify-between rounded-2xl border p-4 text-left shadow-xs transition duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-sm ${
                  cardFilter === "COMPLETED"
                    ? "border-[#76649A] bg-[#F0EDF7] ring-2 ring-[#76649A]/25"
                    : "border-[#DED6ED] bg-[#F0EDF7] hover:border-[#BEB0DA]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#76649A]">
                      Completed
                    </p>

                    <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#1F3D2E]">
                      {completedPlans}
                    </p>
                  </div>

                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E5DFF0] text-[#76649A] transition group-hover:scale-105">
                    <CheckCircle2 size={18} />
                  </div>
                </div>

                <p className="mt-2 text-[11px] text-[#6B5D88]">Finished treatment courses</p>
              </button>

              {/* Cancelled */}

              <button
                type="button"
                onClick={() => handleSelectCardFilter("CANCELLED")}
                aria-pressed={cardFilter === "CANCELLED"}
                className={`group flex flex-col justify-between rounded-2xl border p-4 text-left shadow-xs transition duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-sm ${
                  cardFilter === "CANCELLED"
                    ? "border-[#A46A4C] bg-[#FAEEEE] ring-2 ring-[#A46A4C]/25"
                    : "border-[#EBD8D8] bg-[#FAEEEE] hover:border-[#D9B1B1]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#9A5145]">
                      Cancelled
                    </p>

                    <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#1F3D2E]">
                      {cancelledPlans}
                    </p>
                  </div>

                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3DFDF] text-[#9A5145] transition group-hover:scale-105">
                    <X size={18} />
                  </div>
                </div>

                <p className="mt-2 text-[11px] text-[#7D5852]">Discontinued plans</p>
              </button>
            </div>

            {/* =====================================================
                SEARCH + FILTER
               ===================================================== */}

            <div className="rounded-2xl border border-[#E7E1D5] bg-white p-3.5 shadow-xs">
              <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
                <div className="relative flex-1">
                  <Search
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A948C]"
                  />

                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(event) =>
                      setSearchQuery(event.target.value)
                    }
                    placeholder="Search by plan, patient, doctor or diagnosis..."
                    className="h-10 w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] pl-9 pr-3.5 text-[13px] text-[#1F3D2E] outline-none transition placeholder:text-[#9AA39C] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value)
                  }
                  className="h-10 rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 text-[13px] font-medium text-[#1F3D2E] outline-none transition focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                >
                  <option value="ALL">
                    All Statuses
                  </option>

                  <option value="IN_PROGRESS">
                    In Progress
                  </option>

                  <option value="ACTIVE">
                    Active
                  </option>

                  <option value="PLANNED">
                    Planned
                  </option>

                  <option value="COMPLETED">
                    Completed
                  </option>

                  <option value="CANCELLED">
                    Cancelled
                  </option>
                </select>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EDE4] pt-2.5 text-[11px] text-[#6F7568]">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    Showing{" "}
                    <span className="font-semibold text-[#1F3D2E]">
                      {filteredPlans.length}
                    </span>{" "}
                    of{" "}
                    <span className="font-semibold text-[#1F3D2E]">
                      {therapyPlans.length}
                    </span>{" "}
                    therapy plans
                  </span>

                  <span className="inline-flex items-center rounded-full border border-[#D4E2D6] bg-[#EAF0E3] px-2.5 py-0.5 text-[11px] font-medium text-[#1F3D2E]">
                    Filter: {CARD_FILTER_LABELS[cardFilter]}
                    {statusFilter !== "ALL"
                      ? ` • ${formatStatus(statusFilter)}`
                      : ""}
                  </span>
                </div>

                {(cardFilter !== "ALL" ||
                  statusFilter !== "ALL" ||
                  searchQuery.trim() !== "") && (
                  <button
                    type="button"
                    onClick={() => {
                      setCardFilter("ALL");
                      setStatusFilter("ALL");
                      setSearchQuery("");
                    }}
                    className="font-medium text-[#A46A4C] transition hover:text-[#1F3D2E]"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            </div>

            {/* =====================================================
                ERROR
               ===================================================== */}

            {error && (
              <div className="rounded-2xl border border-[#EBD8D8] bg-[#FAEEEE] px-4 py-3 text-[13px] text-[#9A5145] shadow-xs">
                {error}
              </div>
            )}

            {/* =====================================================
                LOADING / EMPTY / TABLE
               ===================================================== */}

            {loading ? (
              <div className="rounded-2xl border border-[#E7E1D5] bg-white p-10 text-center shadow-xs">
                <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#1F3D2E] border-t-transparent" />

                <p className="text-[13px] font-medium text-[#1F3D2E]">
                  Loading therapy plans...
                </p>

                <p className="mt-1 text-xs text-[#6F7568]">
                  Retrieving patient treatment plans, doctors, and session progress.
                </p>
              </div>
            ) : filteredPlans.length === 0 ? (
              <div className="rounded-2xl border border-[#E7E1D5] bg-white p-10 text-center shadow-xs">
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3] text-[#1F3D2E]">
                  <FileText size={20} />
                </div>

                <h3 className="text-base font-semibold text-[#1F3D2E]">
                  No therapy plans found
                </h3>

                <p className="mt-1 text-[13px] text-[#6F7568]">
                  Try changing your search query, status dropdown, or selected card filter.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#E7E1D5] bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-[#E7E1D5] bg-[#EAF0E3]/65 text-left">
                        <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                          Therapy Plan
                        </th>

                        <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                          Patient
                        </th>

                        <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                          Doctor
                        </th>

                        <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                          Schedule
                        </th>

                        <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                          Status
                        </th>

                        <th className="px-4 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                          Action
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#EFEBE0]">
                      {filteredPlans.map((plan) => {
                        const statusClasses = getStatusClasses(
                          plan.status
                        );

                        const patientName = getPatientName(
                          plan.patientId
                        );

                        const doctorName = getDoctorName(
                          plan.doctorId
                        );

                        return (
                          <tr
                            key={plan.id}
                            className="transition-colors duration-150 hover:bg-[#FAF8F2]"
                          >
                            {/* PLAN */}

                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg border border-[#D4E2D6] bg-[#EAF0E3] text-[#1F3D2E]">
                                  <FileText size={16} />
                                </div>

                                <div className="min-w-0">
                                  <p className="max-w-[210px] truncate text-[13px] font-semibold text-[#1F3D2E]">
                                    {plan.planName ||
                                      "Unnamed Plan"}
                                  </p>

                                  <p className="mt-0.5 max-w-[210px] truncate text-[11px] text-[#6F7568]">
                                    {plan.diagnosis ||
                                      "No diagnosis"}
                                  </p>
                                </div>
                              </div>
                            </td>

                            {/* PATIENT */}

                            <td className="px-4 py-3">
                              <div className="min-w-0">
                                <p className="max-w-[160px] truncate text-[13px] font-medium text-[#1F3D2E]">
                                  {patientName}
                                </p>

                                <p className="mt-0.5 max-w-[160px] truncate text-[11px] text-[#8A948C]">
                                  ID: {plan.patientId}
                                </p>
                              </div>
                            </td>

                            {/* DOCTOR */}

                            <td className="px-4 py-3">
                              <div className="min-w-0">
                                <p className="max-w-[160px] truncate text-[13px] font-medium text-[#1F3D2E]">
                                  {doctorName}
                                </p>

                                <p className="mt-0.5 max-w-[160px] truncate text-[11px] text-[#8A948C]">
                                  ID: {plan.doctorId}
                                </p>
                              </div>
                            </td>

                            {/* SCHEDULE */}

                            <td className="px-4 py-3 whitespace-nowrap">
                              <p className="text-xs font-medium text-[#1F3D2E]">
                                {formatDateRange(
                                  plan.startDate,
                                  plan.endDate
                                )}
                              </p>
                            </td>

                            {/* STATUS */}

                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusClasses.badge}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${statusClasses.dot}`}
                                />

                                {formatStatus(plan.status)}
                              </span>
                            </td>

                            {/* ACTION */}

                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedPlan(plan)
                                }
                                title="View Details"
                                aria-label="View Details"
                                className="inline-flex items-center justify-center rounded-lg border border-[#C8DCCB] bg-[#FAF8F2] p-1.5 text-[#1F3D2E] transition duration-150 hover:border-[#1F3D2E] hover:bg-[#1F3D2E] hover:text-white cursor-pointer"
                              >
                                <Eye size={13} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-[#E7E1D5] bg-[#FAF8F2] px-4 py-2.5 text-[11px] font-medium text-[#6F7568]">
                  Showing {filteredPlans.length} of{" "}
                  {therapyPlans.length} therapy plans
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* =========================================================
          VIEW DETAILS MODAL
         ========================================================= */}

      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F3D2E]/45 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#E7E1D5] bg-white shadow-2xl">
            {/* MODAL HEADER */}

            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E7E1D5] bg-[#F8F6F0] px-6 py-5 md:px-7">
              <div className="min-w-0 pr-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A46A4C]">
                  Therapy Plan Dossier
                </p>

                <h2 className="mt-1 truncate font-serif text-xl font-semibold text-[#1F3D2E] md:text-2xl">
                  {selectedPlan.planName}
                </h2>

                {selectedPlan.diagnosis && (
                  <p className="mt-1 line-clamp-2 text-xs text-[#6F7568]">
                    {selectedPlan.diagnosis}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="shrink-0 rounded-xl border border-transparent p-2 text-[#6F7568] transition hover:border-[#DCD7C9] hover:bg-white hover:text-[#1F3D2E]"
                aria-label="Close therapy plan modal"
              >
                <X size={20} />
              </button>
            </div>

            {/* MODAL CONTENT */}

            <div className="space-y-5 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
              {/* PEOPLE + DATES */}

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {/* PATIENT */}

                <div className="rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF]/55 p-4">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#34765E]">
                    <User size={13} />
                    <span>Patient</span>
                  </div>

                  <p className="mt-2 text-base font-semibold text-[#1F3D2E]">
                    {getPatientName(
                      selectedPlan.patientId
                    )}
                  </p>

                  <p className="mt-1 break-all text-xs text-[#547366]">
                    ID: {selectedPlan.patientId}
                  </p>
                </div>

                {/* DOCTOR */}

                <div className="rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA]/55 p-4">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#365F91]">
                    <Stethoscope size={13} />
                    <span>Doctor</span>
                  </div>

                  <p className="mt-2 text-base font-semibold text-[#1F3D2E]">
                    {getDoctorName(
                      selectedPlan.doctorId
                    )}
                  </p>

                  <p className="mt-1 break-all text-xs text-[#546B87]">
                    ID: {selectedPlan.doctorId}
                  </p>
                </div>

                {/* START DATE */}

                <div className="rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] p-4">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7D8C72]">
                    <Calendar size={13} />
                    <span>Start Date</span>
                  </div>

                  <p className="mt-2 text-sm font-semibold text-[#1F3D2E]">
                    {formatDate(
                      selectedPlan.startDate
                    )}
                  </p>
                </div>

                {/* END DATE */}

                <div className="rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] p-4">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#A46A4C]">
                    <Calendar size={13} />
                    <span>End Date</span>
                  </div>

                  <p className="mt-2 text-sm font-semibold text-[#1F3D2E]">
                    {formatDate(
                      selectedPlan.endDate
                    )}
                  </p>
                </div>
              </div>

              {/* PROGRESS */}

              {(() => {
                const progress = getPlanProgress(
                  selectedPlan.id
                );

                return (
                  <div className="rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3]/60 p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#4C5C4E]">
                          Treatment Progress
                        </p>

                        <p className="mt-1 text-sm font-medium text-[#1F3D2E]">
                          {progress.completed} of{" "}
                          {progress.total} sessions completed
                        </p>
                      </div>

                      <span className="text-xl font-bold text-[#1F3D2E]">
                        {progress.percentage}%
                      </span>
                    </div>

                    <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/80 ring-1 ring-[#D4E2D6]">
                      <div
                        className="h-full rounded-full bg-[#1F3D2E] transition-all duration-300"
                        style={{
                          width: `${progress.percentage}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })()}

              {/* STATUS */}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] p-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7D8C72]">
                    Plan Status
                  </p>

                  <p className="mt-1 text-xs text-[#6F7568]">
                    Current treatment plan status
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                    getStatusClasses(
                      selectedPlan.status
                    ).badge
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      getStatusClasses(
                        selectedPlan.status
                      ).dot
                    }`}
                  />

                  {formatStatus(selectedPlan.status)}
                </span>
              </div>

              {/* DIAGNOSIS */}

              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7D8C72]">
                  Diagnosis
                </p>

                <div className="rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] px-4 py-3.5">
                  <p className="text-sm leading-6 text-[#374338]">
                    {selectedPlan.diagnosis ||
                      "No diagnosis provided."}
                  </p>
                </div>
              </div>

              {/* PLANNED THERAPIES */}

              <div>
                <div className="mb-3 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#A46A4C]">
                      Treatment Schedule
                    </p>

                    <h3 className="mt-0.5 text-base font-semibold text-[#1F3D2E]">
                      Planned Therapies
                    </h3>
                  </div>

                  <p className="rounded-full border border-[#E7E1D5] bg-[#FAF8F2] px-3 py-1 text-xs font-medium text-[#6F7568]">
                    {selectedPlan.therapies?.length ?? 0}{" "}
                    {selectedPlan.therapies?.length === 1
                      ? "therapy"
                      : "therapies"}
                  </p>
                </div>

                {selectedPlan.therapies?.length ? (
                  <div className="space-y-2.5">
                    {[...selectedPlan.therapies]
                      .sort(
                        (a, b) =>
                          a.day - b.day ||
                          a.sequenceOrder -
                            b.sequenceOrder
                      )
                      .map((therapy, index) => (
                        <div
                          key={`${therapy.therapyId}-${therapy.day}-${index}`}
                          className="rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] px-4 py-3.5 transition hover:border-[#C8DCCB] hover:bg-[#FAF8F2]"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4E2D6] bg-[#EAF0E3] text-xs font-bold text-[#1F3D2E]">
                                D{therapy.day}
                              </div>

                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-[#1F3D2E]">
                                  {therapy.therapyName}
                                </p>

                                <p className="mt-0.5 truncate text-xs text-[#8A948C]">
                                  Therapy ID:{" "}
                                  {therapy.therapyId}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap shrink-0 items-center gap-2 text-[11px] font-medium text-[#6F7568] sm:pl-4">
                              <span className="rounded-lg border border-[#E7E1D5] bg-white px-2.5 py-1 text-[#1F3D2E]">
                                Day {therapy.day}
                              </span>

                              <span className="rounded-lg border border-[#E7E1D5] bg-white px-2.5 py-1">
                                {therapy.durationMinutes}{" "}
                                min
                              </span>

                              <span className="rounded-lg border border-[#EEDCCB] bg-[#FBF1E8] px-2.5 py-1 text-[#A46A4C]">
                                #{therapy.sequenceOrder}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-[#DCD7C9] bg-[#FCFBF8] p-6 text-center text-sm text-[#6F7568]">
                    No therapies added to this plan.
                  </div>
                )}
              </div>
            </div>

            {/* MODAL FOOTER */}

            <div className="flex shrink-0 items-center justify-end border-t border-[#E7E1D5] bg-[#F8F6F0] px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="rounded-xl border border-[#DCD7C9] bg-white px-4 py-2 text-xs font-semibold text-[#1F3D2E] transition hover:bg-[#F2EFE8] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminTherapyPlansPage;