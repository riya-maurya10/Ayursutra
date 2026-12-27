import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  DoorOpen,
  Search,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import apiClient from "../../services/api/client";
import {
  getAllPatients,
  getAllRooms,
  getAllTherapists,
  type PatientResponse,
  type RoomResponse,
  type TherapistResponse,
} from "../../services/doctor/doctorService";
import { DoctorPageHeading } from "../../components/doctor/DoctorPageHeading";

interface TherapyPlan {
  id: string;
  patientId: string;
  doctorId: string;
  planName: string;
  diagnosis: string | null;
  startDate: string;
  endDate: string;
  status: string;
  therapies: {
    day: number;
    therapyId: string;
    therapyName: string;
    durationMinutes: number;
    sequenceOrder: number;
  }[];
}

interface TherapySession {
  id: string;
  therapyPlanId: string;
  patientId: string;
  therapistId: string | null;
  roomId: string | null;
  therapyId: string;
  therapyName: string;
  dayNumber: number;
  sequenceOrder: number;
  sessionDate: string;
  startTime: string;
  endTime: string;
  plannedDurationMinutes: number;
  actualDurationMinutes: number | null;
  status: string;
  notes: string | null;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

type StatusFilter =
  | "ALL"
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "SKIPPED";

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDate(date: string): Date | null {
  if (!date || date === "UNKNOWN") return null;
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function DoctorTherapySessionsPage() {
  const [sessions, setSessions] = useState<TherapySession[]>([]);
  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [therapists, setTherapists] = useState<TherapistResponse[]>([]);
  const [rooms, setRooms] = useState<RoomResponse[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("ALL");

  const [viewMode, setViewMode] = useState<"LIST" | "CALENDAR">("LIST");
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));

  // LOAD DATA
  useEffect(() => {
    const loadSessions = async () => {
      try {
        setLoading(true);
        setError("");

        const [
          plansResponse,
          patientsResponse,
          therapistsResponse,
          roomsResponse,
        ] = await Promise.all([
          apiClient.get<ApiResponse<TherapyPlan[]>>(
            "/therapy-plans/doctor/my"
          ),
          getAllPatients(),
          getAllTherapists(),
          getAllRooms(),
        ]);

        const doctorPlans = plansResponse.data.data ?? [];

        setPatients(patientsResponse ?? []);
        setTherapists(therapistsResponse ?? []);
        setRooms(roomsResponse ?? []);

        const sessionResponses = await Promise.all(
          doctorPlans.map(async (plan) => {
            try {
              const response = await apiClient.get<
                ApiResponse<TherapySession[]>
              >(`/therapy-sessions/plan/${plan.id}`);

              return response.data.data ?? [];
            } catch (sessionError) {
              console.error(
                `Failed to load sessions for plan ${plan.id}:`,
                sessionError
              );
              return [];
            }
          })
        );

        const allSessions = sessionResponses.flat();

        allSessions.sort((a, b) => {
          const dateA = `${a.sessionDate ?? ""} ${a.startTime ?? ""}`;
          const dateB = `${b.sessionDate ?? ""} ${b.startTime ?? ""}`;

          if (dateA !== dateB) {
            return dateA.localeCompare(dateB);
          }

          return (
            (a.sequenceOrder ?? 0) -
            (b.sequenceOrder ?? 0)
          );
        });

        setSessions(allSessions);
      } catch (err) {
        console.error(
          "Failed to load doctor therapy sessions:",
          err
        );

        setError(
          "Unable to load therapy sessions. Please try again."
        );
      } finally {
        setLoading(false);
      }
    };

    loadSessions();
  }, []);

  // LOOKUPS
  const getPatient = (patientId: string) =>
    patients.find((patient) => patient.id === patientId);

  const getTherapist = (therapistId: string | null) => {
    if (!therapistId) return undefined;

    return therapists.find(
      (therapist) => therapist.id === therapistId
    );
  };

  const getRoom = (roomId: string | null) => {
    if (!roomId) return undefined;

    return rooms.find((room) => room.id === roomId);
  };

  // SUMMARY COUNTS
  const totalSessions = sessions.length;

  const scheduledSessions = sessions.filter((session) => {
    const status = session.status?.toUpperCase();

    return status === "PLANNED" || status === "SCHEDULED";
  }).length;

  const inProgressSessions = sessions.filter(
    (session) =>
      session.status?.toUpperCase() === "IN_PROGRESS"
  ).length;

  const completedSessions = sessions.filter(
    (session) =>
      session.status?.toUpperCase() === "COMPLETED"
  ).length;

  // FILTERED SESSIONS
  const filteredSessions = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return sessions.filter((session) => {
      const patient = getPatient(session.patientId);
      const therapist = getTherapist(session.therapistId);
      const room = getRoom(session.roomId);

      const patientName =
        patient?.fullName?.toLowerCase() ?? "";

      const therapyName =
        session.therapyName?.toLowerCase() ?? "";

      const therapistName =
        therapist?.fullName?.toLowerCase() ?? "";

      const roomNumber =
        room?.roomNumber?.toLowerCase() ?? "";

      const roomName = room?.name?.toLowerCase() ?? "";
      const status = session.status?.toLowerCase() ?? "";
      const notes = session.notes?.toLowerCase() ?? "";

      const matchesSearch =
        search === "" ||
        patientName.includes(search) ||
        therapyName.includes(search) ||
        therapistName.includes(search) ||
        roomNumber.includes(search) ||
        roomName.includes(search) ||
        status.includes(search) ||
        notes.includes(search);

      const normalizedStatus = session.status?.toUpperCase();

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "SCHEDULED" &&
          (normalizedStatus === "PLANNED" ||
            normalizedStatus === "SCHEDULED")) ||
        normalizedStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [
    sessions,
    patients,
    therapists,
    rooms,
    searchTerm,
    statusFilter,
  ]);

  // GROUP BY DATE
  const groupedSessions = useMemo(() => {
    const groups: Record<string, TherapySession[]> = {};

    filteredSessions.forEach((session) => {
      const date = session.sessionDate || "UNKNOWN";

      if (!groups[date]) {
        groups[date] = [];
      }

      groups[date].push(session);
    });

    return Object.entries(groups).sort(
      ([dateA], [dateB]) => dateA.localeCompare(dateB)
    );
  }, [filteredSessions]);

  // CALENDAR DATA
  const calendarDays = useMemo(() => {
    const firstDay = new Date(
      calendarMonth.getFullYear(),
      calendarMonth.getMonth(),
      1
    );

    const gridStart = new Date(
      firstDay.getFullYear(),
      firstDay.getMonth(),
      firstDay.getDate() - firstDay.getDay()
    );

    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(gridStart);
      day.setDate(gridStart.getDate() + index);
      return day;
    });
  }, [calendarMonth]);

  const sessionsByDate = useMemo(() => {
    const grouped: Record<string, TherapySession[]> = {};

    filteredSessions.forEach((session) => {
      if (!session.sessionDate) return;

      if (!grouped[session.sessionDate]) {
        grouped[session.sessionDate] = [];
      }

      grouped[session.sessionDate].push(session);
    });

    return grouped;
  }, [filteredSessions]);

  const selectedDateSessions = sessionsByDate[selectedDate] ?? [];
  const todayKey = toDateKey(new Date());

  // FORMAT DATE
  const formatDate = (date: string) => {
    if (!date || date === "UNKNOWN") {
      return "Unknown date";
    }

    return new Date(`${date}T00:00:00`).toLocaleDateString(
      "en-IN",
      {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      }
    );
  };

  // FORMAT TIME
  const formatTime = (time: string) => {
    if (!time) return "—";

    const [hours, minutes] = time.split(":");
    const date = new Date();

    date.setHours(
      Number(hours),
      Number(minutes),
      0,
      0
    );

    return date.toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  // UI STATUS
  const getDisplayStatus = (status: string) => {
    switch (status?.toUpperCase()) {
      case "PLANNED":
      case "SCHEDULED":
        return "Scheduled";
      case "IN_PROGRESS":
        return "In Progress";
      case "COMPLETED":
        return "Completed";
      case "CANCELLED":
        return "Cancelled";
      case "SKIPPED":
        return "Skipped";
      default:
        return "Unknown";
    }
  };

  // STATUS CLASSES
  const getStatusClasses = (status: string) => {
    switch (status?.toUpperCase()) {
      case "PLANNED":
      case "SCHEDULED":
        return "border-[#C9DDF2] bg-[#EEF5FC] text-[#2F5B94]";
      case "IN_PROGRESS":
        return "border-[#EED5BA] bg-[#FBF2E8] text-[#9A5B25]";
      case "COMPLETED":
        return "border-[#C5E2D4] bg-[#EAF5F0] text-[#276B50]";
      case "CANCELLED":
        return "border-[#EDC8C3] bg-[#FDF0EE] text-[#A24136]";
      case "SKIPPED":
        return "border-[#D8DDE3] bg-[#F3F5F7] text-[#5C6672]";
      default:
        return "border-[#DCE2D4] bg-[#F7F8F4] text-[#5C665B]";
    }
  };

  // STATUS DOT
  const getStatusDot = (status: string) => {
    switch (status?.toUpperCase()) {
      case "PLANNED":
      case "SCHEDULED":
        return "bg-[#3B73B9]";
      case "IN_PROGRESS":
        return "bg-[#C97B35]";
      case "COMPLETED":
        return "bg-[#2F7D5D]";
      case "CANCELLED":
        return "bg-[#C44D40]";
      case "SKIPPED":
        return "bg-[#7B8694]";
      default:
        return "bg-[#768074]";
    }
  };

  // CARD LEFT BORDER ACCENT
  const getCardAccentClass = (status: string) => {
    switch (status?.toUpperCase()) {
      case "PLANNED":
      case "SCHEDULED":
        return "border-l-[#4F83C4]";
      case "IN_PROGRESS":
        return "border-l-[#C98648]";
      case "COMPLETED":
        return "border-l-[#34765E]";
      case "CANCELLED":
        return "border-l-[#C2594E]";
      case "SKIPPED":
        return "border-l-[#8A94A0]";
      default:
        return "border-l-[#6B8771]";
    }
  };

  // CLEAR FILTERS
  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
  };

  // LOADING
  if (loading) {
    return (
      <div className="flex min-h-[500px] items-center justify-center bg-[#F8F6F0]/60 px-6">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#DCE5D5] border-t-[#1F3D2E]" />

          <p className="mt-4 text-sm font-medium text-[#173D2D]">
            Loading therapy sessions...
          </p>

          <p className="mt-1 text-xs text-[#766F63]">
            Fetching your scheduled treatments
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-5 bg-[#F8F6F0]/60 px-6 py-5 lg:px-8">
      {/* HEADER */}
      <div className="flex flex-col gap-4 px-1 sm:flex-row sm:items-center sm:justify-between">
        <DoctorPageHeading
          title="Therapy Sessions"
          subtitle="Manage your patients, treatment plans and care sessions."
        />

        <div className="inline-flex w-fit rounded-xl border border-[#DCE2D4] bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setViewMode("LIST")}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${viewMode === "LIST"
                ? "bg-[#1F3D2E] text-white shadow-xs"
                : "text-[#5C665B] hover:bg-[#F3F6EF] hover:text-[#1F3D2E]"
              }`}
          >
            <UsersRound className="h-4 w-4" />
            List
          </button>

          <button
            type="button"
            onClick={() => setViewMode("CALENDAR")}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${viewMode === "CALENDAR"
                ? "bg-[#1F3D2E] text-white shadow-xs"
                : "text-[#5C665B] hover:bg-[#F3F6EF] hover:text-[#1F3D2E]"
              }`}
          >
            <CalendarDays className="h-4 w-4" />
            Calendar
          </button>
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Sessions */}
        <div className="flex h-full flex-col justify-between rounded-2xl border border-[#D8E1D1] bg-[#F2F6EE] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#BFD0B5] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#3C5B46] sm:text-[13px]">
                Total Sessions
              </p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#173D2D] tabular-nums sm:text-[26px]">
                {totalSessions}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D1DEC8] bg-[#E5ECDF] text-[#1F3D2E]">
              <CalendarDays className="h-[18px] w-[18px]" />
            </div>
          </div>
          <p className="mt-2 text-xs text-[#6B7468]">
            All therapy sessions
          </p>
        </div>

        {/* Scheduled */}
        <div className="flex h-full flex-col justify-between rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#BFCFDF] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#365F91] sm:text-[13px]">
                Scheduled
              </p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#173D2D] tabular-nums sm:text-[26px]">
                {scheduledSessions}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CADAEF] bg-[#DCE8F5] text-[#365F91]">
              <Clock3 className="h-[18px] w-[18px]" />
            </div>
          </div>
          <p className="mt-2 text-xs text-[#547196]">
            Upcoming treatment
          </p>
        </div>

        {/* In Progress */}
        <div className="flex h-full flex-col justify-between rounded-2xl border border-[#EEDCCB] bg-[#FBF1E8] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#E2C8AF] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#A46A4C] sm:text-[13px]">
                In Progress
              </p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#173D2D] tabular-nums sm:text-[26px]">
                {inProgressSessions}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8CEB6] bg-[#F3E2D2] text-[#A46A4C]">
              <Clock3 className="h-[18px] w-[18px]" />
            </div>
          </div>
          <p className="mt-2 text-xs text-[#8D684F]">
            Currently underway
          </p>
        </div>

        {/* Completed */}
        <div className="flex h-full flex-col justify-between rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#B6D7C7] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#34765E] sm:text-[13px]">
                Completed
              </p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#173D2D] tabular-nums sm:text-[26px]">
                {completedSessions}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C4DFD2] bg-[#DCECE3] text-[#34765E]">
              <CheckCircle2 className="h-[18px] w-[18px]" />
            </div>
          </div>
          <p className="mt-2 text-xs text-[#4D7A67]">
            Finished treatments
          </p>
        </div>
      </div>

      {/* SEARCH + FILTERS */}
      <div className="rounded-2xl border border-[#DCE2D4] bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8771]" />

            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search patient, therapy, therapist or room..."
              className="h-10 w-full rounded-xl border border-[#D8DDD0] bg-white pl-10 pr-10 text-sm text-[#173D2D] outline-none transition placeholder:text-[#8E9588] hover:border-[#B8C4B4] focus:border-[#6B8771] focus:ring-2 focus:ring-[#6B8771]/20"
            />

            {searchTerm.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#766F63] transition hover:bg-[#F1F4EC] hover:text-[#1F3D2E]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* STATUS FILTERS */}
          <div className="flex shrink-0 flex-wrap gap-1.5">
            {(
              [
                ["ALL", "All"],
                ["SCHEDULED", "Scheduled"],
                ["IN_PROGRESS", "In Progress"],
                ["COMPLETED", "Completed"],
                ["CANCELLED", "Cancelled"],
                ["SKIPPED", "Skipped"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setStatusFilter(value)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition sm:text-[13px] ${statusFilter === value
                    ? "border-[#1F3D2E] bg-[#1F3D2E] text-white shadow-2xs"
                    : "border-[#DCE2D4] bg-[#F8F6F0]/70 text-[#4F5B4E] hover:border-[#B6C5B0] hover:bg-[#EEF3EA] hover:text-[#1F3D2E]"
                  }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* RESULT COUNT */}
        <div className="mt-3.5 flex items-center justify-between border-t border-[#ECEFE6] pt-3">
          <p className="text-xs text-[#766F63]">
            Showing{" "}
            <span className="font-semibold text-[#173D2D]">
              {filteredSessions.length}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-[#173D2D]">
              {sessions.length}
            </span>{" "}
            sessions
          </p>

          {(searchTerm || statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-[#1F3D2E] transition hover:text-[#A46A4C]"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* ERROR */}
      {error && (
        <div className="rounded-2xl border border-[#E6C7C1] bg-[#FDF0ED] px-5 py-4 shadow-2xs">
          <p className="text-sm font-medium text-[#914D43]">
            {error}
          </p>
        </div>
      )}

      {/* EMPTY STATE */}
      {!error && filteredSessions.length === 0 && (
        <div className="rounded-2xl border border-[#DCE2D4] bg-white px-6 py-14 text-center shadow-sm">
          <div className="mx-auto flex h-13 w-13 items-center justify-center rounded-2xl bg-[#EAF3EF] text-[#34765E]">
            <CalendarDays className="h-6 w-6" />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-[#173D2D]">
            {searchTerm || statusFilter !== "ALL"
              ? "No matching sessions"
              : "No therapy sessions yet"}
          </h2>

          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-[#766F63]">
            {searchTerm || statusFilter !== "ALL"
              ? "Try a different search term or clear the filters to view all sessions."
              : "Scheduled therapy sessions will appear here once treatments are scheduled for your patients."}
          </p>

          {(searchTerm || statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-xl bg-[#1F3D2E] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#294C3A]"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
      {/* CALENDAR VIEW */}
      {!error && viewMode === "CALENDAR" && (
        <section className="rounded-2xl border border-[#DCE2D4] bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[#173D2D]">
                Treatment Calendar
              </h2>
              <p className="mt-0.5 text-sm text-[#766F63]">
                Select a date to view its scheduled therapy sessions.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const today = new Date();
                  setCalendarMonth(
                    new Date(today.getFullYear(), today.getMonth(), 1)
                  );
                  setSelectedDate(toDateKey(today));
                }}
                className="rounded-xl border border-[#CFE0D4] bg-[#F8F6F0] px-3 py-1.5 text-xs font-semibold text-[#1F3D2E] transition hover:border-[#8EAF95] hover:bg-[#EAF3EF]"
              >
                Today
              </button>

              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setCalendarMonth(
                    (current) =>
                      new Date(
                        current.getFullYear(),
                        current.getMonth() - 1,
                        1
                      )
                  )
                }
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#DCE2D4] bg-white text-[#4F5B4E] transition hover:border-[#8EAF95] hover:bg-[#F3F6EF] hover:text-[#1F3D2E]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <h3 className="min-w-[140px] text-center text-sm font-semibold text-[#173D2D] sm:text-base">
                {calendarMonth.toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                })}
              </h3>

              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setCalendarMonth(
                    (current) =>
                      new Date(
                        current.getFullYear(),
                        current.getMonth() + 1,
                        1
                      )
                  )
                }
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#DCE2D4] bg-white text-[#4F5B4E] transition hover:border-[#8EAF95] hover:bg-[#F3F6EF] hover:text-[#1F3D2E]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* STATUS LEGEND */}
          <div className="mb-4 flex flex-wrap gap-x-4 gap-y-2">
            {[
              ["bg-[#3B73B9]", "Scheduled"],
              ["bg-[#C97B35]", "In Progress"],
              ["bg-[#2F7D5D]", "Completed"],
              ["bg-[#C44D40]", "Cancelled"],
            ].map(([dot, label]) => (
              <span
                key={label}
                className="inline-flex items-center gap-2 text-xs text-[#6B7468]"
              >
                <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
                {label}
              </span>
            ))}
          </div>

          {/* MONTHLY CALENDAR */}
          <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-[#DCE2D4]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
              (day) => (
                <div
                  key={day}
                  className="border-b border-r border-[#E4E8DE] bg-[#F8F6F0] px-1 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[#6B7468] last:border-r-0 sm:py-2.5 sm:text-xs"
                >
                  {day}
                </div>
              )
            )}

            {calendarDays.map((day) => {
              const dateKey = toDateKey(day);
              const daySessions = sessionsByDate[dateKey] ?? [];
              const isCurrentMonth =
                day.getMonth() === calendarMonth.getMonth();
              const isSelected = dateKey === selectedDate;
              const isToday = dateKey === todayKey;

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedDate(dateKey)}
                  aria-pressed={isSelected}
                  className={`min-h-[76px] border-b border-r border-[#ECEFE6] p-1.5 text-left transition sm:min-h-[110px] sm:p-2 ${isSelected
                      ? "bg-[#EAF3EF] ring-2 ring-inset ring-[#6B8771]"
                      : "bg-white hover:bg-[#F7FAF5]"
                    } ${!isCurrentMonth ? "opacity-45" : ""}`}
                >
                  <span
                    className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold ${isToday
                        ? "bg-[#1F3D2E] text-white"
                        : isSelected
                          ? "text-[#1F3D2E]"
                          : "text-[#374338]"
                      }`}
                  >
                    {day.getDate()}
                  </span>

                  <div className="mt-1 space-y-1">
                    {daySessions.slice(0, 2).map((session) => (
                      <div
                        key={session.id}
                        className={`hidden truncate rounded px-1.5 py-0.5 text-[10px] font-medium sm:block ${getStatusClasses(
                          session.status
                        )}`}
                      >
                        {formatTime(session.startTime)} ·{" "}
                        {session.therapyName}
                      </div>
                    ))}

                    {daySessions.slice(0, 3).map((session) => (
                      <span
                        key={`dot-${session.id}`}
                        className={`mx-0.5 inline-block h-1.5 w-1.5 rounded-full sm:hidden ${getStatusDot(
                          session.status
                        )}`}
                      />
                    ))}

                    {daySessions.length > 2 && (
                      <p className="hidden text-[10px] font-medium text-[#766F63] sm:block">
                        +{daySessions.length - 2} more
                      </p>
                    )}

                    {daySessions.length > 0 && (
                      <p className="hidden text-[10px] text-[#8E9588] sm:block">
                        {daySessions.length}{" "}
                        {daySessions.length === 1 ? "session" : "sessions"}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* SELECTED DATE SESSIONS */}
          <div className="mt-6 border-t border-[#ECEFE6] pt-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[#173D2D]">
                  Sessions for{" "}
                  {parseLocalDate(selectedDate)?.toLocaleDateString(
                    "en-IN",
                    {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    }
                  ) ?? selectedDate}
                </h3>

                <p className="mt-0.5 text-xs text-[#766F63]">
                  {selectedDateSessions.length}{" "}
                  {selectedDateSessions.length === 1
                    ? "session"
                    : "sessions"}{" "}
                  on this date
                </p>
              </div>

              {selectedDate === todayKey && (
                <span className="rounded-full border border-[#CFE4D9] bg-[#EAF3EF] px-3 py-1 text-xs font-semibold text-[#1F3D2E]">
                  Today
                </span>
              )}
            </div>

            {selectedDateSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D6DDD0] bg-[#FAF9F4] px-4 py-9 text-center">
                <CalendarDays className="mx-auto h-7 w-7 text-[#9AA396]" />
                <p className="mt-2 text-sm font-medium text-[#173D2D]">
                  No sessions on this date
                </p>
                <p className="mt-1 text-xs text-[#766F63]">
                  Choose another date or adjust your search and status
                  filters.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDateSessions.map((session) => {
                  const patient = getPatient(session.patientId);
                  const therapist = getTherapist(session.therapistId);
                  const room = getRoom(session.roomId);

                  return (
                    <article
                      key={session.id}
                      className={`rounded-2xl border border-[#DCE2D4] border-l-4 bg-white p-4 shadow-xs transition hover:border-[#B8CBB8] hover:shadow-sm ${getCardAccentClass(
                        session.status
                      )}`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h4 className="text-base font-semibold text-[#173D2D] sm:text-lg">
                              {session.therapyName}
                            </h4>

                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusClasses(
                                session.status
                              )}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${getStatusDot(
                                  session.status
                                )}`}
                              />
                              {getDisplayStatus(session.status)}
                            </span>
                          </div>

                          <p className="mt-1.5 flex items-center gap-2 text-sm text-[#4F5B4E]">
                            <UserRound className="h-4 w-4 text-[#6B8771]" />
                            <span className="font-medium text-[#173D2D]">
                              {patient?.fullName ?? "Unknown Patient"}
                            </span>
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 rounded-xl border border-[#DCE5D5] bg-[#F8F6F0] px-3 py-2 text-xs font-semibold text-[#1F3D2E] sm:text-sm">
                          <Clock3 className="h-4 w-4 text-[#1F3D2E]" />
                          {formatTime(session.startTime)} –{" "}
                          {formatTime(session.endTime)}
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[#EAE8DE] bg-[#FAF9F4] p-3 text-xs text-[#4F5B4E] sm:grid-cols-3">
                        <p>
                          <span className="font-semibold text-[#6B7468]">
                            Duration:
                          </span>{" "}
                          {session.plannedDurationMinutes} minutes
                        </p>

                        <p>
                          <span className="font-semibold text-[#6B7468]">
                            Therapist:
                          </span>{" "}
                          {therapist?.fullName ?? "Not assigned"}
                        </p>

                        <p>
                          <span className="font-semibold text-[#6B7468]">
                            Room:
                          </span>{" "}
                          {room?.roomNumber ?? "Not assigned"}
                          {room?.name ? ` · ${room.name}` : ""}
                        </p>
                      </div>

                      {session.notes && (
                        <div className="mt-3 rounded-xl border border-[#E5DEC9] bg-[#F8F6F0]/80 px-3.5 py-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A46A4C]">
                            Session Notes
                          </p>
                          <p className="mt-1 text-xs leading-5 text-[#4E574E]">
                            {session.notes}
                          </p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* SESSION LIST */}
      {!error && viewMode === "LIST" && groupedSessions.length > 0 && (
        <div className="space-y-6">
          {groupedSessions.map(([date, dateSessions]) => (
            <section key={date}>
              {/* DATE HEADING */}
              <div className="mb-3 flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4DFCD] bg-[#EAF2E6] text-[#1F3D2E]">
                  <CalendarDays className="h-4 w-4" />
                </div>

                <div>
                  <h2 className="text-base font-semibold tracking-tight text-[#173D2D]">
                    {formatDate(date)}
                  </h2>

                  <p className="text-xs font-medium text-[#766F63]">
                    {dateSessions.length}{" "}
                    {dateSessions.length === 1
                      ? "session"
                      : "sessions"}
                  </p>
                </div>
              </div>

              {/* SESSIONS */}
              <div className="space-y-3">
                {dateSessions.map((session) => {
                  const patient = getPatient(session.patientId);
                  const therapist = getTherapist(session.therapistId);
                  const room = getRoom(session.roomId);

                  return (
                    <div
                      key={session.id}
                      className={`rounded-2xl border border-[#DCE2D4] border-l-4 bg-white p-4 shadow-sm transition hover:border-[#B8CBB8] hover:shadow-md sm:p-5 ${getCardAccentClass(
                        session.status
                      )}`}
                    >
                      {/* SESSION HEADER */}
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="text-lg font-semibold leading-snug text-[#173D2D] sm:text-[19px]">
                              {session.therapyName}
                            </h3>

                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusClasses(
                                session.status
                              )}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${getStatusDot(
                                  session.status
                                )}`}
                              />

                              {getDisplayStatus(session.status)}
                            </span>
                          </div>

                          {/* PATIENT */}
                          <div className="mt-2 flex items-center gap-2 text-sm text-[#4F5B4E]">
                            <UserRound className="h-4 w-4 shrink-0 text-[#6B8771]" />

                            <span className="font-medium text-[#173D2D]">
                              {patient?.fullName ?? "Unknown Patient"}
                            </span>
                          </div>
                        </div>

                        {/* TIME */}
                        <div className="flex w-fit shrink-0 items-center gap-2.5 rounded-xl border border-[#DCE5D5] bg-[#F8F6F0] px-3.5 py-2">
                          <Clock3 className="h-4 w-4 text-[#1F3D2E]" />

                          <div>
                            <p className="text-sm font-semibold text-[#173D2D]">
                              {formatTime(session.startTime)}
                            </p>

                            <p className="text-[11px] text-[#6B7468]">
                              to {formatTime(session.endTime)}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="my-3.5 h-px bg-[#ECEFE6]" />

                      {/* SESSION DETAILS */}
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                        {/* TREATMENT DAY */}
                        <div className="rounded-xl border border-[#EAE8DE] bg-[#FAF9F4] px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <CalendarDays className="h-3.5 w-3.5 text-[#6B8771]" />
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7468]">
                              Treatment Day
                            </p>
                          </div>

                          <p className="mt-1 text-sm font-semibold text-[#173D2D]">
                            Day {session.dayNumber}
                          </p>
                        </div>

                        {/* DURATION */}
                        <div className="rounded-xl border border-[#EAE8DE] bg-[#FAF9F4] px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <Clock3 className="h-3.5 w-3.5 text-[#A46A4C]" />
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7468]">
                              Duration
                            </p>
                          </div>

                          <p className="mt-1 text-sm font-semibold text-[#173D2D]">
                            {session.plannedDurationMinutes} minutes
                          </p>
                        </div>

                        {/* THERAPIST */}
                        <div className="rounded-xl border border-[#EAE8DE] bg-[#FAF9F4] px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <UsersRound className="h-3.5 w-3.5 text-[#1F3D2E]" />

                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7468]">
                              Therapist
                            </p>
                          </div>

                          <p className="mt-1 truncate text-sm font-semibold text-[#173D2D]">
                            {therapist?.fullName ?? "Not assigned"}
                          </p>

                          {therapist?.therapistType && (
                            <p className="mt-0.5 truncate text-xs text-[#766F63]">
                              {therapist.therapistType}
                            </p>
                          )}
                        </div>

                        {/* ROOM */}
                        <div className="rounded-xl border border-[#EAE8DE] bg-[#FAF9F4] px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <DoorOpen className="h-3.5 w-3.5 text-[#A46A4C]" />

                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7468]">
                              Room
                            </p>
                          </div>

                          <p className="mt-1 truncate text-sm font-semibold text-[#173D2D]">
                            {room?.roomNumber ?? "Not assigned"}
                          </p>

                          {room?.name && (
                            <p className="mt-0.5 truncate text-xs text-[#766F63]">
                              {room.name}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* SESSION NOTES */}
                      {session.notes && (
                        <div className="mt-3 rounded-xl border border-[#E5DEC9] bg-[#F8F6F0]/80 px-3.5 py-2.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A46A4C]">
                            Session Notes
                          </p>

                          <p className="mt-1 text-xs leading-5 text-[#4E574E] sm:text-sm">
                            {session.notes}
                          </p>
                        </div>
                      )}

                      {/* FOOTER */}
                      <div className="mt-3 flex items-center justify-between border-t border-[#ECEFE6] pt-2.5">
                        <p className="text-[11px] text-[#888E84]">
                          Sequence {session.sequenceOrder}
                        </p>

                        <p className="text-[11px] text-[#888E84]">
                          Session ID: {session.id.slice(-8)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

export default DoctorTherapySessionsPage;


