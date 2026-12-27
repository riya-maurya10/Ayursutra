import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Clock3,
  Eye,
  RefreshCw,
  Search,
  UserRound,
  BedDouble,
  CheckCircle2,
  X,
} from "lucide-react";

import {
  getReceptionistSessions,
  getReceptionistPatients,
  getReceptionistTherapists,
  getReceptionistRooms,
  updateReceptionistSession,
  type TherapySession,
} from "../../services/receptionist/receptionistService";

import type {
  PatientResponse,
  TherapistResponse,
  RoomResponse,
} from "../../services/doctor/doctorService";

function ReceptionistTherapySessionsPage() {
  const [sessions, setSessions] = useState<TherapySession[]>([]);
  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [therapists, setTherapists] = useState<TherapistResponse[]>([]);
  const [rooms, setRooms] = useState<RoomResponse[]>([]);

  const [loading, setLoading] = useState(true);
  const [, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [cardFilter, setCardFilter] = useState<
    "ALL" | "TODAY" | "ACTIVE" | "COMPLETED" | "CANCELLED_SKIPPED"
  >("ALL");

  const [selectedSession, setSelectedSession] =
    useState<TherapySession | null>(null);

  const [updatingSessionId, setUpdatingSessionId] =
    useState<string | null>(null);

  const loadSessions = async (isRefresh = false) => {
    try {
      setError("");

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const [
        sessionsData,
        patientsData,
        therapistsData,
        roomsData,
      ] = await Promise.all([
        getReceptionistSessions(),
        getReceptionistPatients(),
        getReceptionistTherapists(),
        getReceptionistRooms(),
      ]);

      setSessions(sessionsData);
      setPatients(patientsData);
      setTherapists(therapistsData);
      setRooms(roomsData);
    } catch (err) {
      console.error(
        "Failed to load therapy sessions:",
        err
      );

      setError(
        "Unable to load therapy session information."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const patientMap = useMemo(() => {
    return new Map(
      patients.map((patient) => [
        patient.id,
        patient,
      ])
    );
  }, [patients]);

  const therapistMap = useMemo(() => {
    return new Map(
      therapists.map((therapist) => [
        therapist.id,
        therapist,
      ])
    );
  }, [therapists]);

  const roomMap = useMemo(() => {
    return new Map(
      rooms.map((room) => [
        room.id,
        room,
      ])
    );
  }, [rooms]);

  const now = new Date();
  const today = `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const filteredSessions = useMemo(() => {
    const query = search.trim().toLowerCase();

    const filtered = sessions.filter((session) => {
      const patient = patientMap.get(
        session.patientId
      );

      const therapist = session.therapistId
        ? therapistMap.get(session.therapistId)
        : undefined;

      const room = session.roomId
        ? roomMap.get(session.roomId)
        : undefined;

      const matchesSearch =
        !query ||
        session.therapyName
          .toLowerCase()
          .includes(query) ||
        patient?.fullName
          ?.toLowerCase()
          .includes(query) ||
        therapist?.fullName
          ?.toLowerCase()
          .includes(query) ||
        room?.roomNumber
          ?.toLowerCase()
          .includes(query);

      const matchesDate =
        !dateFilter ||
        session.sessionDate === dateFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        session.status === statusFilter;

      const matchesCardFilter =
        cardFilter === "ALL" ||
        (cardFilter === "TODAY" &&
          session.sessionDate === today) ||
        (cardFilter === "ACTIVE" &&
          (session.status === "PLANNED" ||
            session.status === "SCHEDULED" ||
            session.status === "IN_PROGRESS")) ||
        (cardFilter === "COMPLETED" &&
          session.status === "COMPLETED") ||
        (cardFilter === "CANCELLED_SKIPPED" &&
          (session.status === "CANCELLED" ||
            session.status === "SKIPPED"));

      return (
        matchesSearch &&
        matchesDate &&
        matchesStatus &&
        matchesCardFilter
      );
    });

    return [...filtered].sort((a, b) => {
      const dateA = `${a.sessionDate} ${
        a.startTime || "23:59:59"
      }`;

      const dateB = `${b.sessionDate} ${
        b.startTime || "23:59:59"
      }`;

      return dateA.localeCompare(dateB);
    });
  }, [
    sessions,
    patients,
    therapists,
    rooms,
    patientMap,
    therapistMap,
    roomMap,
    search,
    dateFilter,
    statusFilter,
    cardFilter,
    today,
  ]);

  const todaySessions = sessions.filter(
    (session) => session.sessionDate === today
  );

  const completedCount = sessions.filter(
    (session) => session.status === "COMPLETED"
  ).length;

  const activeCount = sessions.filter(
    (session) =>
      session.status === "PLANNED" ||
      session.status === "SCHEDULED" ||
      session.status === "IN_PROGRESS"
  ).length;

  const cancelledCount = sessions.filter(
    (session) =>
      session.status === "CANCELLED" ||
      session.status === "SKIPPED"
  ).length;

  const formatTime = (time: string | null) => {
    if (!time) {
      return "Time not set";
    }

    const [hours, minutes] = time
      .split(":")
      .map(Number);

    const date = new Date();

    date.setHours(
      hours,
      minutes,
      0,
      0
    );

    return date.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const formatDate = (date: string) => {
    const parsedDate = new Date(
      `${date}T00:00:00`
    );

    return parsedDate.toLocaleDateString(
      "en-IN",
      {
        day: "numeric",
        month: "short",
        year: "numeric",
      }
    );
  };

  const getPatientName = (
    patientId: string
  ) => {
    return (
      patientMap.get(patientId)?.fullName ||
      "Unknown patient"
    );
  };

  const getTherapistName = (
    therapistId: string | null
  ) => {
    if (!therapistId) {
      return "Not assigned";
    }

    return (
      therapistMap.get(therapistId)?.fullName ||
      "Unknown therapist"
    );
  };

  const getRoomName = (
    roomId: string | null
  ) => {
    if (!roomId) {
      return "Not assigned";
    }

    const room = roomMap.get(roomId);

    if (!room) {
      return "Unknown room";
    }

    return `Room ${room.roomNumber}`;
  };

  const getStatusLabel = (
    status: TherapySession["status"]
  ) => {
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
  };

  const getStatusClass = (
    status: TherapySession["status"]
  ) => {
    switch (status) {
      case "COMPLETED":
        return "bg-[#E8F2E8] text-[#3F6B45]";

      case "IN_PROGRESS":
        return "bg-[#FFF1D8] text-[#9A6A20]";

      case "CANCELLED":
      case "SKIPPED":
        return "bg-[#F9E6E2] text-[#9A4F43]";

      case "SCHEDULED":
        return "bg-[#EEF1E6] text-[#53683D]";

      default:
        return "bg-[#F1EBDD] text-[#8A6A3F]";
    }
  };

  const handleStatusChange = async (
    session: TherapySession,
    newStatus: TherapySession["status"]
  ) => {
    try {
      setUpdatingSessionId(session.id);
      setError("");

      const updatedSession =
        await updateReceptionistSession(
          session.id,
          {
            therapyPlanId:
              session.therapyPlanId,

            patientId:
              session.patientId,

            therapistId:
              session.therapistId ||
              undefined,

            roomId:
              session.roomId ||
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
              session.startTime ||
              undefined,

            endTime:
              session.endTime ||
              undefined,

            plannedDurationMinutes:
              session.plannedDurationMinutes,

            actualDurationMinutes:
              session.actualDurationMinutes ??
              undefined,

            status: newStatus,

            notes:
              session.notes ||
              undefined,
          }
        );

      setSessions((current) =>
        current.map((item) =>
          item.id === session.id
            ? updatedSession
            : item
        )
      );

      setSelectedSession((current) =>
        current?.id === session.id
          ? updatedSession
          : current
      );
    } catch (err) {
      console.error(
        "Failed to update session:",
        err
      );

      setError(
        "Unable to update the session status."
      );
    } finally {
      setUpdatingSessionId(null);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setDateFilter("");
    setStatusFilter("ALL");
    setCardFilter("ALL");
  };

  const handleCardFilterClick = (
    filter: "TODAY" | "ACTIVE" | "COMPLETED" | "CANCELLED_SKIPPED"
  ) => {
    setCardFilter((current) =>
      current === filter ? "ALL" : filter
    );
  };

  const hasFilters =
    search.trim() !== "" ||
    dateFilter !== "" ||
    statusFilter !== "ALL" ||
    cardFilter !== "ALL";

  return (
    <div className="mx-auto max-w-7xl">
      {/* =====================================================
          HEADER
      ===================================================== */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#71834F]">
            SESSION MANAGEMENT
          </p>

          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-[#1F3D2E]">
            Therapy Sessions
          </h1>

          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#6A6258] md:text-base">
            Monitor scheduled therapies, patient appointments,
            therapists and treatment rooms.
          </p>
        </div>
      </div>

      {/* =====================================================
          ERROR
      ===================================================== */}

      {error && (
        <div className="mt-6 rounded-2xl border border-[#E6C7C1] bg-[#FDF0ED] px-5 py-3.5 text-sm font-medium text-[#914D43]">
          {error}
        </div>
      )}

      {/* =====================================================
          SUMMARY
      ===================================================== */}

      <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => handleCardFilterClick("TODAY")}
          aria-pressed={cardFilter === "TODAY"}
          className={`h-full rounded-2xl border p-4 text-left shadow-sm transition duration-200 cursor-pointer ${
            cardFilter === "TODAY"
              ? "border-[#365F91] bg-[#E3ECF7] ring-2 ring-[#365F91]/20 shadow-md"
              : "border-[#D5E1F0] bg-[#EEF3FA] hover:border-[#C2D4EB] hover:bg-[#E7EFF9] hover:shadow-md"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-medium text-[#365F91]">
                  Today's Sessions
                </p>
                {cardFilter === "TODAY" && (
                  <span className="rounded-full bg-[#365F91] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Active
                  </span>
                )}
              </div>

              <p className="mt-1 text-2xl font-semibold tracking-tight text-[#365F91] tabular-nums">
                {loading
                  ? "—"
                  : todaySessions.length}
              </p>
            </div>

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
              <CalendarDays size={17} />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardFilterClick("ACTIVE")}
          aria-pressed={cardFilter === "ACTIVE"}
          className={`h-full rounded-2xl border p-4 text-left shadow-sm transition duration-200 cursor-pointer ${
            cardFilter === "ACTIVE"
              ? "border-[#34765E] bg-[#DCECE4] ring-2 ring-[#34765E]/20 shadow-md"
              : "border-[#CFE4D9] bg-[#EAF3EF] hover:border-[#BCD9CB] hover:bg-[#E2EFE9] hover:shadow-md"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-medium text-[#34765E]">
                  Active Sessions
                </p>
                {cardFilter === "ACTIVE" && (
                  <span className="rounded-full bg-[#34765E] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Active
                  </span>
                )}
              </div>

              <p className="mt-1 text-2xl font-semibold tracking-tight text-[#34765E] tabular-nums">
                {loading
                  ? "—"
                  : activeCount}
              </p>
            </div>

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
              <Clock3 size={17} />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardFilterClick("COMPLETED")}
          aria-pressed={cardFilter === "COMPLETED"}
          className={`h-full rounded-2xl border p-4 text-left shadow-sm transition duration-200 cursor-pointer ${
            cardFilter === "COMPLETED"
              ? "border-[#76649A] bg-[#E5DFF3] ring-2 ring-[#76649A]/20 shadow-md"
              : "border-[#DED6ED] bg-[#F0EDF7] hover:border-[#CFC4E4] hover:bg-[#EAE5F5] hover:shadow-md"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-medium text-[#76649A]">
                  Completed
                </p>
                {cardFilter === "COMPLETED" && (
                  <span className="rounded-full bg-[#76649A] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Active
                  </span>
                )}
              </div>

              <p className="mt-1 text-2xl font-semibold tracking-tight text-[#76649A] tabular-nums">
                {loading
                  ? "—"
                  : completedCount}
              </p>
            </div>

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E5DFF0] text-[#76649A]">
              <CheckCircle2 size={17} />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleCardFilterClick("CANCELLED_SKIPPED")}
          aria-pressed={cardFilter === "CANCELLED_SKIPPED"}
          className={`h-full rounded-2xl border p-4 text-left shadow-sm transition duration-200 cursor-pointer ${
            cardFilter === "CANCELLED_SKIPPED"
              ? "border-[#936B43] bg-[#EDE2D0] ring-2 ring-[#936B43]/20 shadow-md"
              : "border-[#E9DCC8] bg-[#F5EFE5] hover:border-[#DEC9AA] hover:bg-[#EFE7DA] hover:shadow-md"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-medium text-[#936B43]">
                  Cancelled / Skipped
                </p>
                {cardFilter === "CANCELLED_SKIPPED" && (
                  <span className="rounded-full bg-[#936B43] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Active
                  </span>
                )}
              </div>

              <p className="mt-1 text-2xl font-semibold tracking-tight text-[#936B43] tabular-nums">
                {loading
                  ? "—"
                  : cancelledCount}
              </p>
            </div>

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EDE1CF] text-[#936B43]">
              <X size={17} />
            </div>
          </div>
        </button>
      </div>

      {/* =====================================================
          FILTERS
      ===================================================== */}

      <div className="mt-7 rounded-2xl border border-[#C8DCCB] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center">
          {/* SEARCH */}

          <div className="relative flex-1">
            <Search
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#71834F]"
            />

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search patient, therapy, therapist or room..."
              className="h-12 w-full rounded-xl border border-[#DED8CB] bg-[#FCFBF8] pl-11 pr-4 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
            />
          </div>

          {/* DATE */}

          <input
            type="date"
            value={dateFilter}
            onChange={(event) =>
              setDateFilter(event.target.value)
            }
            className="h-12 rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
          />

          {/* STATUS */}

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
            className="h-12 rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
          >
            <option value="ALL">
              All Status
            </option>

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

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-[#DCE5D5] bg-[#F7F6F0] px-4 text-sm font-medium text-[#5F6F5C] transition hover:border-[#C5D2BD] hover:bg-[#EEF3EA] hover:text-[#1F3D2E]"
            >
              <X size={16} />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* =====================================================
          SESSION TABLE
      ===================================================== */}

      <div className="mt-7 overflow-hidden rounded-2xl border border-[#DCE5D5] bg-white shadow-sm">
        {loading ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3EA]">
              <RefreshCw
                size={22}
                className="animate-spin text-[#4F6B43]"
              />
            </div>

            <p className="mt-4 text-sm font-medium text-[#5F6F5C]">
              Loading therapy sessions...
            </p>
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3EA] text-[#53683D]">
              <CalendarDays size={24} />
            </div>

            <h2 className="mt-4 text-base font-semibold text-[#1F3D2E]">
              No therapy sessions found
            </h2>

            <p className="mt-1.5 text-sm text-[#7A806F]">
              Try changing your search or filters.
            </p>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 rounded-xl bg-[#1F3D2E] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-[#294C3A]"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* DESKTOP TABLE */}

            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[1050px]">
                <thead>
                  <tr className="border-b border-[#ECE6D8] bg-[#FCFBF8] text-left">
                    <th className="px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A806F]">
                      Therapy
                    </th>

                    <th className="px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A806F]">
                      Patient
                    </th>

                    <th className="px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A806F]">
                      Therapist
                    </th>

                    <th className="px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A806F]">
                      Room
                    </th>

                    <th className="px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A806F]">
                      Date & Time
                    </th>

                    <th className="px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A806F]">
                      Status
                    </th>

                    <th className="px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7A806F]">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredSessions.map(
                    (session) => (
                      <tr
                        key={session.id}
                        className="border-b border-[#ECEFE6] transition last:border-b-0 hover:bg-[#F4F8F2]"
                      >
                        {/* THERAPY */}

                        <td className="px-5 py-4 align-middle">
                          <div>
                            <p className="text-sm font-semibold text-[#1F3D2E]">
                              {session.therapyName}
                            </p>

                            <p className="mt-1 text-xs text-[#7A806F]">
                              Day{" "}
                              {
                                session.dayNumber
                              }{" "}
                              · Session{" "}
                              {
                                session.sequenceOrder
                              }
                            </p>
                          </div>
                        </td>

                        {/* PATIENT */}

                        <td className="px-5 py-4 align-middle">
                          <div className="flex items-center gap-2.5">
                            <UserRound
                              size={16}
                              className="shrink-0 text-[#4F6B43]"
                            />

                            <span className="text-sm font-medium text-[#2F4A3B]">
                              {getPatientName(
                                session.patientId
                              )}
                            </span>
                          </div>
                        </td>

                        {/* THERAPIST */}

                        <td className="px-5 py-4 align-middle">
                          <span className="text-sm text-[#4E574E]">
                            {getTherapistName(
                              session.therapistId
                            )}
                          </span>
                        </td>

                        {/* ROOM */}

                        <td className="px-5 py-4 align-middle">
                          <div className="flex items-center gap-2.5">
                            <BedDouble
                              size={16}
                              className="shrink-0 text-[#A46A4C]"
                            />

                            <span className="text-sm text-[#4E574E]">
                              {getRoomName(
                                session.roomId
                              )}
                            </span>
                          </div>
                        </td>

                        {/* DATE / TIME */}

                        <td className="px-5 py-4 align-middle">
                          <p className="text-sm font-medium text-[#1F3D2E]">
                            {formatDate(
                              session.sessionDate
                            )}
                          </p>

                          <p className="mt-1 text-xs text-[#7A806F]">
                            {formatTime(
                              session.startTime
                            )}

                            {session.endTime
                              ? ` – ${formatTime(
                                  session.endTime
                                )}`
                              : ""}
                          </p>
                        </td>

                        {/* STATUS */}

                        <td className="px-5 py-4 align-middle">
                          <select
                            value={
                              session.status
                            }
                            disabled={
                              updatingSessionId ===
                              session.id
                            }
                            onChange={(
                              event
                            ) =>
                              handleStatusChange(
                                session,
                                event.target
                                  .value as TherapySession["status"]
                              )
                            }
                            className={`cursor-pointer rounded-full border-0 px-3 py-1.5 text-xs font-medium outline-none transition ${getStatusClass(
                              session.status
                            )} disabled:cursor-not-allowed disabled:opacity-60`}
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
                        </td>

                        {/* ACTION */}

                        <td className="px-5 py-4 align-middle">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedSession(
                                session
                              )
                            }
                            title="View Session Details"
                            aria-label="View Session Details"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#C8DCCB] bg-white text-[#53683D] transition hover:bg-[#EEF1E6] hover:text-[#1F3D2E]"
                          >
                            <Eye size={15} />
                          </button>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            {/* MOBILE / TABLET CARDS */}

            <div className="grid gap-4 p-4 lg:hidden">
              {filteredSessions.map(
                (session) => (
                  <div
                    key={session.id}
                    className="rounded-2xl border border-[#C8DCCB] bg-white p-5 shadow-xs transition duration-200 hover:border-[#8EAF95] hover:shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-semibold text-[#1F3D2E]">
                          {session.therapyName}
                        </p>

                        <p className="mt-1 text-xs text-[#7A806F]">
                          Day{" "}
                          {session.dayNumber}{" "}
                          · Session{" "}
                          {
                            session.sequenceOrder
                          }
                        </p>
                      </div>

                      <select
                        value={
                          session.status
                        }
                        disabled={
                          updatingSessionId ===
                          session.id
                        }
                        onChange={(
                          event
                        ) =>
                          handleStatusChange(
                            session,
                            event.target
                              .value as TherapySession["status"]
                          )
                        }
                        className={`shrink-0 cursor-pointer rounded-full border-0 px-3 py-1.5 text-xs font-medium outline-none ${getStatusClass(
                          session.status
                        )} disabled:opacity-60`}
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
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="flex items-center gap-3 rounded-xl border border-[#ECEFE6] bg-[#FAFBF8] px-3.5 py-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF3EF] text-[#34765E]">
                          <UserRound size={16} />
                        </div>

                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-[#7A806F]">
                            Patient
                          </p>

                          <p className="truncate text-sm font-medium text-[#1F3D2E]">
                            {getPatientName(
                              session.patientId
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 rounded-xl border border-[#ECEFE6] bg-[#FAFBF8] px-3.5 py-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F5EFE5] text-[#936B43]">
                          <BedDouble size={16} />
                        </div>

                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-[#7A806F]">
                            Room
                          </p>

                          <p className="truncate text-sm font-medium text-[#1F3D2E]">
                            {getRoomName(
                              session.roomId
                            )}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECEFE6] pt-4">
                      <div>
                        <p className="text-xs font-semibold text-[#1F3D2E]">
                          {formatDate(
                            session.sessionDate
                          )}
                        </p>

                        <p className="mt-0.5 text-xs text-[#7A806F]">
                          {formatTime(
                            session.startTime
                          )}

                          {session.endTime
                            ? ` – ${formatTime(
                                session.endTime
                              )}`
                            : ""}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setSelectedSession(
                            session
                          )
                        }
                        title="View Session Details"
                        aria-label="View Session Details"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#C8DCCB] bg-white text-[#53683D] transition hover:bg-[#EEF1E6] hover:text-[#1F3D2E]"
                      >
                        <Eye size={15} />
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
          </>
        )}
      </div>

      {/* =====================================================
          DETAILS MODAL
      ===================================================== */}

      {selectedSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          onClick={() =>
            setSelectedSession(null)
          }
        >
          <div
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#DCE5D5] bg-white shadow-2xl"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#ECE6D8] bg-[#FAF8F2] px-6 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#71834F]">
                  Session Details
                </p>

                <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#1F3D2E]">
                  {
                    selectedSession.therapyName
                  }
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedSession(null)
                }
                className="rounded-xl p-2 text-[#7A806F] transition hover:bg-[#EFECE3] hover:text-[#1F3D2E]"
              >
                <X size={19} />
              </button>
            </div>

            <div className="max-h-[70vh] space-y-5 overflow-y-auto px-6 py-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${getStatusClass(
                    selectedSession.status
                  )}`}
                >
                  {getStatusLabel(
                    selectedSession.status
                  )}
                </span>

                <span className="rounded-full border border-[#E9DCC8] bg-[#F5EFE5] px-3 py-1.5 text-xs font-medium text-[#936B43]">
                  Day{" "}
                  {
                    selectedSession.dayNumber
                  }
                </span>

                <span className="rounded-full border border-[#CFE4D9] bg-[#EAF3EF] px-3 py-1.5 text-xs font-medium text-[#34765E]">
                  Session{" "}
                  {
                    selectedSession.sequenceOrder
                  }
                </span>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="rounded-xl border border-[#D5E1F0] bg-[#EEF3FA] px-4 py-3.5">
                  <p className="text-xs font-medium text-[#4E6D94]">
                    Patient
                  </p>

                  <p className="mt-1 text-sm font-semibold text-[#1F3D2E]">
                    {getPatientName(
                      selectedSession.patientId
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] px-4 py-3.5">
                  <p className="text-xs font-medium text-[#4A7565]">
                    Therapist
                  </p>

                  <p className="mt-1 text-sm font-semibold text-[#1F3D2E]">
                    {getTherapistName(
                      selectedSession.therapistId
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E9DCC8] bg-[#F5EFE5] px-4 py-3.5">
                  <p className="text-xs font-medium text-[#7E613E]">
                    Room
                  </p>

                  <p className="mt-1 text-sm font-semibold text-[#1F3D2E]">
                    {getRoomName(
                      selectedSession.roomId
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-[#DED6ED] bg-[#F0EDF7] px-4 py-3.5">
                  <p className="text-xs font-medium text-[#6E6089]">
                    Date
                  </p>

                  <p className="mt-1 text-sm font-semibold text-[#1F3D2E]">
                    {formatDate(
                      selectedSession.sessionDate
                    )}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#C8DCCB] bg-[#F8FAF6] px-4 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF3EF] text-[#34765E]">
                    <Clock3 size={17} />
                  </div>

                  <p className="text-sm font-semibold text-[#1F3D2E]">
                    Session Timing
                  </p>
                </div>

                <p className="mt-3 text-sm font-medium text-[#374B3E]">
                  {formatTime(
                    selectedSession.startTime
                  )}

                  {selectedSession.endTime
                    ? ` – ${formatTime(
                        selectedSession.endTime
                      )}`
                    : ""}
                </p>

                <p className="mt-1 text-xs text-[#6A756B]">
                  Planned duration:{" "}
                  {
                    selectedSession.plannedDurationMinutes
                  }{" "}
                  minutes
                </p>

                {selectedSession.actualDurationMinutes !==
                  null && (
                  <p className="mt-1 text-xs text-[#6A756B]">
                    Actual duration:{" "}
                    {
                      selectedSession.actualDurationMinutes
                    }{" "}
                    minutes
                  </p>
                )}
              </div>

              {selectedSession.notes && (
                <div className="rounded-xl border border-[#E5DEC9] bg-[#FAF8F2] px-4 py-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7A806F]">
                    Notes
                  </p>

                  <p className="mt-2 text-sm leading-6 text-[#4E574E]">
                    {selectedSession.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-[#ECE6D8] bg-[#FAF8F2] px-6 py-4">
              <button
                type="button"
                onClick={() =>
                  setSelectedSession(null)
                }
                className="w-full rounded-xl bg-[#1F3D2E] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#294C3A]"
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

export default ReceptionistTherapySessionsPage;