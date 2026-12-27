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
  startTime: string | null;
  endTime: string | null;
  plannedDurationMinutes: number;
  actualDurationMinutes: number | null;
  status:
    | "PLANNED"
    | "SCHEDULED"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "CANCELLED"
    | "SKIPPED";
  notes: string | null;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

interface TherapyPlanSummary {
  id: string;
  doctorId: string;
}

interface PersonSummary {
  id: string;
  fullName: string;
}

interface RoomSummary {
  id: string;
  roomNumber: string;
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
  const dateOnly = date.includes("T") ? date.split("T")[0] : date;
  const [year, month, day] = dateOnly.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

function getNormalizedDateKey(dateString?: string | null): string {
  if (!dateString) return "UNKNOWN";
  return dateString.includes("T") ? dateString.split("T")[0] : dateString;
}

function PatientSessionsPage() {
  const [sessions, setSessions] = useState<TherapySession[]>([]);
  const [doctorNames, setDoctorNames] = useState<Record<string, string>>({});
  const [planDoctorIds, setPlanDoctorIds] = useState<Record<string, string>>({});
  const [therapistNames, setTherapistNames] = useState<Record<string, string>>({});
  const [roomNumbers, setRoomNumbers] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const [viewMode, setViewMode] = useState<"LIST" | "CALENDAR">("LIST");
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));

  useEffect(() => {
    const fetchSessions = async () => {
      try {
        setLoading(true);
        setErrorMessage("");

        // 1. Get authenticated patient's own sessions directly via JWT-scoped endpoint
        const sessionsResponse = await apiClient.get<ApiResponse<TherapySession[]>>(
          "/therapy-sessions/my"
        );

        const fetchedSessions = sessionsResponse.data.data || [];
        setSessions(fetchedSessions);

        // 2. Get unique therapy plan IDs
        const therapyPlanIds = [
          ...new Set(
            fetchedSessions
              .map((session) => session.therapyPlanId)
              .filter(Boolean)
          ),
        ];

        // 3. Fetch therapy plans
        const planResponses = await Promise.all(
          therapyPlanIds.map(async (planId) => {
            try {
              const response = await apiClient.get<ApiResponse<TherapyPlanSummary>>(
                `/therapy-plans/${planId}`
              );
              return response.data.data;
            } catch (error) {
              console.error(`Unable to fetch therapy plan ${planId}:`, error);
              return null;
            }
          })
        );

        // 4. Map therapy plan to doctor
        const planDoctorMap: Record<string, string> = {};

        planResponses.forEach((plan) => {
          if (plan?.id && plan.doctorId) {
            planDoctorMap[plan.id] = plan.doctorId;
          }
        });

        setPlanDoctorIds(planDoctorMap);

        // 5. Fetch doctors
        const doctorIds = [...new Set(Object.values(planDoctorMap).filter(Boolean))];

        const doctorResponses = await Promise.all(
          doctorIds.map(async (doctorId) => {
            try {
              const response = await apiClient.get<ApiResponse<PersonSummary>>(
                `/doctors/${doctorId}`
              );
              return response.data.data;
            } catch (error) {
              console.error(`Unable to fetch doctor ${doctorId}:`, error);
              return null;
            }
          })
        );

        const doctorNameMap: Record<string, string> = {};

        doctorResponses.forEach((doctor) => {
          if (doctor?.id && doctor.fullName) {
            doctorNameMap[doctor.id] = doctor.fullName;
          }
        });

        setDoctorNames(doctorNameMap);

        // 6. Fetch therapists
        const therapistIds = [
          ...new Set(
            fetchedSessions
              .map((session) => session.therapistId)
              .filter((id): id is string => Boolean(id))
          ),
        ];

        const therapistResponses = await Promise.all(
          therapistIds.map(async (therapistId) => {
            try {
              const response = await apiClient.get<ApiResponse<PersonSummary>>(
                `/therapists/${therapistId}`
              );
              return response.data.data;
            } catch (error) {
              console.error(`Unable to fetch therapist ${therapistId}:`, error);
              return null;
            }
          })
        );

        const therapistNameMap: Record<string, string> = {};

        therapistResponses.forEach((therapist) => {
          if (therapist?.id && therapist.fullName) {
            therapistNameMap[therapist.id] = therapist.fullName;
          }
        });

        setTherapistNames(therapistNameMap);

        // 7. Fetch rooms
        const roomIds = [
          ...new Set(
            fetchedSessions
              .map((session) => session.roomId)
              .filter((id): id is string => Boolean(id))
          ),
        ];

        const roomResponses = await Promise.all(
          roomIds.map(async (roomId) => {
            try {
              const response = await apiClient.get<ApiResponse<RoomSummary>>(
                `/rooms/${roomId}`
              );
              return response.data.data;
            } catch (error) {
              console.error(`Unable to fetch room ${roomId}:`, error);
              return null;
            }
          })
        );

        const roomNumberMap: Record<string, string> = {};

        roomResponses.forEach((room) => {
          if (room?.id && room.roomNumber) {
            roomNumberMap[room.id] = room.roomNumber;
          }
        });

        setRoomNumbers(roomNumberMap);
      } catch (error: any) {
        console.error("Unable to fetch patient therapy sessions:", error);

        if (error.response?.status === 404) {
          setSessions([]);
        } else {
          setErrorMessage(
            error.response?.data?.message ||
              "Unable to load your therapy sessions."
          );
        }
      } finally {
        setLoading(false);
      }
    };

    fetchSessions();
  }, []);

  const getSessionDate = (dateString: string) => {
    const dateOnly = getNormalizedDateKey(dateString);
    return new Date(`${dateOnly}T00:00:00`);
  };

  // Format date
  const formatDate = (dateString: string) => {
    if (!dateString || dateString === "UNKNOWN") return "Date not available";

    const dateOnly = getNormalizedDateKey(dateString);
    const date = new Date(`${dateOnly}T00:00:00`);

    if (Number.isNaN(date.getTime())) return "Date not available";

    return date.toLocaleDateString("en-IN", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };

  // Format time
  const formatTime = (time: string | null) => {
    if (!time) return null;

    if (time.includes("T")) {
      const date = new Date(time);

      if (Number.isNaN(date.getTime())) return null;

      return date.toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      });
    }

    const [hours, minutes] = time.split(":").map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;

    const date = new Date();
    date.setHours(hours, minutes, 0, 0);

    return date.toLocaleTimeString("en-IN", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const getStatusLabel = (status: TherapySession["status"]) => {
    switch (status) {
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
        return "Planned";
    }
  };

  const getStatusClasses = (status: TherapySession["status"]) => {
    switch (status) {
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

  const getStatusDot = (status: TherapySession["status"]) => {
    switch (status) {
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

  const getCardAccentClass = (status: TherapySession["status"]) => {
    switch (status) {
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

  // SUMMARY COUNTS
  const totalSessions = sessions.length;

  const scheduledSessions = sessions.filter((session) => {
    const status = session.status?.toUpperCase();
    return status === "PLANNED" || status === "SCHEDULED";
  }).length;

  const inProgressSessions = sessions.filter(
    (session) => session.status?.toUpperCase() === "IN_PROGRESS"
  ).length;

  const completedSessions = sessions.filter(
    (session) => session.status?.toUpperCase() === "COMPLETED"
  ).length;

  // FILTERED & SORTED SESSIONS
  const filteredSessions = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return [...sessions]
      .filter((session) => {
        const doctorId = planDoctorIds[session.therapyPlanId];
        const doctorName = (doctorId ? doctorNames[doctorId] : "")?.toLowerCase() ?? "";
        const therapyName = session.therapyName?.toLowerCase() ?? "";
        const therapistName =
          (session.therapistId ? therapistNames[session.therapistId] : "")?.toLowerCase() ?? "";
        const roomNumber =
          (session.roomId ? roomNumbers[session.roomId] : "")?.toLowerCase() ?? "";
        const status = session.status?.toLowerCase() ?? "";
        const notes = session.notes?.toLowerCase() ?? "";

        const matchesSearch =
          search === "" ||
          therapyName.includes(search) ||
          therapistName.includes(search) ||
          roomNumber.includes(search) ||
          doctorName.includes(search) ||
          status.includes(search) ||
          notes.includes(search);

        const normalizedStatus = session.status?.toUpperCase();

        const matchesStatus =
          statusFilter === "ALL" ||
          (statusFilter === "SCHEDULED" &&
            (normalizedStatus === "PLANNED" || normalizedStatus === "SCHEDULED")) ||
          normalizedStatus === statusFilter;

        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => {
        const dateDifference =
          getSessionDate(a.sessionDate).getTime() -
          getSessionDate(b.sessionDate).getTime();

        if (dateDifference !== 0) return dateDifference;

        return a.dayNumber - b.dayNumber || a.sequenceOrder - b.sequenceOrder;
      });
  }, [
    sessions,
    planDoctorIds,
    doctorNames,
    therapistNames,
    roomNumbers,
    searchTerm,
    statusFilter,
  ]);

  // GROUP BY DATE (LIST VIEW)
  const groupedSessions = useMemo(() => {
    const groups: Record<string, TherapySession[]> = {};

    filteredSessions.forEach((session) => {
      const dateKey = getNormalizedDateKey(session.sessionDate);
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(session);
    });

    return Object.entries(groups).sort(([dateA], [dateB]) => {
      if (dateA === "UNKNOWN") return 1;
      if (dateB === "UNKNOWN") return -1;
      return dateA.localeCompare(dateB);
    });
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
      const dateKey = getNormalizedDateKey(session.sessionDate);
      if (!dateKey || dateKey === "UNKNOWN") return;

      if (!grouped[dateKey]) {
        grouped[dateKey] = [];
      }

      grouped[dateKey].push(session);
    });

    return grouped;
  }, [filteredSessions]);

  const selectedDateSessions = sessionsByDate[selectedDate] ?? [];
  const todayKey = toDateKey(new Date());

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
  };

  if (loading) {
    return (
      <div className="flex min-h-[500px] items-center justify-center bg-[#F8F6F0] px-6">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#DCE5D5] border-t-[#1F3D2E]" />

          <p className="mt-4 text-sm font-medium text-[#173D2D]">
            Loading sessions...
          </p>

          <p className="mt-1 text-xs text-[#766F63]">
            Fetching your scheduled treatments
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full w-full space-y-5 bg-[#F8F6F0] px-6 py-5 lg:px-8">
      {/* HEADER */}
      <div className="flex flex-col gap-4 px-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
            YOUR TREATMENT JOURNEY
          </p>

          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[30px]">
            My Sessions
          </h1>

          <p className="mt-1 text-sm text-[#68736C]">
            Track your upcoming treatments, therapy progress and completed sessions.
          </p>
        </div>

        <div className="inline-flex w-fit rounded-xl border border-[#DCE2D4] bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setViewMode("LIST")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              viewMode === "LIST"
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
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              viewMode === "CALENDAR"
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
            Upcoming treatments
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
              placeholder="Search therapy, therapist, room or notes..."
              className="h-10 w-full rounded-xl border border-[#D8DDD0] bg-white pl-10 pr-10 text-sm text-[#173D2D] outline-none transition placeholder:text-[#8E9588] hover:border-[#B8C4B4] focus:border-[#6B8771] focus:ring-2 focus:ring-[#6B8771]/20"
            />

            {searchTerm.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[#766F63] transition hover:bg-[#F1F4EC] hover:text-[#1F3D2E]"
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
                className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-medium transition sm:text-[13px] ${
                  statusFilter === value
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
              className="cursor-pointer text-xs font-semibold text-[#1F3D2E] transition hover:text-[#A46A4C]"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* ERROR */}
      {errorMessage && (
        <div className="rounded-2xl border border-[#E6C7C1] bg-[#FDF0ED] px-5 py-4 shadow-2xs">
          <p className="text-sm font-medium text-[#914D43]">
            {errorMessage}
          </p>
        </div>
      )}

      {/* EMPTY STATE */}
      {!errorMessage && filteredSessions.length === 0 && (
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
              : "Your therapy sessions will appear here once treatments are scheduled for you."}
          </p>

          {(searchTerm || statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 cursor-pointer rounded-xl bg-[#1F3D2E] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#294C3A]"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* CALENDAR VIEW */}
      {!errorMessage && viewMode === "CALENDAR" && (
        <section className="rounded-2xl border border-[#DCE2D4] bg-white p-4 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[#173D2D]">
                Treatment Calendar
              </h2>
              <p className="mt-0.5 text-sm text-[#766F63]">
                Select a date to view your scheduled therapy sessions.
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
                className="cursor-pointer rounded-xl border border-[#CFE0D4] bg-[#F8F6F0] px-3 py-1.5 text-xs font-semibold text-[#1F3D2E] transition hover:border-[#8EAF95] hover:bg-[#EAF3EF]"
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
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#DCE2D4] bg-white text-[#4F5B4E] transition hover:border-[#8EAF95] hover:bg-[#F3F6EF] hover:text-[#1F3D2E]"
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
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#DCE2D4] bg-white text-[#4F5B4E] transition hover:border-[#8EAF95] hover:bg-[#F3F6EF] hover:text-[#1F3D2E]"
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
              ["bg-[#7B8694]", "Skipped"],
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
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div
                key={day}
                className="border-b border-r border-[#E4E8DE] bg-[#F8F6F0] px-1 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[#6B7468] last:border-r-0 sm:py-2.5 sm:text-xs"
              >
                {day}
              </div>
            ))}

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
                  className={`min-h-[76px] cursor-pointer border-b border-r border-[#ECEFE6] p-1.5 text-left transition sm:min-h-[110px] sm:p-2 ${
                    isSelected
                      ? "bg-[#EAF3EF] ring-2 ring-inset ring-[#6B8771]"
                      : "bg-white hover:bg-[#F7FAF5]"
                  } ${!isCurrentMonth ? "opacity-45" : ""}`}
                >
                  <span
                    className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold ${
                      isToday
                        ? "bg-[#1F3D2E] text-white"
                        : isSelected
                        ? "text-[#1F3D2E]"
                        : "text-[#374338]"
                    }`}
                  >
                    {day.getDate()}
                  </span>

                  <div className="mt-1 space-y-1">
                    {daySessions.slice(0, 2).map((session) => {
                      const startLabel = formatTime(session.startTime);

                      return (
                        <div
                          key={session.id}
                          className={`hidden truncate rounded px-1.5 py-0.5 text-[10px] font-medium sm:block ${getStatusClasses(
                            session.status
                          )}`}
                        >
                          {startLabel ? `${startLabel} · ` : ""}
                          {session.therapyName}
                        </div>
                      );
                    })}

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
                  {parseLocalDate(selectedDate)?.toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  }) ?? selectedDate}
                </h3>

                <p className="mt-0.5 text-xs text-[#766F63]">
                  {selectedDateSessions.length}{" "}
                  {selectedDateSessions.length === 1 ? "session" : "sessions"}{" "}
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
                  Choose another date or adjust your search and status filters.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDateSessions.map((session) => {
                  const doctorId = planDoctorIds[session.therapyPlanId];
                  const doctorName = doctorId ? doctorNames[doctorId] : null;
                  const therapistName = session.therapistId
                    ? therapistNames[session.therapistId]
                    : null;
                  const roomNumber = session.roomId
                    ? roomNumbers[session.roomId]
                    : null;
                  const formattedStart = formatTime(session.startTime);
                  const formattedEnd = formatTime(session.endTime);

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
                              {getStatusLabel(session.status)}
                            </span>
                          </div>

                          <p className="mt-1.5 flex items-center gap-2 text-sm text-[#4F5B4E]">
                            <UserRound className="h-4 w-4 shrink-0 text-[#6B8771]" />
                            <span className="font-medium text-[#173D2D]">
                              {doctorName ||
                                (doctorId ? "Loading..." : "Not assigned")}
                            </span>
                          </p>
                        </div>

                        <div className="flex w-fit shrink-0 items-center gap-2 rounded-xl border border-[#DCE5D5] bg-[#F8F6F0] px-3 py-2 text-xs font-semibold text-[#1F3D2E] sm:text-sm">
                          <Clock3 className="h-4 w-4 text-[#1F3D2E]" />
                          {formattedStart
                            ? `${formattedStart}${
                                formattedEnd ? ` – ${formattedEnd}` : ""
                              }`
                            : "Not scheduled"}
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-[#EAE8DE] bg-[#FAF9F4] p-3 text-xs text-[#4F5B4E] sm:grid-cols-4">
                        <p>
                          <span className="font-semibold text-[#6B7468]">
                            Treatment Day:
                          </span>{" "}
                          Day {session.dayNumber}
                        </p>

                        <p>
                          <span className="font-semibold text-[#6B7468]">
                            Duration:
                          </span>{" "}
                          {session.plannedDurationMinutes} minutes
                        </p>

                        <p className="truncate">
                          <span className="font-semibold text-[#6B7468]">
                            Therapist:
                          </span>{" "}
                          {therapistName ||
                            (session.therapistId
                              ? "Loading..."
                              : "Not assigned")}
                        </p>

                        <p className="truncate">
                          <span className="font-semibold text-[#6B7468]">
                            Room:
                          </span>{" "}
                          {roomNumber ||
                            (session.roomId ? "Loading..." : "Not assigned")}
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

                      <div className="mt-3 flex items-center justify-between border-t border-[#ECEFE6] pt-2.5">
                        <p className="text-[11px] text-[#888E84]">
                          Sequence {session.sequenceOrder}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* SESSION LIST */}
      {!errorMessage && viewMode === "LIST" && groupedSessions.length > 0 && (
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
                    {dateSessions.length === 1 ? "session" : "sessions"}
                  </p>
                </div>
              </div>

              {/* SESSIONS */}
              <div className="space-y-3">
                {dateSessions.map((session) => {
                  const doctorId = planDoctorIds[session.therapyPlanId];
                  const doctorName = doctorId ? doctorNames[doctorId] : null;
                  const therapistName = session.therapistId
                    ? therapistNames[session.therapistId]
                    : null;
                  const roomNumber = session.roomId
                    ? roomNumbers[session.roomId]
                    : null;
                  const formattedStart = formatTime(session.startTime);
                  const formattedEnd = formatTime(session.endTime);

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
                              {getStatusLabel(session.status)}
                            </span>
                          </div>

                          {/* DOCTOR */}
                          <div className="mt-2 flex items-center gap-2 text-sm text-[#4F5B4E]">
                            <UserRound className="h-4 w-4 shrink-0 text-[#6B8771]" />

                            <span className="text-xs font-medium text-[#766F63]">
                              Doctor:
                            </span>

                            <span className="font-medium text-[#173D2D]">
                              {doctorName ||
                                (doctorId ? "Loading..." : "Not assigned")}
                            </span>
                          </div>
                        </div>

                        {/* TIME */}
                        <div className="flex w-fit shrink-0 items-center gap-2.5 rounded-xl border border-[#DCE5D5] bg-[#F8F6F0] px-3.5 py-2">
                          <Clock3 className="h-4 w-4 text-[#1F3D2E]" />

                          <div>
                            <p className="text-sm font-semibold text-[#173D2D]">
                              {formattedStart || "Not scheduled"}
                            </p>

                            {formattedStart && formattedEnd && (
                              <p className="text-[11px] text-[#6B7468]">
                                to {formattedEnd}
                              </p>
                            )}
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
                            {therapistName ||
                              (session.therapistId
                                ? "Loading..."
                                : "Not assigned")}
                          </p>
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
                            {roomNumber ||
                              (session.roomId ? "Loading..." : "Not assigned")}
                          </p>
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
                          Day {session.dayNumber}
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

export default PatientSessionsPage;
