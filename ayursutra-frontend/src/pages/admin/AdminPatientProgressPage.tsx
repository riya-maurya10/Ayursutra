import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  X,
  ChevronRight,
  UserRound,
  Stethoscope,
  CalendarDays,
  CircleCheck,
  FileText,
} from "lucide-react";

import apiClient from "../../services/api/client";
import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";

/* =========================================================
   TYPES
========================================================= */

interface PatientProgress {
  id: string;
  patientId: string;
  therapyPlanId: string;
  assessmentDate: string;
  dayNumber: number;
  symptoms?: string;
  observations?: string;
  improvementPercentage?: number;
  therapyResponse?: string;
  practitionerNotes?: string;
  nextRecommendation?: string;
}

interface TherapyPlan {
  id: string;
  patientId: string;
  doctorId: string;
  planName: string;
  diagnosis?: string;
  startDate?: string;
  endDate?: string;
  status: string;
}

interface TherapySession {
  id: string;
  therapyPlanId: string;
  patientId: string;
  therapistId?: string;
  therapyId?: string;
  roomId?: string;
  therapyName?: string;
  dayNumber?: number;
  sequenceOrder?: number;
  sessionDate?: string;
  startTime?: string;
  endTime?: string;
  plannedDurationMinutes?: number;
  actualDurationMinutes?: number;
  status: string;
  notes?: string;
}

interface Patient {
  id: string;
  fullName?: string;
  name?: string;
}

interface Doctor {
  id: string;
  fullName?: string;
  name?: string;
}

interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data: T;
}

interface ProgressCardData {
  plan: TherapyPlan;
  patient: Patient | undefined;
  doctor: Doctor | undefined;
  sessions: TherapySession[];
  assessments: PatientProgress[];
  completedSessions: number;
  totalSessions: number;
  progressPercentage: number;
  latestAssessment?: PatientProgress;
}

/* =========================================================
   HELPERS
========================================================= */

const getPatientName = (patient?: Patient) => {
  if (!patient) return "Unknown Patient";
  return patient.fullName || patient.name || "Unknown Patient";
};

const getDoctorName = (doctor?: Doctor) => {
  if (!doctor) return "Not assigned";
  return doctor.fullName || doctor.name || "Not assigned";
};

