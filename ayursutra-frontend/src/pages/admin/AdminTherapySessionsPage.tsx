import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  DoorOpen,
  Eye,
  Search,
  Stethoscope,
  UserRound,
  X,
  AlertCircle,
} from "lucide-react";

import apiClient from "../../services/api/client";
import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";

interface TherapySession {
  id: string;
  therapyPlanId?: string;
  patientId?: string;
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
  status?: string;
  notes?: string;
}

interface Patient {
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

interface Room {
  id: string;
  roomNumber?: string;
  name?: string;
}

type FilterStatus = "ALL" | "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | "SKIPPED";

const getPatientName = (patient?: Patient) => {
  if (!patient) return "Unknown Patient";
  if (patient.fullName) return patient.fullName;
  if (patient.name) return patient.name;

  return [patient.firstName, patient.lastName].filter(Boolean).join(" ") || "Unknown Patient";
};

const getTherapistName = (therapist?: Therapist) => {
  if (!therapist) return "Unassigned";
  if (therapist.fullName) return therapist.fullName;
  if (therapist.name) return therapist.name;

  return (
    [therapist.firstName, therapist.lastName].filter(Boolean).join(" ") ||
    "Unassigned"
  );
};

const getRoomName = (room?: Room) => {
  if (!room) return "Unassigned";
  return room.roomNumber || room.name || "Unassigned";
};

const formatDate = (date?: string) => {
  if (!date) return "—";

  const parsed = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsed.getTime())) return date;

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (time?: string) => {
  if (!time) return "—";

  const [hourString, minuteString] = time.split(":");
  const hour = Number(hourString);
  const minute = Number(minuteString);

  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return time;
  }

  const date = new Date();
  date.setHours(hour, minute, 0, 0);

  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

const getStatusLabel = (status?: string) => {
  switch (status) {
    case "IN_PROGRESS":
      return "In Progress";
    case "COMPLETED":
      return "Completed";
    case "CANCELLED":
      return "Cancelled";
    case "SKIPPED":
      return "Skipped";
    case "PLANNED":
      return "Planned";
    default:
      return status || "Unknown";
  }
};

const getStatusClasses = (status?: string) => {
  switch (status) {
    case "COMPLETED":
      return "bg-[#EAF3EF] text-[#34765E] border-[#CFE4D9]";

    case "IN_PROGRESS":
      return "bg-[#EEF3FA] text-[#365F91] border-[#D5E1F0]";

    case "CANCELLED":
      return "bg-[#FAEEEE] text-[#9A5145] border-[#EBD8D8]";

    case "SKIPPED":
      return "bg-[#FDF6E9] text-[#A66B43] border-[#E5C896]";

    case "PLANNED":
      return "bg-[#F5EFE5] text-[#7B6448] border-[#E9DCC8]";

    default:
      return "bg-[#EAF0E3] text-[#4C5C4E] border-[#D4E2D6]";
  }
};

const getStatusDot = (status?: string) => {
  switch (status) {
    case "COMPLETED":
      return "bg-[#34765E]";

    case "IN_PROGRESS":
      return "bg-[#365F91]";

    case "CANCELLED":
      return "bg-[#9A5145]";

    case "SKIPPED":
      return "bg-[#A66B43]";

    case "PLANNED":
      return "bg-[#936B43]";

    default:
      return "bg-[#7D8C72]";
  }
};

const getResponseData = <T,>(response: any): T[] => {
  const data = response?.data;

  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.content)) return data.content;
  if (Array.isArray(data?.result)) return data.result;

  return [];
};

