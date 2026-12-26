import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  HeartPulse,
  Loader2,
  MapPin,
  Search,
  UserRound,
  XCircle,
} from "lucide-react";

import apiClient from "../../services/api/client";

import {
  getMyTherapistProfile,
  getSessionsByTherapist,
} from "../../services/therapist/therapistService";

import type {
  TherapySession,
  TherapySessionStatus,
} from "../../services/therapist/therapistService";

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

interface AssignedPatient {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  age: number | null;
  gender: string | null;
  address: string | null;
  medicalHistory: string | null;
}

/*
 * Room details returned by:
 * GET /api/rooms/{roomId}
 */
interface RoomSummary {
  id: string;
  roomNumber: string;
}

function formatStatus(status: TherapySessionStatus) {
  switch (status) {
    case "PLANNED":
      return "Planned";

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
      return status;
  }
}

function formatTime(time: string | null) {
  if (!time) {
    return "Time not set";
  }

  const [hours, minutes] = time.split(":").map(Number);

  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return time;
  }

  const date = new Date();

  date.setHours(hours, minutes, 0, 0);

  return date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDate(date: string) {
  const parsed = new Date(`${date}T00:00:00`);

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getTodayString() {
  const today = new Date();

  const year = today.getFullYear();

  const month = String(today.getMonth() + 1).padStart(2, "0");

  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getStatusClasses(status: TherapySessionStatus) {
  switch (status) {
    case "COMPLETED":
      return "border-[#D7E9DC] bg-[#EAF5ED] text-[#2F7048]";

    case "CANCELLED":
      return "border-[#EBD8D8] bg-[#FAEEEE] text-[#9A4545]";

    case "SKIPPED":
      return "border-[#E3E0E0] bg-[#F3F1F1] text-[#6F6B6B]";

    case "IN_PROGRESS":
      return "border-[#DCE8EE] bg-[#EEF5F8] text-[#315D73]";

    case "SCHEDULED":
      return "border-[#DCE9DF] bg-[#EEF5EF] text-[#356B4B]";

    case "PLANNED":
      return "border-[#E8E2D4] bg-[#F7F4EC] text-[#8A6A32]";

    default:
      return "border-[#E5E5E5] bg-white text-[#4B5563]";
  }
}

function getStatusIcon(status: TherapySessionStatus) {
  switch (status) {
    case "COMPLETED":
      return <CheckCircle2 size={15} />;

    case "CANCELLED":
      return <XCircle size={15} />;

    case "IN_PROGRESS":
      return <HeartPulse size={15} />;

    default:
      return <Clock3 size={15} />;
  }
}

function TherapistSessionHistoryPage() {
  const [sessions, setSessions] = useState<TherapySession[]>([]);

  const [patients, setPatients] = useState<AssignedPatient[]>([]);

  /*
   * Room details:
   *
   * roomId -> roomNumber
   */
  const [rooms, setRooms] = useState<RoomSummary[]>([]);

  const [therapistName, setTherapistName] = useState(
    localStorage.getItem("userFullName") || "Therapist"
  );

  const [searchTerm, setSearchTerm] = useState("");

  const [selectedStatus, setSelectedStatus] = useState<
    "ALL" | "COMPLETED" | "CANCELLED" | "SKIPPED"
  >("ALL");

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const today = getTodayString();

  /*
   * ============================================================
   * PATIENT MAP
   * ============================================================
   */

  const patientMap = useMemo(() => {
    const map = new Map<string, AssignedPatient>();

    patients.forEach((patient) => {
      map.set(patient.id, patient);
    });

    return map;
  }, [patients]);

  /*
   * ============================================================
   * ROOM MAP
   * ============================================================
   *
   * Converts:
   *
   * roomId -> Room object
   *
   * Example:
   *
   * "6a7..." -> {
   *   id: "6a7...",
   *   roomNumber: "Room 101"
   * }
   */

  const roomMap = useMemo(() => {
    const map = new Map<string, RoomSummary>();

    rooms.forEach((room) => {
      map.set(room.id, room);
    });

    return map;
  }, [rooms]);

  /*
   * ============================================================
   * HISTORY SESSIONS
   * ============================================================
   *
   * History contains:
   *
   * 1. Sessions whose date has already passed
   * 2. Completed sessions
   * 3. Cancelled sessions
   * 4. Skipped sessions
   */

  const historySessions = useMemo(() => {
    return sessions
      .filter((session) => {
        const isPastDate = session.sessionDate < today;

        const isClosedStatus =
          session.status === "COMPLETED" ||
          session.status === "CANCELLED" ||
          session.status === "SKIPPED";

        return isPastDate || isClosedStatus;
      })
      .sort((a, b) => {
        const dateCompare = b.sessionDate.localeCompare(a.sessionDate);

        if (dateCompare !== 0) {
          return dateCompare;
        }

        const timeA = a.startTime || "00:00:00";

        const timeB = b.startTime || "00:00:00";

        return timeB.localeCompare(timeA);
      });
  }, [sessions, today]);

  /*
   * ============================================================
   * SEARCH
   * ============================================================
   */

  const filteredSessions = useMemo(() => {
    const statusFiltered =
      selectedStatus === "ALL"
        ? historySessions
        : historySessions.filter(
            (session) => session.status === selectedStatus
          );

    const query = searchTerm.trim().toLowerCase();

    if (!query) {
      return statusFiltered;
    }

    return statusFiltered.filter((session) => {
      const patient = patientMap.get(session.patientId);

      return (
        session.therapyName.toLowerCase().includes(query) ||
        formatStatus(session.status).toLowerCase().includes(query) ||
        patient?.fullName?.toLowerCase().includes(query) ||
        patient?.email?.toLowerCase().includes(query) ||
        patient?.phone?.toLowerCase().includes(query)
      );
    });
  }, [historySessions, patientMap, searchTerm, selectedStatus]);

  /*
   * ============================================================
   * COUNTS
   * ============================================================
   */

  const completedCount = useMemo(() => {
    return historySessions.filter(
      (session) => session.status === "COMPLETED"
    ).length;
  }, [historySessions]);

  const cancelledCount = useMemo(() => {
    return historySessions.filter(
      (session) => session.status === "CANCELLED"
    ).length;
  }, [historySessions]);

  const skippedCount = useMemo(() => {
    return historySessions.filter(
      (session) => session.status === "SKIPPED"
    ).length;
  }, [historySessions]);

  /*
   * ============================================================
   * LOAD DATA
   * ============================================================
   */

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      /*
       * 1. Get logged-in therapist
       */
      const therapist = await getMyTherapistProfile();

      setTherapistName(therapist.fullName);

      /*
       * 2. Get this therapist's sessions
       */
      const therapistSessions =
        await getSessionsByTherapist(therapist.id);

      setSessions(therapistSessions);

      /*
       * ========================================================
       * 3. Get patient details
       * ========================================================
       *
       * This is supplementary.
       *
       * If the therapist-scoped patient endpoint is unavailable,
       * the session history itself will still work.
       */

      try {
        const patientResponse = await apiClient.get<
          ApiResponse<AssignedPatient[]>
        >("/therapists/me/patients");

        setPatients(patientResponse.data.data);
      } catch (patientError) {
        console.error(
          "Failed to load assigned patients:",
          patientError
        );

        setPatients([]);
      }

      /*
       * ========================================================
       * 4. GET ROOM DETAILS
       * ========================================================
       *
       * Sessions only contain:
       *
       * roomId
       *
       * We need the Room document to get:
       *
       * roomNumber
       *
       * So we:
       *
       * session
       *    ↓
       * roomId
       *    ↓
       * GET /rooms/{roomId}
       *    ↓
       * roomNumber
       */

      const roomIds = Array.from(
        new Set(
          therapistSessions
            .map((session) => session.roomId)
            .filter(
              (roomId): roomId is string =>
                Boolean(roomId)
            )
        )
      );

      /*
       * Fetch every unique room only once.
       */
      const roomResponses = await Promise.all(
        roomIds.map(async (roomId) => {
          try {
            const response = await apiClient.get<
              ApiResponse<RoomSummary>
            >(`/rooms/${roomId}`);

            return response.data.data;
          } catch (roomError) {
            console.error(
              `Failed to load room ${roomId}:`,
              roomError
            );

            return null;
          }
        })
      );

      /*
       * Remove failed room requests.
       */
      setRooms(
        roomResponses.filter(
          (room): room is RoomSummary =>
            room !== null
        )
      );
    } catch (err) {
      console.error(
        "Failed to load therapist session history:",
        err
      );

      setError(
        "Unable to load your session history."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  /*
   * ============================================================
   * INITIAL LOAD
   * ============================================================
   */

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="min-h-full bg-[#F7F6F0] px-5 py-7 sm:px-6 lg:px-9">
      <div className="mx-auto max-w-[1400px] space-y-8">

        {/* =====================================================
            PAGE HEADER
            ===================================================== */}

        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9A7337]">
            Therapy Care
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-[#173F31] sm:text-4xl">
            Session History
          </h1>

          <p className="max-w-2xl text-sm leading-relaxed text-[#72796F]">
            Review your completed and past therapy sessions.
          </p>
        </section>

        {/* =====================================================
            HISTORY / THERAPIST CARD
            ===================================================== */}

        <section className="flex flex-col gap-4 rounded-2xl border border-[#D5E1CE] bg-[#EEF3EA] px-6 py-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#C8D8C1] bg-[#DFEAD9] text-[#3E7055]">
              <CalendarDays size={21} />
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#5D755A]">
                History
              </p>

              <p className="mt-1 text-sm font-semibold text-[#173F31] sm:text-base">
                Previous therapy sessions
              </p>
            </div>
          </div>

          <div className="border-t border-[#DAE4D4] pt-3 sm:border-t-0 sm:pt-0 sm:text-right">
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#5D755A]">
              Therapist
            </p>

            <p className="mt-1 text-sm font-semibold text-[#173F31]">
              {therapistName}
            </p>
          </div>
        </section>

        {/* =====================================================
            ERROR
            ===================================================== */}

        {error && (
          <div className="rounded-2xl border border-[#E8CFCF] bg-[#FFF5F5] px-5 py-4 text-sm font-medium text-[#934848] shadow-xs">
            {error}
          </div>
        )}

        {/* =====================================================
            SUMMARY
            ===================================================== */}

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              key: "ALL" as const,
              label: "Total History",
              count: historySessions.length,
              description: "Previous sessions",
              icon: <CalendarDays size={20} />,
              baseClasses:
                "border-[#D5E1F0] bg-[#EAF1F8] hover:border-[#B6CBE4] hover:bg-[#E3ECF6] focus-visible:ring-[#365F91]",
              activeClasses:
                "border-[#365F91] bg-[#EAF1F8] ring-2 ring-[#365F91]/25 shadow-md",
              accentText: "text-[#365F91]",
              descText: "text-[#4E6D94]",
              iconBox: "bg-[#D9E6F3] text-[#365F91]",
              badgeBox: "bg-[#D9E6F3] text-[#365F91]",
            },
            {
              key: "COMPLETED" as const,
              label: "Completed",
              count: completedCount,
              description: "Successfully completed",
              icon: <CheckCircle2 size={20} />,
              baseClasses:
                "border-[#CFE4D9] bg-[#EAF3EF] hover:border-[#AECFC0] hover:bg-[#E2EFE9] focus-visible:ring-[#34765E]",
              activeClasses:
                "border-[#34765E] bg-[#EAF3EF] ring-2 ring-[#34765E]/25 shadow-md",
              accentText: "text-[#34765E]",
              descText: "text-[#4A7565]",
              iconBox: "bg-[#DCECE4] text-[#34765E]",
              badgeBox: "bg-[#DCECE4] text-[#34765E]",
            },
            {
              key: "CANCELLED" as const,
              label: "Cancelled",
              count: cancelledCount,
              description: "Cancelled sessions",
              icon: <XCircle size={20} />,
              baseClasses:
                "border-[#EBD8D8] bg-[#FAEEEE] hover:border-[#DBB8B8] hover:bg-[#F7E5E5] focus-visible:ring-[#9A5145]",
              activeClasses:
                "border-[#9A5145] bg-[#FAEEEE] ring-2 ring-[#9A5145]/25 shadow-md",
              accentText: "text-[#9A5145]",
              descText: "text-[#7F4A42]",
              iconBox: "bg-[#F2DFDF] text-[#9A5145]",
              badgeBox: "bg-[#F2DFDF] text-[#9A5145]",
            },
            {
              key: "SKIPPED" as const,
              label: "Skipped",
              count: skippedCount,
              description: "Skipped sessions",
              icon: <Clock3 size={20} />,
              baseClasses:
                "border-[#DED6ED] bg-[#F0EDF7] hover:border-[#C3B5DF] hover:bg-[#EAE5F5] focus-visible:ring-[#76649A]",
              activeClasses:
                "border-[#76649A] bg-[#F0EDF7] ring-2 ring-[#76649A]/25 shadow-md",
              accentText: "text-[#76649A]",
              descText: "text-[#6E6089]",
              iconBox: "bg-[#E4DDF1] text-[#76649A]",
              badgeBox: "bg-[#E4DDF1] text-[#76649A]",
            },
          ].map((card) => {
            const isSelected = selectedStatus === card.key;
            return (
              <button
                key={card.key}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedStatus(card.key)}
                className={`flex h-full w-full cursor-pointer flex-col justify-between rounded-2xl border p-6 text-left shadow-sm transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                  isSelected ? card.activeClasses : card.baseClasses
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className={`text-sm font-semibold ${card.accentText}`}>
                      {card.label}
                    </p>

                    <p
                      className={`mt-2.5 text-3xl font-bold tracking-tight ${card.accentText}`}
                    >
                      {card.count}
                    </p>
                  </div>

                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconBox}`}
                  >
                    {card.icon}
                  </div>
                </div>

                <div className="mt-2 flex min-h-[22px] items-center justify-between gap-2">
                  <p className={`text-xs ${card.descText}`}>
                    {card.description}
                  </p>

                  {isSelected && (
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${card.badgeBox}`}
                    >
                      <Check size={11} />
                      Selected
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </section>

        {/* =====================================================
            SEARCH
            ===================================================== */}

        <section className="rounded-2xl border border-[#DCE0D5] bg-white p-5 shadow-sm sm:p-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#5F6D5A]">
            Find a session
          </p>

          <div className="relative">
            <Search
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#6F826C]"
            />

            <input
              type="text"
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
              placeholder="Search by patient, therapy, email, phone or status..."
              className="h-[50px] w-full rounded-xl border border-[#DDDCCF] bg-[#FCFCF9] pl-12 pr-4 text-sm text-[#294F3E] outline-none transition placeholder:text-[#A0A59E] focus:border-[#9BB89F] focus:bg-white focus:ring-2 focus:ring-[#E5EEE6]"
            />
          </div>
        </section>

        {/* =====================================================
            SESSION HISTORY
            ===================================================== */}

        <section className="pt-2">

          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-[#173F31]">
                Previous Sessions
              </h2>

              <p className="mt-1.5 text-sm text-[#777D74]">
                Completed, cancelled and skipped therapy sessions.
              </p>
            </div>

            {!loading && (
              <span className="inline-flex w-fit items-center rounded-full border border-[#DCE2D4] bg-white px-3.5 py-1 text-xs font-medium text-[#556455] shadow-xs">
                {filteredSessions.length}{" "}
                {filteredSessions.length === 1 ? "session" : "sessions"}
              </span>
            )}
          </div>

          {loading ? (
            <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-[#DCE0D5] bg-white shadow-sm">
              <div className="flex items-center gap-3 text-sm font-medium text-[#6F776F]">
                <Loader2
                  size={20}
                  className="animate-spin text-[#3E7055]"
                />

                Loading session history...
              </div>
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="rounded-2xl border border-[#DCE0D5] bg-white px-6 py-16 text-center shadow-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#DCE7D7] bg-[#EDF4EA] text-[#47745A]">
                <CalendarDays size={24} />
              </div>

              <h3 className="mt-5 text-lg font-semibold text-[#244A3A]">
                {selectedStatus !== "ALL"
                  ? `No ${formatStatus(selectedStatus).toLowerCase()} sessions found`
                  : "No session history found"}
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#7B8179]">
                {selectedStatus !== "ALL" && searchTerm.trim()
                  ? `No ${formatStatus(selectedStatus).toLowerCase()} sessions match your current filter and search.`
                  : selectedStatus !== "ALL"
                  ? `No ${formatStatus(selectedStatus).toLowerCase()} sessions found.`
                  : searchTerm.trim()
                  ? "No previous sessions match your search."
                  : "You don't have any previous therapy sessions yet."}
              </p>
            </div>
          ) : (
            <div className="space-y-5">

              {filteredSessions.map((session) => {
                const patient = patientMap.get(
                  session.patientId
                );

                const room = session.roomId
                  ? roomMap.get(session.roomId)
                  : undefined;

                return (
                  <div
                    key={session.id}
                    className="rounded-2xl border border-[#DCE0D5] bg-white p-6 shadow-sm transition duration-200 hover:border-[#C9D2C4] hover:shadow-md md:p-7"
                  >

                    {/* =================================================
                        TOP ROW
                        ================================================= */}

                    <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">

                      <div className="flex min-w-0 items-start gap-4">

                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#DCE7D7] bg-[#EDF4EA] text-[#3E7055]">
                          <HeartPulse size={21} />
                        </div>

                        <div className="min-w-0">

                          <h3 className="text-lg font-semibold text-[#173F31]">
                            {session.therapyName}
                          </h3>

                          <p className="mt-1 text-sm text-[#777D74]">
                            Day {session.dayNumber} · Session{" "}
                            {session.sequenceOrder}
                          </p>

                        </div>
                      </div>

                      {/* STATUS */}

                      <div className="flex flex-col items-start gap-1.5 xl:items-end">

                        <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#8A8E85]">
                          Status
                        </span>

                        <div
                          className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium ${getStatusClasses(
                            session.status
                          )}`}
                        >
                          {getStatusIcon(session.status)}

                          {formatStatus(session.status)}
                        </div>

                      </div>

                    </div>

                    {/* =================================================
                        DETAILS
                        ================================================= */}

                    <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#ECEBE4] pt-5 md:grid-cols-2 xl:grid-cols-4">

                      {/* DATE */}

                      <div className="flex items-start gap-3">

                        <CalendarDays
                          size={17}
                          className="mt-0.5 shrink-0 text-[#96743D]"
                        />

                        <div className="min-w-0">

                          <p className="text-xs font-medium text-[#8B9088]">
                            Date
                          </p>

                          <p className="mt-1 text-sm font-semibold text-[#244A3A]">
                            {formatDate(
                              session.sessionDate
                            )}
                          </p>

                        </div>

                      </div>

                      {/* TIME */}

                      <div className="flex items-start gap-3">

                        <Clock3
                          size={17}
                          className="mt-0.5 shrink-0 text-[#96743D]"
                        />

                        <div className="min-w-0">

                          <p className="text-xs font-medium text-[#8B9088]">
                            Time
                          </p>

                          <p className="mt-1 text-sm font-semibold text-[#244A3A]">
                            {formatTime(
                              session.startTime
                            )}{" "}
                            {session.endTime
                              ? `– ${formatTime(
                                  session.endTime
                                )}`
                              : ""}
                          </p>

                        </div>

                      </div>

                      {/* PATIENT */}

                      <div className="flex min-w-0 items-start gap-3">

                        <UserRound
                          size={17}
                          className="mt-0.5 shrink-0 text-[#96743D]"
                        />

                        <div className="min-w-0 flex-1">

                          <p className="text-xs font-medium text-[#8B9088]">
                            Patient
                          </p>

                          <p className="mt-1 break-words text-sm font-semibold text-[#244A3A]">
                            {patient?.fullName ||
                              "Patient"}
                          </p>

                        </div>

                      </div>

                      {/* ROOM */}

                      <div className="flex min-w-0 items-start gap-3">

                        <MapPin
                          size={17}
                          className="mt-0.5 shrink-0 text-[#96743D]"
                        />

                        <div className="min-w-0 flex-1">

                          <p className="text-xs font-medium text-[#8B9088]">
                            Room
                          </p>

                          <p className="mt-1 break-words text-sm font-semibold text-[#244A3A]">
                            {session.roomId
                              ? room?.roomNumber ||
                                "Room not found"
                              : "Not assigned"}
                          </p>

                        </div>

                      </div>

                    </div>

                    {/* =================================================
                        FOOTER
                        ================================================= */}

                    <div className="mt-5 flex flex-col gap-3 border-t border-[#ECEBE4] pt-4">

                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3E8DB] bg-[#F4F6F0] px-3 py-1.5 text-xs text-[#647065]">
                          Planned duration:
                          <span className="font-semibold text-[#244A3A]">
                            {
                              session.plannedDurationMinutes
                            }{" "}
                            minutes
                          </span>
                        </span>

                        {session.actualDurationMinutes !==
                          null && (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5D5] bg-[#EFF4EC] px-3 py-1.5 text-xs text-[#4D634E]">
                            Actual duration:
                            <span className="font-semibold text-[#244A3A]">
                              {
                                session.actualDurationMinutes
                              }{" "}
                              minutes
                            </span>
                          </span>
                        )}
                      </div>

                      {session.notes && (
                        <div className="rounded-xl border border-[#EAE8DF] bg-[#FAF9F5] px-4 py-3.5 text-sm leading-relaxed text-[#4E463D]">
                          {session.notes}
                        </div>
                      )}

                    </div>

                  </div>
                );
              })}

            </div>
          )}

        </section>

      </div>
    </div>
  );
}

export default TherapistSessionHistoryPage;