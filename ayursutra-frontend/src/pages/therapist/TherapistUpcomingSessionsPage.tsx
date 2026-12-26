import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Clock3,
  MapPin,
  UserRound,
  Loader2,
  ClipboardList,
  CheckCircle2,
  Activity,
} from "lucide-react";

import apiClient from "../../services/api/client";
import FloatingTherapyHUD from "../../components/therapist/FloatingTherapyHUD";

import {
  getMyTherapistProfile,
  getSessionsByTherapist,
  updateTherapySession,
} from "../../services/therapist/therapistService";

import type {
  TherapySession,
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

interface RoomResponse {
  id: string;
  roomNumber: string;
}

function TherapistUpcomingSessionsPage() {
  const [sessions, setSessions] = useState<TherapySession[]>([]);
  const [patients, setPatients] = useState<AssignedPatient[]>([]);
  const [roomNumbers, setRoomNumbers] = useState<
    Record<string, string>
  >({});

  const [therapistName, setTherapistName] = useState(
    localStorage.getItem("userFullName") || "Therapist"
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingSessionId, setUpdatingSessionId] =
    useState<string | null>(null);
  const [activeHUD, setActiveHUD] = useState<TherapySession | null>(null);

  // =========================================================
  // TODAY
  // =========================================================

  const today = useMemo(() => {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }, []);

  // =========================================================
  // LOAD DATA
  // =========================================================

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      // -------------------------------------------------------
      // Therapist
      // -------------------------------------------------------

      const therapist = await getMyTherapistProfile();

      setTherapistName(therapist.fullName);

      // -------------------------------------------------------
      // Therapist sessions
      // -------------------------------------------------------

      const therapistSessions =
        await getSessionsByTherapist(therapist.id);

      setSessions(therapistSessions ?? []);

      // -------------------------------------------------------
      // Assigned patients
      // -------------------------------------------------------

      try {
        const patientResponse = await apiClient.get<
          ApiResponse<AssignedPatient[]>
        >("/therapists/me/patients");

        setPatients(patientResponse.data.data ?? []);
      } catch (patientError) {
        console.error(
          "Failed to load assigned patients:",
          patientError
        );

        setPatients([]);
      }

      // -------------------------------------------------------
      // Room details
      // -------------------------------------------------------

      const roomIds = [
        ...new Set(
          (therapistSessions ?? [])
            .map((session) => session.roomId)
            .filter(
              (id): id is string => Boolean(id)
            )
        ),
      ];

      if (roomIds.length > 0) {
        try {
          const roomResponses = await Promise.all(
            roomIds.map(async (roomId) => {
              const response = await apiClient.get<
                ApiResponse<RoomResponse>
              >(`/rooms/${roomId}`);

              return response.data.data;
            })
          );

          const roomNumberMap: Record<string, string> = {};

          roomResponses.forEach((room) => {
            if (room?.id && room.roomNumber) {
              roomNumberMap[room.id] = room.roomNumber;
            }
          });

          setRoomNumbers(roomNumberMap);
        } catch (roomError) {
          console.error(
            "Failed to load room details:",
            roomError
          );

          setRoomNumbers({});
        }
      } else {
        setRoomNumbers({});
      }
    } catch (err) {
      console.error(
        "Failed to load upcoming therapist sessions:",
        err
      );

      setError(
        "Unable to load your upcoming sessions."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // =========================================================
  // UPDATE SESSION STATUS
  // =========================================================

  const handleStatusChange = async (
    session: TherapySession,
    newStatus: TherapySession["status"]
  ) => {
    try {
      setUpdatingSessionId(session.id);
      setError("");

      const updatedSession =
        await updateTherapySession(
          session.id,
          {
            therapyPlanId:
              session.therapyPlanId,

            patientId:
              session.patientId,

            therapistId:
              session.therapistId ??
              undefined,

            roomId:
              session.roomId ??
              undefined,

            therapyId:
              session.therapyId,

            therapyName:
              session.therapyName,

            dayNumber:
              session.dayNumber,

            sequenceOrder:
              session.sequenceOrder,

            sessionDate:
              session.sessionDate,

            startTime:
              session.startTime ??
              undefined,

            endTime:
              session.endTime ??
              undefined,

            plannedDurationMinutes:
              session.plannedDurationMinutes,

            actualDurationMinutes:
              session.actualDurationMinutes ??
              undefined,

            status:
              newStatus,

            notes:
              session.notes ??
              undefined,
          }
        );

      setSessions((currentSessions) =>
        currentSessions.map(
          (currentSession) =>
            currentSession.id === session.id
              ? updatedSession
              : currentSession
        )
      );
    } catch (err) {
      console.error(
        "Failed to update session status:",
        err
      );

      setError(
        `Unable to update ${session.therapyName} status. Please try again.`
      );
    } finally {
      setUpdatingSessionId(null);
    }
  };

  // =========================================================
  // PATIENT MAP
  // =========================================================

  const patientMap = useMemo(() => {
    const map = new Map<
      string,
      AssignedPatient
    >();

    patients.forEach((patient) => {
      map.set(patient.id, patient);
    });

    return map;
  }, [patients]);

  // =========================================================
  // UPCOMING SESSIONS
  // =========================================================

  const upcomingSessions = useMemo(() => {
    return sessions
      .filter((session) => {
        // Only future sessions.
        if (session.sessionDate <= today) {
          return false;
        }

        // Do not show sessions that are already closed.
        if (
          session.status === "COMPLETED" ||
          session.status === "CANCELLED" ||
          session.status === "SKIPPED"
        ) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        const dateCompare =
          a.sessionDate.localeCompare(
            b.sessionDate
          );

        if (dateCompare !== 0) {
          return dateCompare;
        }

        return (
          (a.startTime ?? "").localeCompare(
            b.startTime ?? ""
          )
        );
      });
  }, [sessions, today]);

  // =========================================================
  // COUNTS
  // =========================================================

  const upcomingCount =
    upcomingSessions.length;

  const scheduledCount = useMemo(() => {
    return upcomingSessions.filter(
      (session) =>
        session.status === "SCHEDULED"
    ).length;
  }, [upcomingSessions]);

  const plannedCount = useMemo(() => {
    return upcomingSessions.filter(
      (session) =>
        session.status === "PLANNED"
    ).length;
  }, [upcomingSessions]);

  // =========================================================
  // FORMAT DATE
  // =========================================================

  const formatDate = (
    dateString: string
  ) => {
    if (!dateString) {
      return "Date not available";
    }

    const date = new Date(
      `${dateString}T00:00:00`
    );

    return date.toLocaleDateString(
      "en-IN",
      {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }
    );
  };

  // =========================================================
  // SHORT DATE
  // =========================================================

  const formatShortDate = (
    dateString: string
  ) => {
    if (!dateString) {
      return "Date unavailable";
    }

    const date = new Date(
      `${dateString}T00:00:00`
    );

    return date.toLocaleDateString(
      "en-IN",
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }
    );
  };

  // =========================================================
  // TIME
  // =========================================================

  const formatTime = (
    time: string | null
  ) => {
    if (!time) {
      return "Time not set";
    }

    const [hours, minutes] =
      time.split(":");

    const date = new Date();

    date.setHours(
      Number(hours),
      Number(minutes),
      0,
      0
    );

    return date.toLocaleTimeString(
      "en-IN",
      {
        hour: "numeric",
        minute: "2-digit",
      }
    );
  };

  // =========================================================
  // STATUS CLASSES
  // =========================================================

  const getStatusClasses = (
    status: TherapySession["status"]
  ) => {
    switch (status) {
      case "SCHEDULED":
        return "border-[#D7E7DA] bg-[#EEF5EF] text-[#356B4B]";

      case "IN_PROGRESS":
        return "border-[#D7E4DD] bg-[#EAF2ED] text-[#245B43]";

      case "COMPLETED":
        return "border-[#DCE8D5] bg-[#EDF4E9] text-[#526B3D]";

      case "CANCELLED":
        return "border-[#EBD9D5] bg-[#F8ECE9] text-[#9A5145]";

      case "SKIPPED":
        return "border-[#E5E0D7] bg-[#F3F0EA] text-[#817766]";

      case "PLANNED":
      default:
        return "border-[#E8E2D4] bg-[#F7F4EC] text-[#8A6A32]";
    }
  };

  // =========================================================
  // GROUP BY DATE
  // =========================================================

  const groupedSessions = useMemo(() => {
    const groups: Record<
      string,
      TherapySession[]
    > = {};

    upcomingSessions.forEach(
      (session) => {
        if (
          !groups[session.sessionDate]
        ) {
          groups[session.sessionDate] = [];
        }

        groups[session.sessionDate].push(
          session
        );
      }
    );

    return groups;
  }, [upcomingSessions]);

  const groupedDates =
    Object.keys(groupedSessions);

  // =========================================================
  // LOADING
  // =========================================================

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#F7F6F0] px-5 py-7 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex min-h-[500px] items-center justify-center rounded-2xl border border-[#DCE0D5] bg-white shadow-sm">
            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DCE7D7] bg-[#EAF1E7]">
                <Loader2
                  className="animate-spin text-[#356B4B]"
                  size={22}
                />
              </div>

              <p className="mt-4 text-sm font-medium text-[#7A806F]">
                Loading your upcoming sessions...
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#F7F6F0] px-5 py-7 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">

        {/* ===================================================
            HEADER
        =================================================== */}

        <section className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9A6D32]">
              Therapy Care
            </p>

            <h1 className="text-3xl font-bold tracking-tight text-[#173F32] sm:text-4xl">
              Upcoming Sessions
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-[#766F63]">
              Your upcoming therapy sessions and
              assignments, so you can prepare in
              advance.
            </p>
          </div>

          <div className="inline-flex w-fit items-center gap-3 rounded-2xl border border-[#DCE0D5] bg-white px-4 py-3 shadow-xs">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DCE7D7] bg-[#EDF4EA] text-[#3E7055]">
              <UserRound size={17} />
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8B8478]">
                Therapist
              </p>

              <p className="mt-0.5 text-sm font-semibold text-[#173F32]">
                {therapistName}
              </p>
            </div>
          </div>
        </section>

        {/* ===================================================
            SUMMARY
        =================================================== */}

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

          <div className="h-full rounded-2xl border border-[#D5E1F0] bg-[#EAF1F8] p-6 shadow-sm transition duration-200 hover:border-[#C2D4EB] hover:bg-[#E3ECF6] hover:shadow-md">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#365F91]">
                  Upcoming Sessions
                </p>

                <p className="mt-2.5 text-3xl font-bold tracking-tight text-[#365F91]">
                  {upcomingCount}
                </p>

                <p className="mt-1.5 text-xs text-[#4E6D94]">
                  Future sessions assigned to you
                </p>
              </div>

              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D9E6F3] text-[#365F91]">
                <CalendarDays size={20} />
              </div>
            </div>
          </div>

          <div className="h-full rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-6 shadow-sm transition duration-200 hover:border-[#BCD9CB] hover:bg-[#E2EFE9] hover:shadow-md">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#34765E]">
                  Scheduled
                </p>

                <p className="mt-2.5 text-3xl font-bold tracking-tight text-[#34765E]">
                  {scheduledCount}
                </p>

                <p className="mt-1.5 text-xs text-[#4A7565]">
                  Confirmed upcoming sessions
                </p>
              </div>

              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE4] text-[#34765E]">
                <CheckCircle2 size={20} />
              </div>
            </div>
          </div>

          <div className="h-full rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-6 shadow-sm transition duration-200 hover:border-[#DFCEB3] hover:bg-[#EFE6D8] hover:shadow-md">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#936B3D]">
                  Needs Scheduling
                </p>

                <p className="mt-2.5 text-3xl font-bold tracking-tight text-[#936B3D]">
                  {plannedCount}
                </p>

                <p className="mt-1.5 text-xs text-[#7E5D38]">
                  Sessions ready to be scheduled
                </p>
              </div>

              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EADEC9] text-[#936B3D]">
                <ClipboardList size={20} />
              </div>
            </div>
          </div>

        </section>

        {/* ===================================================
            ERROR
        =================================================== */}

        {error && (
          <div className="rounded-2xl border border-[#E7D2CD] bg-[#FFF8F6] p-6 shadow-xs">
            <p className="text-sm font-medium text-[#8E4F45]">
              {error}
            </p>

            <button
              type="button"
              onClick={loadData}
              className="mt-3 text-sm font-semibold text-[#356B4B] underline underline-offset-4 transition hover:text-[#173F32]"
            >
              Try again
            </button>
          </div>
        )}

        {/* ===================================================
            NO UPCOMING SESSIONS
        =================================================== */}

        {!error &&
          upcomingSessions.length === 0 && (
            <section className="rounded-2xl border border-[#DCE0D5] bg-white p-12 text-center shadow-sm">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#DCE7D7] bg-[#EEF1E8] text-[#71834F]">
                <ClipboardList size={28} />
              </div>

              <h2 className="mt-5 text-xl font-semibold text-[#173D2D]">
                No upcoming sessions
              </h2>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#778078]">
                You currently have no active therapy
                sessions scheduled after today.
              </p>
            </section>
          )}

        {/* ===================================================
            UPCOMING SCHEDULE
        =================================================== */}

        {!error &&
          upcomingSessions.length > 0 && (
            <section className="pt-2">

              <div className="mb-6">
                <h2 className="text-xl font-semibold tracking-tight text-[#173F32]">
                  Your Schedule
                </h2>

                <p className="mt-1.5 text-sm text-[#766F63]">
                  Sessions assigned to you from tomorrow
                  onward.
                </p>
              </div>

              <div className="space-y-8">

                {groupedDates.map(
                  (date) => (
                    <div key={date}>

                      {/* DATE HEADER */}

                      <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#E3E6DC] bg-[#FAFBF7] px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE7D7] bg-[#EAF1E7] text-[#356B4B]">
                            <CalendarDays size={18} />
                          </div>

                          <p className="text-sm font-semibold text-[#173F32]">
                            {formatDate(date)}
                          </p>
                        </div>

                        <span className="shrink-0 rounded-full border border-[#DCE4D7] bg-white px-3 py-1 text-xs font-medium text-[#556455]">
                          {
                            groupedSessions[
                              date
                            ].length
                          }{" "}
                          {groupedSessions[
                            date
                          ].length === 1
                            ? "session"
                            : "sessions"}
                        </span>
                      </div>

                      {/* SESSION CARDS */}

                      <div className="space-y-5">

                        {groupedSessions[
                          date
                        ].map(
                          (session) => {
                            const patient =
                              patientMap.get(
                                session.patientId
                              );

                            const isUpdating =
                              updatingSessionId ===
                              session.id;

                            return (
                              <div
                                key={
                                  session.id
                                }
                                className="overflow-hidden rounded-2xl border border-[#DCE0D5] bg-white shadow-sm transition duration-200 hover:border-[#C5D1C6] hover:shadow-md"
                              >
                                <div className="p-6 md:p-7">

                                  {/* TOP */}

                                  <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">

                                    <div className="flex min-w-0 items-start gap-4">

                                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#DCE7D7] bg-[#EDF4EA] text-[#3E7055]">
                                        <ClipboardList
                                          size={
                                            21
                                          }
                                        />
                                      </div>

                                      <div className="min-w-0">
                                        <h3 className="text-xl font-semibold text-[#173D2D]">
                                          {
                                            session.therapyName
                                          }
                                        </h3>

                                        <p className="mt-1 text-xs font-medium uppercase tracking-[0.14em] text-[#7A8478]">
                                          Day{" "}
                                          {
                                            session.dayNumber
                                          }
                                          {" · "}
                                          Session{" "}
                                          {
                                            session.sequenceOrder
                                          }
                                        </p>

                                        <p className="mt-1.5 text-sm text-[#778078]">
                                          {session.status ===
                                          "PLANNED"
                                            ? "This session is ready to be scheduled."
                                            : "Prepare for this scheduled therapy session."}
                                        </p>
                                      </div>

                                    </div>

                                    {/* STATUS DROPDOWN + ACTION */}

                                    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">

                                      <div className="flex flex-col items-start gap-1 lg:items-end">
                                        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#8B8478]">
                                          Session Status
                                        </p>

                                        <div className="relative">

                                          <select
                                            value={
                                              session.status
                                            }
                                            disabled={
                                              isUpdating
                                            }
                                            onChange={(
                                              event
                                            ) =>
                                              handleStatusChange(
                                                session,
                                                event
                                                  .target
                                                  .value as TherapySession["status"]
                                              )
                                            }
                                            className={`appearance-none rounded-full border py-2 pl-4 pr-9 text-sm font-medium outline-none transition focus:ring-2 focus:ring-[#BFD1C2] disabled:cursor-not-allowed disabled:opacity-60 ${getStatusClasses(
                                              session.status
                                            )}`}
                                          >
                                            <option value="PLANNED">
                                              Planned
                                            </option>

                                            <option value="SCHEDULED">
                                              Scheduled
                                            </option>

                                            <option value="IN_PROGRESS">
                                              In Progress
                                            </option>

                                            <option value="COMPLETED">
                                              Completed
                                            </option>

                                            <option value="CANCELLED">
                                              Cancelled
                                            </option>

                                            <option value="SKIPPED">
                                              Skipped
                                            </option>
                                          </select>

                                          <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-current">
                                            {isUpdating ? (
                                              <Loader2
                                                size={
                                                  14
                                                }
                                                className="animate-spin"
                                              />
                                            ) : (
                                              <CheckCircle2
                                                size={
                                                  14
                                                }
                                              />
                                            )}
                                          </div>

                                        </div>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => setActiveHUD(session)}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#173D2D] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#25523E]"
                                      >
                                        <Activity size={13} /> Active HUD Mode
                                      </button>

                                    </div>

                                  </div>

                                  {/* DETAILS */}

                                  <div className="mt-6 grid grid-cols-1 gap-5 border-t border-[#ECE8DF] pt-5 sm:grid-cols-2 lg:grid-cols-3">

                                    {/* DATE */}

                                    <div className="flex items-start gap-3">
                                      <CalendarDays
                                        size={
                                          18
                                        }
                                        className="mt-0.5 shrink-0 text-[#9A6D32]"
                                      />

                                      <div className="min-w-0">
                                        <p className="text-xs font-medium text-[#8B8478]">
                                          Date
                                        </p>

                                        <p className="mt-1 text-sm font-semibold text-[#244A3A]">
                                          {formatShortDate(
                                            session.sessionDate
                                          )}
                                        </p>
                                      </div>
                                    </div>

                                    {/* TIME */}

                                    <div className="flex items-start gap-3">
                                      <Clock3
                                        size={
                                          18
                                        }
                                        className="mt-0.5 shrink-0 text-[#9A6D32]"
                                      />

                                      <div className="min-w-0">
                                        <p className="text-xs font-medium text-[#8B8478]">
                                          Time
                                        </p>

                                        <p className="mt-1 text-sm font-semibold text-[#244A3A]">
                                          {formatTime(
                                            session.startTime
                                          )}
                                          {" – "}
                                          {formatTime(
                                            session.endTime
                                          )}
                                        </p>
                                      </div>
                                    </div>

                                    {/* ROOM */}

                                    <div className="flex items-start gap-3">
                                      <MapPin
                                        size={
                                          18
                                        }
                                        className="mt-0.5 shrink-0 text-[#9A6D32]"
                                      />

                                      <div className="min-w-0">
                                        <p className="text-xs font-medium text-[#8B8478]">
                                          Room
                                        </p>

                                        <p className="mt-1 break-words text-sm font-semibold text-[#244A3A]">
                                          {session.roomId
                                            ? roomNumbers[
                                                session.roomId
                                              ] ||
                                              "Room assigned"
                                            : "Not assigned"}
                                        </p>
                                      </div>
                                    </div>

                                  </div>

                                  {/* PATIENT + DURATION */}

                                  <div className="mt-5 flex flex-col gap-3 border-t border-[#ECE8DF] pt-4 sm:flex-row sm:items-center sm:justify-between">

                                    <div className="flex min-w-0 items-center gap-3">
                                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DCE7D7] bg-[#EDF4EA] text-[#3E7055]">
                                        <UserRound
                                          size={
                                            16
                                          }
                                        />
                                      </div>

                                      <div className="min-w-0">
                                        <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#8B8478]">
                                          Patient
                                        </p>

                                        <p className="truncate text-sm font-semibold text-[#173D2D]">
                                          {patient?.fullName ||
                                            "Patient"}
                                        </p>
                                      </div>
                                    </div>

                                    <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-lg border border-[#E3E8DB] bg-[#F4F6F0] px-3.5 py-1.5 text-xs text-[#647065]">
                                      Planned duration:
                                      <span className="font-semibold text-[#244A3A]">
                                        {
                                          session.plannedDurationMinutes
                                        }{" "}
                                        minutes
                                      </span>
                                    </span>

                                  </div>

                                  {/* NOTES */}

                                  {session.notes && (
                                    <div className="mt-5 rounded-xl border border-[#E5E1D8] bg-[#F8F6F0] px-4 py-3.5">
                                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#766F63]">
                                        Session notes
                                      </p>

                                      <p className="mt-1.5 text-sm leading-relaxed text-[#4E463D]">
                                        {
                                          session.notes
                                        }
                                      </p>
                                    </div>
                                  )}

                                </div>
                              </div>
                            );
                          }
                        )}

                      </div>
                    </div>
                  )
                )}

              </div>
            </section>
          )}

        {/* FLOATING ACTIVE THERAPY HUD */}
        {activeHUD && (
          <FloatingTherapyHUD
            sessionId={activeHUD.id}
            therapyName={activeHUD.therapyName}
            patientName={patientMap.get(activeHUD.patientId)?.fullName || "Patient"}
            roomName={roomNumbers[activeHUD.roomId || ""] || "Panchakarma Room"}
            plannedMinutes={activeHUD.plannedDurationMinutes || 45}
            onClose={() => setActiveHUD(null)}
            onSessionCompleted={() => {
              setActiveHUD(null);
              // Update local state to COMPLETED
              setSessions((prev) =>
                prev.map((s) => (s.id === activeHUD.id ? { ...s, status: "COMPLETED" } : s))
              );
            }}
          />
        )}
      </div>
    </div>
  );
}

export default TherapistUpcomingSessionsPage;