export default function AdminTherapySessionsPage() {
  const [sessions, setSessions] = useState<TherapySession[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);

  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("ALL");
  const [dateFilter, setDateFilter] = useState("");

  const [selectedSession, setSelectedSession] =
    useState<TherapySession | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);

      const [sessionsResponse, patientsResponse, therapistsResponse, roomsResponse] =
        await Promise.all([
          apiClient.get("/therapy-sessions"),
          apiClient.get("/patients"),
          apiClient.get("/therapists"),
          apiClient.get("/rooms"),
        ]);

      setSessions(getResponseData<TherapySession>(sessionsResponse));
      setPatients(getResponseData<Patient>(patientsResponse));
      setTherapists(getResponseData<Therapist>(therapistsResponse));
      setRooms(getResponseData<Room>(roomsResponse));
    } catch (error) {
      console.error("Failed to fetch therapy session data:", error);
    } finally {
      setLoading(false);
    }
  };

  const patientMap = useMemo(() => {
    return new Map(patients.map((patient) => [patient.id, patient]));
  }, [patients]);

  const therapistMap = useMemo(() => {
    return new Map(therapists.map((therapist) => [therapist.id, therapist]));
  }, [therapists]);

  const roomMap = useMemo(() => {
    return new Map(rooms.map((room) => [room.id, room]));
  }, [rooms]);

  const getSessionPatient = (session: TherapySession) =>
    getPatientName(patientMap.get(session.patientId || ""));

  const getSessionTherapist = (session: TherapySession) =>
    getTherapistName(therapistMap.get(session.therapistId || ""));

  const getSessionRoom = (session: TherapySession) =>
    getRoomName(roomMap.get(session.roomId || ""));

  const handleSelectStatCard = (targetStatus: FilterStatus) => {
    setStatusFilter((current) =>
      current === targetStatus ? "ALL" : targetStatus
    );
  };

  const filteredSessions = useMemo(() => {
    const searchValue = search.trim().toLowerCase();

    return sessions
      .filter((session) => {
        if (
          statusFilter !== "ALL" &&
          session.status !== statusFilter
        ) {
          return false;
        }

        if (
          dateFilter &&
          session.sessionDate !== dateFilter
        ) {
          return false;
        }

        if (!searchValue) return true;

        const searchableText = [
          getSessionPatient(session),
          getSessionTherapist(session),
          getSessionRoom(session),
          session.therapyName,
          session.status,
          session.therapyPlanId,
          session.therapyId,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return searchableText.includes(searchValue);
      })
      .sort((a, b) => {
        const dateA = `${a.sessionDate || ""} ${a.startTime || ""}`;
        const dateB = `${b.sessionDate || ""} ${b.startTime || ""}`;

        return dateA.localeCompare(dateB);
      });
  }, [
    sessions,
    search,
    statusFilter,
    dateFilter,
    patientMap,
    therapistMap,
    roomMap,
  ]);

  const statistics = useMemo(() => {
    return {
      total: sessions.length,
      planned: sessions.filter((s) => s.status === "PLANNED").length,
      inProgress: sessions.filter((s) => s.status === "IN_PROGRESS").length,
      completed: sessions.filter((s) => s.status === "COMPLETED").length,
      cancelled: sessions.filter((s) => s.status === "CANCELLED").length,
    };
  }, [sessions]);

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
          {/* Header */}
          <div className="mb-7">
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
                  Treatment Management
                </p>

                <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
                  Therapy Sessions
                </h1>

                <p className="mt-2 text-sm font-normal leading-relaxed text-[#6B7468]">
                  Monitor individual therapy sessions, schedules and treatment status.
                </p>
              </div>

              <div className="inline-flex items-center gap-2 rounded-xl border border-[#C8DCCB] bg-[#EAF0E3] px-4 py-2.5 text-sm font-medium text-[#1F3D2E] shadow-xs">
                <CalendarDays size={17} className="text-[#34765E]" />
                <span>{sessions.length} total sessions</span>
              </div>
            </div>
          </div>

          {/* Statistics */}
          <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              icon={<CalendarDays size={19} />}
              label="Total Sessions"
              value={statistics.total}
              tone="sage"
              active={statusFilter === "ALL"}
              onClick={() => handleSelectStatCard("ALL")}
            />

            <StatCard
              icon={<Clock3 size={19} />}
              label="Planned"
              value={statistics.planned}
              tone="beige"
              active={statusFilter === "PLANNED"}
              onClick={() => handleSelectStatCard("PLANNED")}
            />

            <StatCard
              icon={<AlertCircle size={19} />}
              label="In Progress"
              value={statistics.inProgress}
              tone="blue"
              active={statusFilter === "IN_PROGRESS"}
              onClick={() => handleSelectStatCard("IN_PROGRESS")}
            />

            <StatCard
              icon={<CheckCircle2 size={19} />}
              label="Completed"
              value={statistics.completed}
              tone="green"
              active={statusFilter === "COMPLETED"}
              onClick={() => handleSelectStatCard("COMPLETED")}
            />

            <StatCard
              icon={<X size={19} />}
              label="Cancelled"
              value={statistics.cancelled}
              tone="rose"
              active={statusFilter === "CANCELLED"}
              onClick={() => handleSelectStatCard("CANCELLED")}
            />
          </div>

          {/* Main Card */}
          <div className="overflow-hidden rounded-2xl border border-[#E7E1D5] bg-white shadow-xs">
            {/* Filters */}
            <div className="border-b border-[#E7E1D5] bg-[#FAF8F2] p-5">
              <div className="flex flex-col gap-3 lg:flex-row">
                {/* Search */}
                <div className="relative flex-1">
                  <Search
                    size={18}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7D8C72]"
                  />

                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search patient, therapy, therapist, room..."
                    className="h-11 w-full rounded-xl border border-[#D4E2D6] bg-[#F7FAF4] pl-10 pr-4 text-sm text-[#1F3D2E] placeholder:text-[#8A948C] outline-none transition hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  />
                </div>

                {/* Date */}
                <div className="relative">
                  <CalendarDays
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7D8C72]"
                  />

                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="h-11 rounded-xl border border-[#D4E2D6] bg-[#F7FAF4] pl-10 pr-4 text-sm text-[#1F3D2E] outline-none transition hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  />
                </div>

                {/* Status */}
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as FilterStatus)
                  }
                  className="h-11 rounded-xl border border-[#D4E2D6] bg-[#F7FAF4] px-4 text-sm font-medium text-[#1F3D2E] outline-none transition hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25 cursor-pointer"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PLANNED">Planned</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="SKIPPED">Skipped</option>
                </select>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="min-w-[1050px] w-full">
                <thead>
                  <tr className="border-b border-[#E7E1D5] bg-[#EAF0E3]/65 text-left">
                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                      Patient
                    </th>

                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                      Therapy
                    </th>

                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                      Therapist
                    </th>

                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                      Room
                    </th>

                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                      Date / Time
                    </th>

                    <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                      Status
                    </th>

                    <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-16 text-center"
                      >
                        <div className="mx-auto flex flex-col items-center">
                          <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#1F3D2E] border-t-transparent" />

                          <p className="text-sm font-medium text-[#1F3D2E]">
                            Loading therapy sessions...
                          </p>

                          <p className="mt-1 text-xs text-[#6F7568]">
                            Retrieving sessions, therapists, and room assignments.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : filteredSessions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-16 text-center"
                      >
                        <div className="mx-auto flex max-w-sm flex-col items-center">
                          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3] text-[#1F3D2E]">
                            <CalendarDays size={22} />
                          </div>

                          <p className="text-base font-semibold text-[#1F3D2E]">
                            No therapy sessions found
                          </p>

                          <p className="mt-1 text-xs text-[#6F7568]">
                            Try changing your search, date, or status filters.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredSessions.map((session) => (
                      <tr
                        key={session.id}
                        className="border-b border-[#EFEBE0] transition-colors duration-150 hover:bg-[#FAF8F2]"
                      >
                        {/* Patient */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4E2D6] bg-[#EAF0E3] text-[#1F3D2E]">
                              <UserRound size={16} />
                            </div>

                            <div>
                              <p className="text-sm font-semibold text-[#1F3D2E]">
                                {getSessionPatient(session)}
                              </p>

                              {session.patientId && (
                                <p className="mt-0.5 text-[11px] text-[#8A948C]">
                                  Patient ID: {session.patientId.slice(-8)}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Therapy */}
                        <td className="px-5 py-4">
                          <p className="text-sm font-semibold text-[#1F3D2E]">
                            {session.therapyName || "Unnamed Therapy"}
                          </p>

                          <p className="mt-0.5 text-xs text-[#6F7568]">
                            {session.dayNumber
                              ? `Day ${session.dayNumber}`
                              : "Session"}
                            {session.sequenceOrder
                              ? ` • #${session.sequenceOrder}`
                              : ""}
                          </p>
                        </td>

                        {/* Therapist */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2.5 text-sm font-medium text-[#1F3D2E]">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#DCECE3] text-[#34765E]">
                              <Stethoscope size={14} />
                            </div>

                            <span>{getSessionTherapist(session)}</span>
                          </div>
                        </td>

                        {/* Room */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2.5 text-sm font-medium text-[#1F3D2E]">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EDE1CF] text-[#936B43]">
                              <DoorOpen size={14} />
                            </div>

                            <span>{getSessionRoom(session)}</span>
                          </div>
                        </td>

                        {/* Date / Time */}
                        <td className="px-5 py-4">
                          <p className="text-sm font-medium text-[#1F3D2E]">
                            {formatDate(session.sessionDate)}
                          </p>

                          <p className="mt-0.5 text-xs text-[#6F7568] tabular-nums">
                            {formatTime(session.startTime)}
                            {session.endTime
                              ? ` – ${formatTime(session.endTime)}`
                              : ""}
                          </p>
                        </td>

                        {/* Status */}
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${getStatusClasses(
                              session.status
                            )}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${getStatusDot(
                                session.status
                              )}`}
                            />
                            {getStatusLabel(session.status)}
                          </span>
                        </td>

                        {/* Action */}
                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedSession(session)}
                            title="View Details"
                            aria-label="View Details"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#C8DCCB] bg-[#EAF0E3]/80 text-[#1F3D2E] transition duration-150 hover:border-[#1F3D2E] hover:bg-[#1F3D2E] hover:text-white cursor-pointer"
                          >
                            <Eye size={15} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            {!loading && filteredSessions.length > 0 && (
              <div className="border-t border-[#E7E1D5] bg-[#FAF8F2] px-5 py-3.5">
                <p className="text-xs text-[#6F7568]">
                  Showing{" "}
                  <span className="font-semibold text-[#1F3D2E]">
                    {filteredSessions.length}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-[#1F3D2E]">
                    {sessions.length}
                  </span>{" "}
                  therapy sessions
                </p>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* View Session Modal */}
      {selectedSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F3D2E]/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E7E1D5] bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E7E1D5] bg-[#F8F6F0] px-6 py-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A46A4C]">
                  Therapy Session
                </p>

                <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1F3D2E]">
                  Session Details
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4E2D6] bg-white text-[#6F7568] transition hover:bg-[#EAF0E3] hover:text-[#1F3D2E] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-6 p-6">
              {/* Status */}
              <div className="flex items-center justify-between rounded-2xl border border-[#E7E1D5] bg-[#FAF8F2] p-4">
                <div>
                  <p className="text-xs font-medium text-[#7D8C72]">Current Status</p>

                  <p className="mt-1 text-sm font-semibold text-[#1F3D2E]">
                    {getStatusLabel(selectedSession.status)}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${getStatusClasses(
                    selectedSession.status
                  )}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${getStatusDot(
                      selectedSession.status
                    )}`}
                  />
                  {getStatusLabel(selectedSession.status)}
                </span>
              </div>

              {/* Patient / Therapy */}
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#7D8C72]">
                  Session Information
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InfoItem
                    label="Patient"
                    value={getSessionPatient(selectedSession)}
                    icon={<UserRound size={16} />}
                    tone="blue"
                  />

                  <InfoItem
                    label="Therapy"
                    value={selectedSession.therapyName || "—"}
                    icon={<Stethoscope size={16} />}
                    tone="sage"
                  />

                  <InfoItem
                    label="Therapist"
                    value={getSessionTherapist(selectedSession)}
                    icon={<UserRound size={16} />}
                    tone="green"
                  />

                  <InfoItem
                    label="Room"
                    value={getSessionRoom(selectedSession)}
                    icon={<DoorOpen size={16} />}
                    tone="beige"
                  />
                </div>
              </div>

              {/* Schedule */}
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#7D8C72]">
                  Schedule
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InfoItem
                    label="Session Date"
                    value={formatDate(selectedSession.sessionDate)}
                    icon={<CalendarDays size={16} />}
                  />

                  <InfoItem
                    label="Time"
                    value={`${formatTime(selectedSession.startTime)}${
                      selectedSession.endTime
                        ? ` – ${formatTime(selectedSession.endTime)}`
                        : ""
                    }`}
                    icon={<Clock3 size={16} />}
                  />

                  <InfoItem
                    label="Day Number"
                    value={
                      selectedSession.dayNumber
                        ? `Day ${selectedSession.dayNumber}`
                        : "—"
                    }
                  />

                  <InfoItem
                    label="Sequence"
                    value={
                      selectedSession.sequenceOrder
                        ? `Session #${selectedSession.sequenceOrder}`
                        : "—"
                    }
                  />
                </div>
              </div>

              {/* Duration */}
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#7D8C72]">
                  Duration
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <InfoItem
                    label="Planned Duration"
                    value={
                      selectedSession.plannedDurationMinutes
                        ? `${selectedSession.plannedDurationMinutes} minutes`
                        : "—"
                    }
                    icon={<Clock3 size={16} />}
                  />

                  <InfoItem
                    label="Actual Duration"
                    value={
                      selectedSession.actualDurationMinutes
                        ? `${selectedSession.actualDurationMinutes} minutes`
                        : "—"
                    }
                    icon={<Clock3 size={16} />}
                  />
                </div>
              </div>

              {/* IDs */}
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#7D8C72]">
                  References
                </h3>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ReferenceItem
                    label="Session ID"
                    value={selectedSession.id}
                  />

                  <ReferenceItem
                    label="Therapy Plan ID"
                    value={selectedSession.therapyPlanId}
                  />

                  <ReferenceItem
                    label="Patient ID"
                    value={selectedSession.patientId}
                  />

                  <ReferenceItem
                    label="Therapy ID"
                    value={selectedSession.therapyId}
                  />
                </div>
              </div>

              {/* Notes */}
              {selectedSession.notes && (
                <div>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#7D8C72]">
                    Notes
                  </h3>

                  <div className="rounded-2xl border border-[#E7E1D5] bg-[#FAF8F2] p-4">
                    <p className="whitespace-pre-wrap text-sm leading-6 text-[#4C5C4E]">
                      {selectedSession.notes}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="border-t border-[#E7E1D5] bg-[#F8F6F0] px-6 py-4 text-right">
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                className="rounded-xl bg-[#1F3D2E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#173F32] cursor-pointer"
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

const STAT_CARD_TONES = {
  sage: {
    card: "border-[#C8DCCB] bg-[#EAF0E3] hover:border-[#9EB9A4]",
    activeCard: "border-[#1F3D2E] bg-[#EAF0E3] ring-2 ring-[#1F3D2E]/25 shadow-md",
    iconBox: "bg-[#DCE7D2] text-[#1F3D2E]",
    text: "text-[#1F3D2E]",
    label: "text-[#4C5C4E]",
  },
  beige: {
    card: "border-[#E9DCC8] bg-[#F5EFE5] hover:border-[#D5BC96]",
    activeCard: "border-[#936B43] bg-[#F5EFE5] ring-2 ring-[#936B43]/25 shadow-md",
    iconBox: "bg-[#EDE1CF] text-[#936B43]",
    text: "text-[#936B43]",
    label: "text-[#936B43]",
  },
  blue: {
    card: "border-[#D5E1F0] bg-[#EEF3FA] hover:border-[#ABC3E0]",
    activeCard: "border-[#365F91] bg-[#EEF3FA] ring-2 ring-[#365F91]/25 shadow-md",
    iconBox: "bg-[#DCE8F5] text-[#365F91]",
    text: "text-[#365F91]",
    label: "text-[#365F91]",
  },
  green: {
    card: "border-[#CFE4D9] bg-[#EAF3EF] hover:border-[#9ECBB4]",
    activeCard: "border-[#34765E] bg-[#EAF3EF] ring-2 ring-[#34765E]/25 shadow-md",
    iconBox: "bg-[#DCECE3] text-[#34765E]",
    text: "text-[#34765E]",
    label: "text-[#34765E]",
  },
  rose: {
    card: "border-[#EBD8D8] bg-[#FAEEEE] hover:border-[#D9B1B1]",
    activeCard: "border-[#9A5145] bg-[#FAEEEE] ring-2 ring-[#9A5145]/25 shadow-md",
    iconBox: "bg-[#F3DFDF] text-[#9A5145]",
    text: "text-[#9A5145]",
    label: "text-[#9A5145]",
  },
} as const;

type StatCardTone = keyof typeof STAT_CARD_TONES;

function StatCard({
  icon,
  label,
  value,
  tone,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  tone: StatCardTone;
  active: boolean;
  onClick: () => void;
}) {
  const styles = STAT_CARD_TONES[tone];

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`w-full rounded-2xl border p-4 text-left shadow-sm transition duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-md ${
        active ? styles.activeCard : styles.card
      }`}
    >
      <div className="flex items-center justify-between">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${styles.iconBox}`}
        >
          {icon}
        </div>

        <span className={`text-2xl font-semibold tracking-tight tabular-nums ${styles.text}`}>
          {value}
        </span>
      </div>

      <p className={`mt-3 text-xs font-semibold uppercase tracking-wider ${styles.label}`}>
        {label}
      </p>
    </button>
  );
}

const INFO_ITEM_TONES = {
  cream: {
    card: "border-[#E7E1D5] bg-[#FAF8F2]",
    icon: "text-[#7D8C72]",
    label: "text-[#7D8C72]",
  },
  blue: {
    card: "border-[#D5E1F0] bg-[#EEF3FA]/75",
    icon: "text-[#365F91]",
    label: "text-[#365F91]",
  },
  sage: {
    card: "border-[#D4E2D6] bg-[#EAF0E3]/75",
    icon: "text-[#1F3D2E]",
    label: "text-[#4C5C4E]",
  },
  green: {
    card: "border-[#CFE4D9] bg-[#EAF3EF]/75",
    icon: "text-[#34765E]",
    label: "text-[#34765E]",
  },
  beige: {
    card: "border-[#E9DCC8] bg-[#F5EFE5]/75",
    icon: "text-[#936B43]",
    label: "text-[#936B43]",
  },
} as const;

type InfoItemTone = keyof typeof INFO_ITEM_TONES;

function InfoItem({
  label,
  value,
  icon,
  tone = "cream",
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
  tone?: InfoItemTone;
}) {
  const styles = INFO_ITEM_TONES[tone];

  return (
    <div className={`rounded-xl border p-4 ${styles.card}`}>
      <p className={`text-xs font-medium ${styles.label}`}>{label}</p>

      <div className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-[#1F3D2E]">
        {icon && (
          <span className={styles.icon}>
            {icon}
          </span>
        )}

        <span>{value}</span>
      </div>
    </div>
  );
}

function ReferenceItem({
  label,
  value,
}: {
  label: string;
  value?: string;
}) {
  return (
    <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF8F2] p-3.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-[#7D8C72]">
        {label}
      </p>

      <p className="mt-1 break-all font-mono text-xs text-[#1F3D2E]">
        {value || "—"}
      </p>
    </div>
  );
}