const formatDate = (date?: string) => {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatusLabel = (status?: string) => {
  if (!status) return "Unknown";

  return status
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getStatusStyles = (status?: string) => {
  const normalized = status?.toUpperCase();

  switch (normalized) {
    case "COMPLETED":
      return {
        container:
          "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]",
        dot: "bg-[#34765E]",
      };

    case "ACTIVE":
      return {
        container:
          "border-[#C8DCCB] bg-[#EAF0E3] text-[#1F3D2E]",
        dot: "bg-[#1F3D2E]",
      };

    case "IN_PROGRESS":
      return {
        container:
          "border-[#D5E1F0] bg-[#EEF3FA] text-[#365F91]",
        dot: "bg-[#365F91]",
      };

    case "PLANNED":
      return {
        container:
          "border-[#E9DCC8] bg-[#F5EFE5] text-[#936B43]",
        dot: "bg-[#936B43]",
      };

    case "SKIPPED":
      return {
        container:
          "border-[#E5C896] bg-[#FDF6E9] text-[#A66B43]",
        dot: "bg-[#A66B43]",
      };

    case "CANCELLED":
      return {
        container:
          "border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145]",
        dot: "bg-[#9A5145]",
      };

    default:
      return {
        container:
          "border-[#D4E2D6] bg-[#EAF0E3] text-[#4C5C4E]",
        dot: "bg-[#6B8771]",
      };
  }
};

/* =========================================================
   STATUS BADGE
========================================================= */

const StatusBadge = ({ status }: { status?: string }) => {
  const styles = getStatusStyles(status);

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${styles.container}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
      {getStatusLabel(status)}
    </span>
  );
};

/* =========================================================
   MAIN COMPONENT
========================================================= */

const AdminPatientProgressPage: React.FC = () => {
  const [progressRecords, setProgressRecords] = useState<
    PatientProgress[]
  >([]);

  const [therapyPlans, setTherapyPlans] = useState<TherapyPlan[]>([]);
  const [therapySessions, setTherapySessions] = useState<
    TherapySession[]
  >([]);

  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [planFilter, setPlanFilter] = useState("ALL");

  const [selectedProgress, setSelectedProgress] =
    useState<ProgressCardData | null>(null);

  /* =========================================================
     FETCH DATA
  ========================================================= */

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        const [
          progressResponse,
          plansResponse,
          sessionsResponse,
          patientsResponse,
          doctorsResponse,
        ] = await Promise.all([
          apiClient.get<ApiResponse<PatientProgress[]>>(
            "/patient-progress"
          ),
          apiClient.get<ApiResponse<TherapyPlan[]>>(
            "/therapy-plans"
          ),
          apiClient.get<ApiResponse<TherapySession[]>>(
            "/therapy-sessions"
          ),
          apiClient.get<ApiResponse<Patient[]>>("/patients"),
          apiClient.get<ApiResponse<Doctor[]>>("/doctors"),
        ]);

        setProgressRecords(progressResponse.data?.data || []);
        setTherapyPlans(plansResponse.data?.data || []);
        setTherapySessions(sessionsResponse.data?.data || []);
        setPatients(patientsResponse.data?.data || []);
        setDoctors(doctorsResponse.data?.data || []);
      } catch (error) {
        console.error(
          "Failed to fetch patient progress data:",
          error
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  /* =========================================================
     BUILD PROGRESS DATA
  ========================================================= */

  const progressCards = useMemo<ProgressCardData[]>(() => {
    return therapyPlans.map((plan) => {
      const patient = patients.find(
        (item) => item.id === plan.patientId
      );

      const doctor = doctors.find(
        (item) => item.id === plan.doctorId
      );

      const sessions = therapySessions.filter(
        (session) => session.therapyPlanId === plan.id
      );

      const assessments = progressRecords
        .filter(
          (progress) => progress.therapyPlanId === plan.id
        )
        .sort(
          (a, b) =>
            new Date(b.assessmentDate).getTime() -
            new Date(a.assessmentDate).getTime()
        );

      const completedSessions = sessions.filter(
        (session) =>
          session.status?.toUpperCase() === "COMPLETED"
      ).length;

      const totalSessions = sessions.length;

      const progressPercentage =
        totalSessions > 0
          ? Math.round(
              (completedSessions / totalSessions) * 100
            )
          : 0;

      return {
        plan,
        patient,
        doctor,
        sessions,
        assessments,
        completedSessions,
        totalSessions,
        progressPercentage,
        latestAssessment: assessments[0],
      };
    });
  }, [
    therapyPlans,
    therapySessions,
    patients,
    doctors,
    progressRecords,
  ]);

  /* =========================================================
     FILTERS
  ========================================================= */

  const filteredProgressCards = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return progressCards.filter((item) => {
      const patientName = getPatientName(item.patient).toLowerCase();
      const doctorName = getDoctorName(item.doctor).toLowerCase();
      const planName =
        item.plan.planName?.toLowerCase() || "";
      const diagnosis =
        item.plan.diagnosis?.toLowerCase() || "";

      const matchesSearch =
        !search ||
        patientName.includes(search) ||
        doctorName.includes(search) ||
        planName.includes(search) ||
        diagnosis.includes(search);

      const matchesStatus =
        statusFilter === "ALL" ||
        item.plan.status?.toUpperCase() === statusFilter;

      const matchesPlan =
        planFilter === "ALL" ||
        item.plan.id === planFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPlan
      );
    });
  }, [
    progressCards,
    searchTerm,
    statusFilter,
    planFilter,
  ]);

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

        <main className="flex-1 p-5 md:p-8">
          {/* =================================================
              PAGE HEADER
          ================================================= */}

          <div className="mb-8">
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
              Clinical Monitoring
            </p>

            <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
              Patient Progress
            </h1>

            <p className="mt-2 max-w-2xl text-sm font-normal leading-relaxed text-[#6B7468]">
              Monitor treatment progress and review clinical
              assessments across active therapy plans.
            </p>
          </div>

          {/* =================================================
              FILTER BAR
          ================================================= */}

          <div className="mb-7 rounded-2xl border border-[#E7E1D5] bg-[#FAF8F2] p-4 shadow-xs">
            <div className="flex flex-col gap-3 lg:flex-row">
              {/* Search */}

              <div className="relative flex-1">
                <Search
                  size={18}
                  className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#6B8771]"
                />

                <input
                  type="text"
                  value={searchTerm}
                  onChange={(event) =>
                    setSearchTerm(event.target.value)
                  }
                  placeholder="Search patient, doctor, therapy plan or diagnosis..."
                  className="h-12 w-full rounded-xl border border-[#D4E2D6] bg-[#F7FAF4] pl-11 pr-4 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8A948C] hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                />
              </div>

              {/* Status */}

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
                className="h-12 rounded-xl border border-[#D4E2D6] bg-[#F7FAF4] px-4 text-sm font-medium text-[#1F3D2E] outline-none transition hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25 cursor-pointer lg:w-44"
              >
                <option value="ALL">All Statuses</option>
                <option value="PLANNED">Planned</option>
                <option value="IN_PROGRESS">
                  In Progress
                </option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              {/* Therapy Plan */}

              <select
                value={planFilter}
                onChange={(event) =>
                  setPlanFilter(event.target.value)
                }
                className="h-12 rounded-xl border border-[#D4E2D6] bg-[#F7FAF4] px-4 text-sm font-medium text-[#1F3D2E] outline-none transition hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25 cursor-pointer lg:w-64"
              >
                <option value="ALL">All Therapy Plans</option>

                {therapyPlans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.planName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* =================================================
              LOADING
          ================================================= */}

          {loading ? (
            <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] px-6 py-16 text-center shadow-xs">
              <div className="mb-3.5 h-9 w-9 animate-spin rounded-full border-2 border-[#1F3D2E] border-t-transparent" />

              <p className="text-sm font-medium text-[#1F3D2E]">
                Loading patient progress...
              </p>

              <p className="mt-1 text-xs text-[#6B7468]">
                Retrieving therapy plans, completed sessions, and clinical assessments.
              </p>
            </div>
          ) : filteredProgressCards.length === 0 ? (
            /* =================================================
               EMPTY STATE
            ================================================= */

            <div className="rounded-3xl border border-dashed border-[#C8DCCB] bg-[#FCFBF8] px-6 py-20 text-center shadow-xs">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3]">
                <UserRound
                  size={24}
                  className="text-[#1F3D2E]"
                />
              </div>

              <h3 className="mt-5 font-serif text-2xl font-semibold text-[#1F3D2E]">
                No patient progress found
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#6B7468]">
                Try changing your search or filter criteria
                to find a therapy plan.
              </p>
            </div>
          ) : (
            /* =================================================
               PROGRESS CARDS
            ================================================= */

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              {filteredProgressCards.map((item) => (
                <div
                  key={item.plan.id}
                  className="overflow-hidden rounded-2xl border border-[#E2E5DC] bg-[#FCFBF8] shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#C8DCCB] hover:shadow-md"
                >
                  {/* Card Header */}

                  <div className="flex items-start justify-between gap-4 border-b border-[#E7E1D5] bg-[#F3F6EE]/85 px-6 py-5">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#C8DCCB] bg-[#EAF0E3] shadow-2xs">
                        <UserRound
                          size={20}
                          className="text-[#1F3D2E]"
                        />
                      </div>

                      <div className="min-w-0">
                        <h2 className="truncate text-[17px] font-semibold tracking-tight text-[#1F3D2E]">
                          {getPatientName(item.patient)}
                        </h2>

                        <p className="mt-0.5 truncate text-sm font-medium text-[#6B8771]">
                          {item.plan.planName}
                        </p>
                      </div>
                    </div>

                    <StatusBadge status={item.plan.status} />
                  </div>

                  {/* Card Content */}

                  <div className="px-6 py-5">
                    {/* Progress Metric */}

                    <div className="rounded-xl border border-[#D4E2D6]/80 bg-[#EAF0E3]/45 px-4 py-3.5">
                      <div className="flex items-end justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#6B8771]">
                            Treatment Progress
                          </p>

                          <p className="mt-1 text-sm font-medium text-[#1F3D2E]">
                            {item.completedSessions} /{" "}
                            {item.totalSessions} sessions
                            completed
                          </p>
                        </div>

                        <span className="font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                          {item.progressPercentage}%
                        </span>
                      </div>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#DCE4D5]">
                        <div
                          className="h-full rounded-full bg-[#1F3D2E] transition-all duration-300"
                          style={{
                            width: `${item.progressPercentage}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Details */}

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-xl border border-[#D5E1F0] bg-[#EEF3FA]/80 px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Stethoscope
                            size={14}
                            className="text-[#365F91]"
                          />

                          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#365F91]">
                            Doctor
                          </span>
                        </div>

                        <p className="mt-2 truncate text-sm font-semibold text-[#1F3D2E]">
                          {getDoctorName(item.doctor)}
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#E9DCC8] bg-[#F5EFE5]/85 px-4 py-3">
                        <div className="flex items-center gap-2">
                          <CalendarDays
                            size={14}
                            className="text-[#936B43]"
                          />

                          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#936B43]">
                            Started
                          </span>
                        </div>

                        <p className="mt-2 text-sm font-semibold text-[#1F3D2E]">
                          {formatDate(item.plan.startDate)}
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#DED6ED] bg-[#F0EDF7]/80 px-4 py-3">
                        <div className="flex items-center gap-2">
                          <CircleCheck
                            size={14}
                            className="text-[#76649A]"
                          />

                          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#76649A]">
                            Last Assessment
                          </span>
                        </div>

                        <p className="mt-2 text-sm font-semibold text-[#1F3D2E]">
                          {item.latestAssessment
                            ? formatDate(
                                item.latestAssessment
                                  .assessmentDate
                              )
                            : "—"}
                        </p>
                      </div>
                    </div>

                    {/* View Progress */}

                    <button
                      onClick={() =>
                        setSelectedProgress(item)
                      }
                      className="group mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#C8DCCB] bg-[#EAF0E3]/80 text-sm font-semibold text-[#1F3D2E] transition duration-150 hover:border-[#1F3D2E] hover:bg-[#1F3D2E] hover:text-white cursor-pointer"
                    >
                      View Progress
                      <ChevronRight
                        size={17}
                        className="transition-transform duration-150 group-hover:translate-x-0.5"
                      />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* =====================================================
          PROGRESS MODAL
      ===================================================== */}

      {selectedProgress && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F3D2E]/45 px-4 py-6 backdrop-blur-xs"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedProgress(null);
            }
          }}
        >
          <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#E7E1D5] bg-[#F8F6F0] shadow-2xl">
            {/* =================================================
                MODAL HEADER
            ================================================= */}

            <div className="flex shrink-0 items-start justify-between border-b border-[#E7E1D5] bg-[#F3EFE5] px-7 py-6">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
                  Patient Progress
                </p>

                <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] md:text-3xl">
                  {getPatientName(
                    selectedProgress.patient
                  )}
                </h2>

                <p className="mt-1 text-sm text-[#6B7468]">
                  {selectedProgress.plan.planName}
                </p>
              </div>

              <button
                onClick={() => setSelectedProgress(null)}
                className="ml-4 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4E2D6] bg-white text-[#6B7468] transition hover:bg-[#EAF0E3] hover:text-[#1F3D2E] cursor-pointer"
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            {/* =================================================
                MODAL BODY
            ================================================= */}

            <div className="overflow-y-auto px-7 py-7">
              {/* Summary */}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {/* Doctor */}

                <div className="rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA] p-5 shadow-2xs">
                  <div className="mb-3 flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DCE8F5]">
                      <Stethoscope
                        size={17}
                        className="text-[#365F91]"
                      />
                    </div>

                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#365F91]">
                      Doctor
                    </span>
                  </div>

                  <p className="text-[15px] font-semibold text-[#1F3D2E]">
                    {getDoctorName(
                      selectedProgress.doctor
                    )}
                  </p>
                </div>

                {/* Treatment Period */}

                <div className="rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-5 shadow-2xs">
                  <div className="mb-3 flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDE1CF]">
                      <CalendarDays
                        size={17}
                        className="text-[#936B43]"
                      />
                    </div>

                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#936B43]">
                      Treatment Period
                    </span>
                  </div>

                  <p className="text-[15px] font-semibold text-[#1F3D2E]">
                    {formatDate(
                      selectedProgress.plan.startDate
                    )}{" "}
                    —{" "}
                    {formatDate(
                      selectedProgress.plan.endDate
                    )}
                  </p>
                </div>

                {/* Sessions */}

                <div className="rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-5 shadow-2xs">
                  <div className="mb-3 flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DCECE3]">
                      <CircleCheck
                        size={17}
                        className="text-[#34765E]"
                      />
                    </div>

                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#34765E]">
                      Sessions
                    </span>
                  </div>

                  <p className="text-[15px] font-semibold text-[#1F3D2E]">
                    {selectedProgress.completedSessions} /{" "}
                    {selectedProgress.totalSessions}{" "}
                    completed
                  </p>
                </div>
              </div>

              {/* =================================================
                  TREATMENT PROGRESS
              ================================================= */}

              <div className="mt-6 rounded-2xl border border-[#C8DCCB] bg-[#EAF0E3]/65 p-6 shadow-2xs">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6B8771]">
                      Treatment Progress
                    </p>

                    <p className="mt-1.5 text-sm font-medium text-[#1F3D2E]">
                      {
                        selectedProgress.completedSessions
                      }{" "}
                      of {selectedProgress.totalSessions}{" "}
                      therapy sessions completed
                    </p>
                  </div>

                  <p className="font-serif text-4xl font-semibold text-[#1F3D2E] tabular-nums">
                    {selectedProgress.progressPercentage}%
                  </p>
                </div>

                {/* Segmented progress */}

                {selectedProgress.totalSessions > 0 && (
                  <div className="mt-5 flex gap-1.5">
                    {Array.from({
                      length: selectedProgress.totalSessions,
                    }).map((_, index) => (
                      <div
                        key={index}
                        className={`h-2 flex-1 rounded-full transition-colors ${
                          index <
                          selectedProgress.completedSessions
                            ? "bg-[#1F3D2E]"
                            : "bg-[#D5DFCD]"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* =================================================
                  SESSION TIMELINE
              ================================================= */}

              <div className="mt-8">
                <div className="mb-4">
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#A46A4C]">
                    Treatment History
                  </p>

                  <h3 className="mt-1 font-serif text-2xl font-semibold text-[#1F3D2E]">
                    Session Timeline
                  </h3>
                </div>

                {selectedProgress.sessions.length ===
                0 ? (
                  <div className="rounded-2xl border border-dashed border-[#C8DCCB] bg-[#FCFBF8] px-6 py-10 text-center">
                    <p className="text-sm text-[#6B7468]">
                      No therapy sessions have been
                      scheduled for this plan yet.
                    </p>
                  </div>
                ) : (
                  <div className="relative space-y-3 before:absolute before:bottom-6 before:left-5 before:top-6 before:w-px before:bg-[#C8DCCB]">
                    {[...selectedProgress.sessions]
                      .sort(
                        (a, b) =>
                          (a.dayNumber || 0) -
                          (b.dayNumber || 0) ||
                          (a.sequenceOrder || 0) -
                            (b.sequenceOrder || 0)
                      )
                      .map((session, index) => (
                        <div
                          key={session.id}
                          className="relative flex items-center gap-4 rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] px-5 py-4 transition hover:border-[#C8DCCB] hover:bg-white"
                        >
                          <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C8DCCB] bg-[#EAF0E3] text-sm font-semibold text-[#1F3D2E] ring-4 ring-[#F8F6F0]">
                            {index + 1}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-[#1F3D2E]">
                              Session {index + 1}
                            </p>

                            <p className="mt-1 text-sm text-[#6B7468]">
                              {formatDate(
                                session.sessionDate
                              )}

                              {session.therapyName
                                ? ` · ${session.therapyName}`
                                : ""}
                            </p>
                          </div>

                          <StatusBadge
                            status={session.status}
                          />
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* =================================================
                  CLINICAL ASSESSMENTS
              ================================================= */}

              <div className="mt-8">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#A46A4C]">
                      Clinical Monitoring
                    </p>

                    <h3 className="mt-1 font-serif text-2xl font-semibold text-[#1F3D2E]">
                      Clinical Assessments
                    </h3>
                  </div>

                  <span className="rounded-full border border-[#D4E2D6] bg-[#EAF0E3] px-3 py-1 text-xs font-semibold text-[#1F3D2E]">
                    {selectedProgress.assessments.length}{" "}
                    {selectedProgress.assessments.length ===
                    1
                      ? "assessment"
                      : "assessments"}
                  </span>
                </div>

                {selectedProgress.assessments.length ===
                0 ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-[#C8DCCB] bg-[#FCFBF8] px-6 py-12 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3]">
                      <FileText
                        size={21}
                        className="text-[#1F3D2E]"
                      />
                    </div>

                    <p className="mt-4 font-semibold text-[#1F3D2E]">
                      No clinical assessments yet
                    </p>

                    <p className="mt-1 text-sm text-[#6B7468]">
                      Clinical observations will appear
                      here as the patient progresses.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    {selectedProgress.assessments.map(
                      (assessment) => (
                        <div
                          key={assessment.id}
                          className="rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] p-5 shadow-2xs"
                        >
                          <div className="flex items-start justify-between gap-4 border-b border-[#EFEBE0] pb-3.5">
                            <div>
                              <p className="text-sm font-semibold text-[#1F3D2E]">
                                Day {assessment.dayNumber}
                              </p>

                              <p className="mt-0.5 text-xs text-[#6B8771]">
                                {formatDate(
                                  assessment.assessmentDate
                                )}
                              </p>
                            </div>

                            {assessment.improvementPercentage !==
                              undefined &&
                              assessment.improvementPercentage !==
                                null && (
                                <div className="rounded-full border border-[#CFE4D9] bg-[#EAF3EF] px-3 py-1 text-xs font-semibold text-[#34765E]">
                                  {
                                    assessment.improvementPercentage
                                  }
                                  % improvement
                                </div>
                              )}
                          </div>

                          <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
                            {assessment.symptoms && (
                              <div className="rounded-xl border border-[#E9DCC8]/80 bg-[#F5EFE5]/60 p-3.5">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#936B43]">
                                  Symptoms
                                </p>

                                <p className="mt-1.5 text-sm leading-6 text-[#1F3D2E]">
                                  {assessment.symptoms}
                                </p>
                              </div>
                            )}

                            {assessment.observations && (
                              <div className="rounded-xl border border-[#D5E1F0]/80 bg-[#EEF3FA]/60 p-3.5">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#365F91]">
                                  Observations
                                </p>

                                <p className="mt-1.5 text-sm leading-6 text-[#1F3D2E]">
                                  {assessment.observations}
                                </p>
                              </div>
                            )}

                            {assessment.therapyResponse && (
                              <div className="rounded-xl border border-[#CFE4D9]/80 bg-[#EAF3EF]/60 p-3.5">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#34765E]">
                                  Therapy Response
                                </p>

                                <p className="mt-1.5 text-sm leading-6 text-[#1F3D2E]">
                                  {
                                    assessment.therapyResponse
                                  }
                                </p>
                              </div>
                            )}

                            {assessment.practitionerNotes && (
                              <div className="rounded-xl border border-[#E7E1D5] bg-white p-3.5">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B8771]">
                                  Practitioner Notes
                                </p>

                                <p className="mt-1.5 text-sm leading-6 text-[#1F3D2E]">
                                  {
                                    assessment.practitionerNotes
                                  }
                                </p>
                              </div>
                            )}

                            {assessment.nextRecommendation && (
                              <div className="rounded-xl border border-[#DED6ED]/90 bg-[#F0EDF7]/65 p-3.5 md:col-span-2">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#76649A]">
                                  Next Recommendation
                                </p>

                                <p className="mt-1.5 text-sm leading-6 text-[#1F3D2E]">
                                  {
                                    assessment.nextRecommendation
                                  }
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>

              {/* Bottom spacing */}

              <div className="h-3" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPatientProgressPage;