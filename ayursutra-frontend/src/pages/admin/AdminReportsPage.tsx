import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Filter,
  HeartPulse,
  Loader2,
  Stethoscope,
  TrendingUp,
  Users,
} from "lucide-react";

import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import apiClient from "../../services/api/client";

interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data: T;
}

interface Patient {
  id: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  name?: string;
  status?: string;
}

interface Doctor {
  id: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  name?: string;
}

interface Therapist {
  id: string;
  firstName?: string;
  lastName?: string;
  fullName?: string;
  name?: string;
}

interface Therapy {
  id: string;
  name?: string;
  therapyName?: string;
  status?: string;
}

interface TherapyPlan {
  id: string;
  patientId?: string;
  doctorId?: string;
  therapyId?: string;
  therapyName?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
}

interface TherapySession {
  id: string;
  patientId?: string;
  therapistId?: string;
  therapyId?: string;
  therapyPlanId?: string;
  therapyName?: string;
  sessionDate?: string;
  status?: string;
}

interface PatientProgress {
  id: string;
  patientId?: string;
  therapyPlanId?: string;
  assessmentDate?: string;
  improvementPercentage?: number;
}

type DateFilter =
  | "TODAY"
  | "THIS_WEEK"
  | "THIS_MONTH"
  | "LAST_3_MONTHS"
  | "ALL";

const getArray = <T,>(response: ApiResponse<T[]> | T[] | undefined): T[] => {
  if (!response) return [];

  if (Array.isArray(response)) {
    return response;
  }

  return Array.isArray(response.data) ? response.data : [];
};

const getPersonName = (
  person?: Patient | Doctor | Therapist | null,
): string => {
  if (!person) return "Unknown";

  if (person.fullName?.trim()) return person.fullName;
  if (person.name?.trim()) return person.name;

  const fullName = `${person.firstName ?? ""} ${person.lastName ?? ""}`.trim();

  return fullName || "Unknown";
};

const normalizeStatus = (status?: string) =>
  (status ?? "").trim().toUpperCase().replace(/[\s-]+/g, "_");

const isSameDay = (date: Date, target: Date) =>
  date.getFullYear() === target.getFullYear() &&
  date.getMonth() === target.getMonth() &&
  date.getDate() === target.getDate();

const isWithinSelectedRange = (
  dateString: string | undefined,
  filter: DateFilter,
) => {
  if (filter === "ALL") return true;
  if (!dateString) return false;

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return false;

  const now = new Date();

  if (filter === "TODAY") {
    return isSameDay(date, now);
  }

  if (filter === "THIS_WEEK") {
    const currentDay = now.getDay();
    const diffToMonday = currentDay === 0 ? 6 : currentDay - 1;

    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(now.getDate() - diffToMonday);

    const end = new Date(start);
    end.setDate(start.getDate() + 7);

    return date >= start && date < end;
  }

  if (filter === "THIS_MONTH") {
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth()
    );
  }

  if (filter === "LAST_3_MONTHS") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setMonth(start.getMonth() - 2);
    start.setDate(1);

    return date >= start && date <= now;
  }

  return true;
};

const getStatusClasses = (status?: string) => {
  const normalized = normalizeStatus(status);

  if (normalized === "COMPLETED") {
    return "border border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]";
  }

  if (normalized === "IN_PROGRESS") {
    return "border border-[#D5E1F0] bg-[#EEF3FA] text-[#365F91]";
  }

  if (
    normalized === "CANCELLED" ||
    normalized === "CANCELED" ||
    normalized === "NO_SHOW"
  ) {
    return "border border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145]";
  }

  return "border border-[#E9DCC8] bg-[#F5EFE5] text-[#936B43]";
};

export default function AdminReportsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [therapies, setTherapies] = useState<Therapy[]>([]);
  const [therapyPlans, setTherapyPlans] = useState<TherapyPlan[]>([]);
  const [therapySessions, setTherapySessions] = useState<TherapySession[]>([]);
  const [patientProgress, setPatientProgress] = useState<PatientProgress[]>(
    [],
  );

  const [dateFilter, setDateFilter] = useState<DateFilter>("THIS_MONTH");
  const [therapyFilter, setTherapyFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchReportsData = async () => {
      try {
        setLoading(true);
        setError("");

        const [
          patientsRes,
          doctorsRes,
          therapistsRes,
          therapiesRes,
          plansRes,
          sessionsRes,
          progressRes,
        ] = await Promise.all([
          apiClient.get<ApiResponse<Patient[]> | Patient[]>("/patients"),
          apiClient.get<ApiResponse<Doctor[]> | Doctor[]>("/doctors"),
          apiClient.get<ApiResponse<Therapist[]> | Therapist[]>("/therapists"),
          apiClient.get<ApiResponse<Therapy[]> | Therapy[]>("/therapies"),
          apiClient.get<ApiResponse<TherapyPlan[]> | TherapyPlan[]>(
            "/therapy-plans",
          ),
          apiClient.get<ApiResponse<TherapySession[]> | TherapySession[]>(
            "/therapy-sessions",
          ),
          apiClient.get<ApiResponse<PatientProgress[]> | PatientProgress[]>(
            "/patient-progress",
          ),
        ]);

        setPatients(getArray(patientsRes.data));
        setDoctors(getArray(doctorsRes.data));
        setTherapists(getArray(therapistsRes.data));
        setTherapies(getArray(therapiesRes.data));
        setTherapyPlans(getArray(plansRes.data));
        setTherapySessions(getArray(sessionsRes.data));
        setPatientProgress(getArray(progressRes.data));
      } catch (err) {
        console.error("Failed to load reports:", err);
        setError("Unable to load report data. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchReportsData();
  }, []);

  const selectedSessions = useMemo(() => {
    return therapySessions.filter((session) => {
      const dateMatches = isWithinSelectedRange(
        session.sessionDate,
        dateFilter,
      );

      const therapyMatches =
        therapyFilter === "ALL" ||
        session.therapyId === therapyFilter ||
        session.therapyName === therapyFilter;

      return dateMatches && therapyMatches;
    });
  }, [therapySessions, dateFilter, therapyFilter]);

  const selectedPlans = useMemo(() => {
    return therapyPlans.filter((plan) => {
      const dateMatches = isWithinSelectedRange(
        plan.startDate,
        dateFilter,
      );

      const therapyMatches =
        therapyFilter === "ALL" ||
        plan.therapyId === therapyFilter ||
        plan.therapyName === therapyFilter;

      return dateMatches && therapyMatches;
    });
  }, [therapyPlans, dateFilter, therapyFilter]);

  const completedSessions = useMemo(
    () =>
      selectedSessions.filter(
        (session) => normalizeStatus(session.status) === "COMPLETED",
      ),
    [selectedSessions],
  );

  const cancelledSessions = useMemo(
    () =>
      selectedSessions.filter((session) =>
        ["CANCELLED", "CANCELED"].includes(
          normalizeStatus(session.status),
        ),
      ),
    [selectedSessions],
  );

  const noShowSessions = useMemo(
    () =>
      selectedSessions.filter(
        (session) => normalizeStatus(session.status) === "NO_SHOW",
      ),
    [selectedSessions],
  );

  const activePlans = useMemo(
    () =>
      selectedPlans.filter((plan) =>
        ["PLANNED", "IN_PROGRESS"].includes(normalizeStatus(plan.status)),
      ),
    [selectedPlans],
  );

  const completedPlans = useMemo(
    () =>
      selectedPlans.filter(
        (plan) => normalizeStatus(plan.status) === "COMPLETED",
      ),
    [selectedPlans],
  );

  const selectedPatientIds = useMemo(() => {
    const ids = new Set<string>();

    selectedSessions.forEach((session) => {
      if (session.patientId) ids.add(session.patientId);
    });

    selectedPlans.forEach((plan) => {
      if (plan.patientId) ids.add(plan.patientId);
    });

    return ids;
  }, [selectedSessions, selectedPlans]);

  const clinicPatients = useMemo(() => {
    if (dateFilter === "ALL" && therapyFilter === "ALL") {
      return patients.length;
    }

    return selectedPatientIds.size;
  }, [patients.length, dateFilter, therapyFilter, selectedPatientIds]);

  const averageImprovement = useMemo(() => {
    const relevantAssessments = patientProgress.filter((progress) => {
      const dateMatches = isWithinSelectedRange(
        progress.assessmentDate,
        dateFilter,
      );

      if (!dateMatches) return false;

      if (therapyFilter === "ALL") return true;

      const relatedPlan = therapyPlans.find(
        (plan) => plan.id === progress.therapyPlanId,
      );

      return (
        relatedPlan?.therapyId === therapyFilter ||
        relatedPlan?.therapyName === therapyFilter
      );
    });

    const values = relevantAssessments
      .map((item) => item.improvementPercentage)
      .filter(
        (value): value is number =>
          typeof value === "number" && value >= 0,
      );

    if (!values.length) return 0;

    return Math.round(
      values.reduce((sum, value) => sum + value, 0) / values.length,
    );
  }, [patientProgress, therapyPlans, dateFilter, therapyFilter]);

  const therapyPerformance = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        sessions: number;
        completed: number;
      }
    >();

    selectedSessions.forEach((session) => {
      const key =
        session.therapyId ||
        session.therapyName ||
        "unknown";

      const name =
        session.therapyName ||
        therapies.find((therapy) => therapy.id === session.therapyId)
          ?.name ||
        therapies.find((therapy) => therapy.id === session.therapyId)
          ?.therapyName ||
        "Unknown Therapy";

      if (!map.has(key)) {
        map.set(key, {
          id: key,
          name,
          sessions: 0,
          completed: 0,
        });
      }

      const item = map.get(key)!;

      item.sessions += 1;

      if (normalizeStatus(session.status) === "COMPLETED") {
        item.completed += 1;
      }
    });

    return Array.from(map.values())
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 6);
  }, [selectedSessions, therapies]);

  const therapistPerformance = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        sessions: number;
        completed: number;
      }
    >();

    selectedSessions.forEach((session) => {
      const id = session.therapistId || "unknown";

      const therapist = therapists.find(
        (item) => item.id === session.therapistId,
      );

      if (!map.has(id)) {
        map.set(id, {
          id,
          name: getPersonName(therapist),
          sessions: 0,
          completed: 0,
        });
      }

      const item = map.get(id)!;

      item.sessions += 1;

      if (normalizeStatus(session.status) === "COMPLETED") {
        item.completed += 1;
      }
    });

    return Array.from(map.values())
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 6);
  }, [selectedSessions, therapists]);

  const doctorPerformance = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        plans: number;
        completed: number;
      }
    >();

    selectedPlans.forEach((plan) => {
      const id = plan.doctorId || "unknown";

      const doctor = doctors.find(
        (item) => item.id === plan.doctorId,
      );

      if (!map.has(id)) {
        map.set(id, {
          id,
          name: getPersonName(doctor),
          plans: 0,
          completed: 0,
        });
      }

      const item = map.get(id)!;

      item.plans += 1;

      if (normalizeStatus(plan.status) === "COMPLETED") {
        item.completed += 1;
      }
    });

    return Array.from(map.values())
      .sort((a, b) => b.plans - a.plans)
      .slice(0, 6);
  }, [selectedPlans, doctors]);

  const completionRate = selectedSessions.length
    ? Math.round(
        (completedSessions.length / selectedSessions.length) * 100,
      )
    : 0;

  const filterLabel = {
    TODAY: "Today",
    THIS_WEEK: "This Week",
    THIS_MONTH: "This Month",
    LAST_3_MONTHS: "Last 3 Months",
    ALL: "All Time",
  }[dateFilter];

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
          <div className="mx-auto max-w-[1500px]">
            {/* Header */}
            <div className="mb-7 flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
                  Clinic Analytics
                </p>

                <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
                  Reports
                </h1>

                <p className="mt-2 text-sm font-normal leading-relaxed text-[#6B7468]">
                  Clinic performance and treatment insights
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative">
                  <CalendarDays
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B8771]"
                  />

                  <select
                    value={dateFilter}
                    onChange={(e) =>
                      setDateFilter(e.target.value as DateFilter)
                    }
                    className="h-11 min-w-[165px] appearance-none rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] pl-10 pr-9 text-sm font-medium text-[#1F3D2E] shadow-2xs outline-none transition hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25 cursor-pointer"
                  >
                    <option value="TODAY">Today</option>
                    <option value="THIS_WEEK">This Week</option>
                    <option value="THIS_MONTH">This Month</option>
                    <option value="LAST_3_MONTHS">
                      Last 3 Months
                    </option>
                    <option value="ALL">All Time</option>
                  </select>
                </div>

                <div className="relative">
                  <Filter
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B8771]"
                  />

                  <select
                    value={therapyFilter}
                    onChange={(e) => setTherapyFilter(e.target.value)}
                    className="h-11 min-w-[190px] appearance-none rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] pl-10 pr-9 text-sm font-medium text-[#1F3D2E] shadow-2xs outline-none transition hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25 cursor-pointer"
                  >
                    <option value="ALL">All Therapies</option>

                    {therapies.map((therapy) => (
                      <option key={therapy.id} value={therapy.id}>
                        {therapy.name ||
                          therapy.therapyName ||
                          "Unnamed Therapy"}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="flex min-h-[440px] items-center justify-center rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] shadow-xs">
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3]">
                    <Loader2
                      size={24}
                      className="animate-spin text-[#1F3D2E]"
                    />
                  </div>
                  <p className="text-sm font-medium text-[#1F3D2E]">
                    Loading reports...
                  </p>
                  <p className="text-xs text-[#6B7468]">
                    Aggregating sessions, therapy plans, and clinical insights.
                  </p>
                </div>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#EBD8D8] bg-[#FAEEEE] p-8 text-center shadow-xs">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3DFDF] text-[#9A5145]">
                  <Activity size={20} />
                </div>

                <p className="text-sm font-medium text-[#9A5145]">
                  {error}
                </p>
              </div>
            ) : (
              <>
                {/* Summary cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <SummaryCard
                    icon={<Users size={19} />}
                    label="Patients"
                    value={clinicPatients}
                    description={filterLabel}
                    tone="blue"
                  />

                  <SummaryCard
                    icon={<ClipboardList size={19} />}
                    label="Active Plans"
                    value={activePlans.length}
                    description={`${completedPlans.length} completed`}
                    tone="beige"
                  />

                  <SummaryCard
                    icon={<Activity size={19} />}
                    label="Sessions"
                    value={selectedSessions.length}
                    description={`${filterLabel}`}
                    tone="lavender"
                  />

                  <SummaryCard
                    icon={<CheckCircle2 size={19} />}
                    label="Completed"
                    value={completedSessions.length}
                    description={`${completionRate}% completion`}
                    tone="green"
                  />
                </div>

                {/* Session activity */}
                <section className="mt-6 rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] p-6 shadow-xs">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="font-serif text-lg font-semibold text-[#1F3D2E]">
                        Treatment Activity
                      </h2>

                      <p className="mt-1 text-sm text-[#6B7468]">
                        Session activity for {filterLabel.toLowerCase()}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] px-5 py-3 text-right shadow-2xs">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#34765E]">
                        Completion Rate
                      </p>

                      <p className="mt-0.5 font-serif text-2xl font-semibold text-[#1F3D2E] tabular-nums">
                        {completionRate}%
                      </p>

                      <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-[#DCECE3] sm:ml-auto">
                        <div
                          className="h-full rounded-full bg-[#34765E] transition-all duration-300"
                          style={{ width: `${completionRate}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-3.5 md:grid-cols-5">
                    <ActivityItem
                      label="Total"
                      value={selectedSessions.length}
                      tone="sage"
                    />

                    <ActivityItem
                      label="Completed"
                      value={completedSessions.length}
                      tone="green"
                    />

                    <ActivityItem
                      label="Scheduled"
                      value={
                        selectedSessions.filter((session) =>
                          ["SCHEDULED", "PLANNED"].includes(
                            normalizeStatus(session.status),
                          ),
                        ).length
                      }
                      tone="blue"
                    />

                    <ActivityItem
                      label="Cancelled"
                      value={cancelledSessions.length}
                      tone="rose"
                    />

                    <ActivityItem
                      label="No Show"
                      value={noShowSessions.length}
                      tone="beige"
                    />
                  </div>
                </section>

                {/* Therapy + Clinical outcomes */}
                <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.45fr_0.75fr]">
                  {/* Therapy Performance */}
                  <section className="rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] p-6 shadow-xs">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="font-serif text-lg font-semibold text-[#1F3D2E]">
                          Therapy Performance
                        </h2>

                        <p className="mt-1 text-sm text-[#6B7468]">
                          Most active therapies in the selected period
                        </p>
                      </div>

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C8DCCB] bg-[#EAF0E3] text-[#1F3D2E]">
                        <HeartPulse size={19} />
                      </div>
                    </div>

                    <div className="mt-5 overflow-x-auto rounded-xl border border-[#EFEBE0] bg-white">
                      {therapyPerformance.length === 0 ? (
                        <EmptyState text="No therapy activity found." />
                      ) : (
                        <table className="w-full min-w-[560px]">
                          <thead>
                            <tr className="border-b border-[#E7E1D5] bg-[#EAF0E3]/60 text-left">
                              <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                                Therapy
                              </th>

                              <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                                Sessions
                              </th>

                              <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                                Completed
                              </th>

                              <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                                Rate
                              </th>
                            </tr>
                          </thead>

                          <tbody className="divide-y divide-[#EFEBE0]">
                            {therapyPerformance.map((therapy) => {
                              const rate = therapy.sessions
                                ? Math.round(
                                    (therapy.completed /
                                      therapy.sessions) *
                                      100,
                                  )
                                : 0;

                              return (
                                <tr
                                  key={therapy.id}
                                  className="transition-colors hover:bg-[#FAF8F2]"
                                >
                                  <td className="px-4 py-3.5">
                                    <p className="text-sm font-semibold text-[#1F3D2E]">
                                      {therapy.name}
                                    </p>
                                  </td>

                                  <td className="px-4 py-3.5 text-sm font-medium text-[#4C5C4E] tabular-nums">
                                    {therapy.sessions}
                                  </td>

                                  <td className="px-4 py-3.5 text-sm font-medium text-[#4C5C4E] tabular-nums">
                                    {therapy.completed}
                                  </td>

                                  <td className="px-4 py-3.5 text-right">
                                    <span className="inline-flex items-center rounded-full border border-[#CFE4D9] bg-[#EAF3EF] px-3 py-1 text-xs font-semibold text-[#34765E] tabular-nums">
                                      {rate}%
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </section>

                  {/* Clinical Outcomes */}
                  <section className="flex flex-col justify-between rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] p-6 shadow-xs">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="font-serif text-lg font-semibold text-[#1F3D2E]">
                          Clinical Outcomes
                        </h2>

                        <p className="mt-1 text-sm text-[#6B7468]">
                          Based on recorded assessments
                        </p>
                      </div>

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DED6ED] bg-[#F0EDF7] text-[#76649A]">
                        <TrendingUp size={19} />
                      </div>
                    </div>

                    <div className="mt-6 rounded-2xl border border-[#C8DCCB] bg-[#EAF0E3]/65 p-5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-[#6B8771]">
                        Average Improvement
                      </p>

                      <div className="mt-2 flex items-end gap-2">
                        <span className="font-serif text-5xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                          {averageImprovement}%
                        </span>

                        <span className="pb-1.5 text-sm font-medium text-[#4C5C4E]">
                          clinical improvement
                        </span>
                      </div>

                      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#D5DFCD]">
                        <div
                          className="h-full rounded-full bg-[#1F3D2E] transition-all duration-300"
                          style={{
                            width: `${Math.min(100, Math.max(0, averageImprovement))}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <OutcomeBox
                        label="Assessments"
                        value={
                          patientProgress.filter((progress) =>
                            isWithinSelectedRange(
                              progress.assessmentDate,
                              dateFilter,
                            ),
                          ).length
                        }
                        tone="blue"
                      />

                      <OutcomeBox
                        label="Patients Assessed"
                        value={
                          new Set(
                            patientProgress
                              .filter((progress) =>
                                isWithinSelectedRange(
                                  progress.assessmentDate,
                                  dateFilter,
                                ),
                              )
                              .map((progress) => progress.patientId)
                              .filter(Boolean),
                          ).size
                        }
                        tone="lavender"
                      />
                    </div>
                  </section>
                </div>

                {/* Staff performance */}
                <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
                  <PerformanceSection
                    title="Therapist Performance"
                    subtitle="Treatment sessions handled by therapists"
                    icon={<Stethoscope size={19} />}
                    emptyText="No therapist activity found."
                    rows={therapistPerformance}
                    type="therapist"
                    tone="green"
                  />

                  <PerformanceSection
                    title="Doctor Activity"
                    subtitle="Therapy plans created and completed"
                    icon={<ClipboardList size={19} />}
                    emptyText="No doctor activity found."
                    rows={doctorPerformance}
                    type="doctor"
                    tone="copper"
                  />
                </div>

                {/* Footer note */}
                <div className="mt-6 flex items-start gap-3.5 rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3]/60 px-5 py-4 shadow-2xs">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#C8DCCB] bg-white text-[#315C46]">
                    <Activity size={16} />
                  </div>

                  <p className="text-xs leading-5 text-[#4C5C4E]">
                    Reports are read-only analytics generated from therapy
                    plans, therapy sessions, and clinical assessments. Treatment
                    completion and clinical improvement are tracked separately.
                  </p>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Small UI Components                                                        */
/* -------------------------------------------------------------------------- */

const SUMMARY_CARD_TONES = {
  blue: {
    card: "border-[#D5E1F0] bg-[#EEF3FA]",
    iconBox: "bg-[#DCE8F5] text-[#365F91]",
    label: "text-[#365F91]",
    value: "text-[#1F3D2E]",
    desc: "text-[#546B87]",
  },
  beige: {
    card: "border-[#E9DCC8] bg-[#F5EFE5]",
    iconBox: "bg-[#EDE1CF] text-[#936B43]",
    label: "text-[#936B43]",
    value: "text-[#1F3D2E]",
    desc: "text-[#7B6448]",
  },
  lavender: {
    card: "border-[#DED6ED] bg-[#F0EDF7]",
    iconBox: "bg-[#E5DFF0] text-[#76649A]",
    label: "text-[#76649A]",
    value: "text-[#1F3D2E]",
    desc: "text-[#6B5D88]",
  },
  green: {
    card: "border-[#CFE4D9] bg-[#EAF3EF]",
    iconBox: "bg-[#DCECE3] text-[#34765E]",
    label: "text-[#34765E]",
    value: "text-[#1F3D2E]",
    desc: "text-[#547366]",
  },
} as const;

type SummaryCardTone = keyof typeof SUMMARY_CARD_TONES;

function SummaryCard({
  icon,
  label,
  value,
  description,
  tone = "blue",
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  description: string;
  tone?: SummaryCardTone;
}) {
  const styles = SUMMARY_CARD_TONES[tone];

  return (
    <div
      className={`flex h-full flex-col justify-between rounded-2xl border p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${styles.card}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${styles.label}`}>
            {label}
          </p>

          <p className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums ${styles.value}`}>
            {value}
          </p>
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${styles.iconBox}`}
        >
          {icon}
        </div>
      </div>

      <p className={`mt-3 text-xs font-medium ${styles.desc}`}>
        {description}
      </p>
    </div>
  );
}

const ACTIVITY_ITEM_TONES = {
  sage: {
    card: "border-[#D4E2D6] bg-[#EAF0E3]/80",
    label: "text-[#4C5C4E]",
    value: "text-[#1F3D2E]",
  },
  green: {
    card: "border-[#CFE4D9] bg-[#EAF3EF]/85",
    label: "text-[#34765E]",
    value: "text-[#1F3D2E]",
  },
  blue: {
    card: "border-[#D5E1F0] bg-[#EEF3FA]/85",
    label: "text-[#365F91]",
    value: "text-[#1F3D2E]",
  },
  rose: {
    card: "border-[#EBD8D8] bg-[#FAEEEE]/85",
    label: "text-[#9A5145]",
    value: "text-[#1F3D2E]",
  },
  beige: {
    card: "border-[#E9DCC8] bg-[#F5EFE5]/85",
    label: "text-[#936B43]",
    value: "text-[#1F3D2E]",
  },
} as const;

type ActivityItemTone = keyof typeof ACTIVITY_ITEM_TONES;

function ActivityItem({
  label,
  value,
  tone = "sage",
}: {
  label: string;
  value: number;
  tone?: ActivityItemTone;
}) {
  const styles = ACTIVITY_ITEM_TONES[tone];

  return (
    <div className={`rounded-xl border px-4 py-4 shadow-2xs ${styles.card}`}>
      <p className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${styles.label}`}>
        {label}
      </p>

      <p className={`mt-1.5 text-2xl font-semibold tracking-tight tabular-nums ${styles.value}`}>
        {value}
      </p>
    </div>
  );
}

const OUTCOME_BOX_TONES = {
  blue: {
    card: "border-[#D5E1F0] bg-[#EEF3FA]",
    label: "text-[#365F91]",
    value: "text-[#1F3D2E]",
  },
  lavender: {
    card: "border-[#DED6ED] bg-[#F0EDF7]",
    label: "text-[#76649A]",
    value: "text-[#1F3D2E]",
  },
} as const;

type OutcomeBoxTone = keyof typeof OUTCOME_BOX_TONES;

function OutcomeBox({
  label,
  value,
  tone = "blue",
}: {
  label: string;
  value: number;
  tone?: OutcomeBoxTone;
}) {
  const styles = OUTCOME_BOX_TONES[tone];

  return (
    <div className={`rounded-xl border px-4 py-4 ${styles.card}`}>
      <p className={`text-[10px] font-semibold uppercase tracking-[0.12em] ${styles.label}`}>
        {label}
      </p>

      <p className={`mt-1.5 text-2xl font-semibold tracking-tight tabular-nums ${styles.value}`}>
        {value}
      </p>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[#C8DCCB] bg-[#FAF8F2] px-5 py-10 text-center">
      <p className="text-sm font-medium text-[#6B7468]">{text}</p>
    </div>
  );
}

function PerformanceSection({
  title,
  subtitle,
  icon,
  emptyText,
  rows,
  type,
  tone = "green",
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  emptyText: string;
  rows: Array<{
    id: string;
    name: string;
    sessions?: number;
    completed?: number;
    plans?: number;
  }>;
  type: "therapist" | "doctor";
  tone?: "green" | "copper";
}) {
  const iconBoxClasses =
    tone === "copper"
      ? "border-[#EDD8CE] bg-[#FAEEE9] text-[#A46A4C]"
      : "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]";

  return (
    <section className="rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] p-6 shadow-xs">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[#1F3D2E]">
            {title}
          </h2>

          <p className="mt-1 text-sm text-[#6B7468]">
            {subtitle}
          </p>
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${iconBoxClasses}`}
        >
          {icon}
        </div>
      </div>

      <div className="mt-5">
        {rows.length === 0 ? (
          <EmptyState text={emptyText} />
        ) : (
          <div className="space-y-2.5">
            {rows.map((row) => {
              const total =
                type === "doctor"
                  ? row.plans ?? 0
                  : row.sessions ?? 0;

              const completed = row.completed ?? 0;

              const rate = total
                ? Math.round((completed / total) * 100)
                : 0;

              return (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[#E7E1D5] bg-white px-4 py-3.5 transition hover:border-[#C8DCCB] hover:bg-[#FAF8F2]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#1F3D2E]">
                      {row.name}
                    </p>

                    <p className="mt-0.5 text-xs text-[#6B7468]">
                      {total} {type === "doctor" ? "plans" : "sessions"} ·{" "}
                      {completed} completed
                    </p>

                    <div className="mt-2 h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-[#EAF0E3]">
                      <div
                        className="h-full rounded-full bg-[#315C46] transition-all duration-300"
                        style={{ width: `${rate}%` }}
                      />
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${getStatusClasses(
                      rate === 100 ? "COMPLETED" : "IN_PROGRESS",
                    )}`}
                  >
                    {rate}%
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}