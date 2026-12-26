import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  UserRound,
  Phone,
  Mail,
  MapPin,
  CalendarDays,
  HeartPulse,
  Clock3,
  CheckCircle2,
  CircleDot,
  XCircle,
  PlayCircle,
  ChevronDown,
  Activity,
  PlusCircle,
  FileCheck2,
  Stethoscope,
} from "lucide-react";

import {
  getMyPatients,
  getSessionsByPatient,
  updateTherapySession,
  getMyTherapistProfile,
  type PatientResponse,
  type TherapySession,
  type TherapySessionStatus,
  type TherapistResponse,
} from "../../services/therapist/therapistService";
import { getPatientEMR, addTherapyObservation } from "../../services/emr/emrService";
import { TherapyObservationModal } from "../../components/emr/TherapyObservationModal";
import {
  getProgressByPatientId,
  type PatientProgressResponse,
} from "../../services/patientProgress/patientProgressService";
import { TherapistProgressAssessmentModal } from "../../components/therapist/TherapistProgressAssessmentModal";
import type {
  PatientEMRSummaryResponse,
  DoctorClinicalNote,
  AddTherapyObservationRequest,
} from "../../types/emr";

function TherapistPatientDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [patient, setPatient] = useState<PatientResponse | null>(null);
  const [sessions, setSessions] = useState<TherapySession[]>([]);
  const [emrSummary, setEmrSummary] = useState<PatientEMRSummaryResponse | null>(null);
  const [observingNote, setObservingNote] = useState<DoctorClinicalNote | null>(null);
  const [isObservationModalOpen, setIsObservationModalOpen] = useState(false);

  // Daily Progress Assessment State
  const [currentTherapist, setCurrentTherapist] = useState<TherapistResponse | null>(null);
  const [progressList, setProgressList] = useState<PatientProgressResponse[]>([]);
  const [progressLoading, setProgressLoading] = useState(false);
  const [selectedSessionForAssessment, setSelectedSessionForAssessment] = useState<TherapySession | null>(null);
  const [selectedAssessmentForEdit, setSelectedAssessmentForEdit] = useState<PatientProgressResponse | null>(null);
  const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  const [error, setError] = useState("");
  const [sessionsError, setSessionsError] = useState("");

  const [updatingSessionId, setUpdatingSessionId] = useState<string | null>(
    null
  );

  const [statusError, setStatusError] = useState("");

  useEffect(() => {
    const fetchPatient = async () => {
      try {
        setLoading(true);
        setError("");

        const patients = await getMyPatients();

        const matchedPatient = patients.find(
          (item) => item.id === id
        );

        if (!matchedPatient) {
          setError("Patient not found in your assigned patients.");
          return;
        }

        setPatient(matchedPatient);

        // Fetch EMR summary for therapy care
        try {
          const emr = await getPatientEMR(matchedPatient.id);
          setEmrSummary(emr);
        } catch (emrErr) {
          console.warn("Could not load EMR details for therapist view:", emrErr);
        }
      } catch (err) {
        console.error("Failed to fetch patient:", err);
        setError("Unable to load patient details.");
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchPatient();
    }
  }, [id]);

  const fetchSessions = async () => {
    if (!id) {
      return;
    }

    try {
      setSessionsLoading(true);
      setSessionsError("");

      const data = await getSessionsByPatient(id);

      const sortedSessions = [...data].sort((a, b) => {
        const dateA = `${a.sessionDate}T${
          a.startTime || "00:00:00"
        }`;

        const dateB = `${b.sessionDate}T${
          b.startTime || "00:00:00"
        }`;

        return (
          new Date(dateA).getTime() -
          new Date(dateB).getTime()
        );
      });

      setSessions(sortedSessions);
    } catch (err) {
      console.error("Failed to fetch patient sessions:", err);

      setSessionsError(
        "Unable to load therapy sessions for this patient."
      );
    } finally {
      setSessionsLoading(false);
    }
  };

  const fetchProgress = async () => {
    if (!id) return;
    try {
      setProgressLoading(true);
      const data = await getProgressByPatientId(id);
      setProgressList(data);
    } catch (progErr) {
      console.warn("Could not load progress assessments for patient:", progErr);
    } finally {
      setProgressLoading(false);
    }
  };

  useEffect(() => {
    const fetchCurrentTherapist = async () => {
      try {
        const profile = await getMyTherapistProfile();
        setCurrentTherapist(profile);
      } catch (err) {
        console.warn("Could not load current therapist profile:", err);
      }
    };

    fetchCurrentTherapist();
  }, []);

  useEffect(() => {
    fetchSessions();
    fetchProgress();
  }, [id]);

  const isAssignedToCurrentTherapist = (session: TherapySession): boolean => {
    if (!currentTherapist || !session.therapistId) return false;
    const sessionTherapistId = String(session.therapistId).trim();
    const myId = currentTherapist.id ? String(currentTherapist.id).trim() : "";
    const myUserId = currentTherapist.userId ? String(currentTherapist.userId).trim() : "";
    return (myId !== "" && sessionTherapistId === myId) || (myUserId !== "" && sessionTherapistId === myUserId);
  };

  const getAssessmentForSession = (sessionId: string) => {
    return progressList.find((p) => p.therapySessionId === sessionId);
  };

  const handleOpenAssessment = (session: TherapySession) => {
    if (!isAssignedToCurrentTherapist(session) || session.status !== "COMPLETED") {
      return;
    }
    const existing = getAssessmentForSession(session.id);
    setSelectedSessionForAssessment(session);
    setSelectedAssessmentForEdit(existing || null);
    setIsAssessmentModalOpen(true);
  };

  const formatDate = (date: string) => {
    if (!date) {
      return "Date unavailable";
    }

    const parsedDate = new Date(`${date}T00:00:00`);

    if (Number.isNaN(parsedDate.getTime())) {
      return date;
    }

    return parsedDate.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatTime = (time: string | null) => {
    if (!time) {
      return "Time not scheduled";
    }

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

  const getStatusClasses = (status: TherapySessionStatus) => {
    switch (status) {
      case "PLANNED":
        return "bg-[#F5F1E8] text-[#8A6A3B]";

      case "SCHEDULED":
        return "bg-[#EEF3EA] text-[#3F684F]";

      case "IN_PROGRESS":
        return "bg-[#EAF1F4] text-[#426579]";

      case "COMPLETED":
        return "bg-[#E8F4EC] text-[#2F6B46]";

      case "CANCELLED":
        return "bg-[#F8ECEC] text-[#8A3F3F]";

      case "SKIPPED":
        return "bg-[#F2F0F0] text-[#716B6B]";

      default:
        return "bg-[#EEF3EA] text-[#3F684F]";
    }
  };

  const getStatusIcon = (status: TherapySessionStatus) => {
    switch (status) {
      case "PLANNED":
        return <CircleDot size={15} />;

      case "SCHEDULED":
        return <CalendarDays size={15} />;

      case "IN_PROGRESS":
        return <PlayCircle size={15} />;

      case "COMPLETED":
        return <CheckCircle2 size={15} />;

      case "CANCELLED":
      case "SKIPPED":
        return <XCircle size={15} />;

      default:
        return <CircleDot size={15} />;
    }
  };

  const handleStatusChange = async (
    session: TherapySession,
    newStatus: TherapySessionStatus
  ) => {
    if (session.status === newStatus) {
      return;
    }

    try {
      setUpdatingSessionId(session.id);
      setStatusError("");

      const updatedSession = await updateTherapySession(
        session.id,
        {
          therapyPlanId: session.therapyPlanId,
          patientId: session.patientId,
          therapistId: session.therapistId || undefined,
          roomId: session.roomId || undefined,
          therapyId: session.therapyId,
          therapyName: session.therapyName,
          dayNumber: session.dayNumber,
          sequenceOrder: session.sequenceOrder,
          sessionDate: session.sessionDate,
          startTime: session.startTime || undefined,
          endTime: session.endTime || undefined,
          plannedDurationMinutes:
            session.plannedDurationMinutes,
          actualDurationMinutes:
            session.actualDurationMinutes ?? undefined,
          status: newStatus,
          notes: session.notes || undefined,
        }
      );

      setSessions((currentSessions) =>
        currentSessions.map((item) =>
          item.id === session.id
            ? updatedSession
            : item
        )
      );
    } catch (err) {
      console.error("Failed to update session status:", err);

      setStatusError(
        "Unable to update the session status. Please try again."
      );
    } finally {
      setUpdatingSessionId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-full bg-[#F7F6F0] px-5 py-7 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="animate-pulse space-y-8">
            <div className="h-10 w-52 rounded-xl bg-[#E8EBE3]" />

            <div className="space-y-2.5">
              <div className="h-3.5 w-28 rounded bg-[#E8EBE3]" />
              <div className="h-9 w-56 rounded-lg bg-[#E8EBE3]" />
              <div className="h-4 w-80 max-w-full rounded bg-[#EEF0EA]" />
            </div>

            <div className="h-28 rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm" />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="h-60 rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm" />
              <div className="h-60 rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm" />
            </div>

            <div className="h-52 rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="min-h-full bg-[#F7F6F0] px-5 py-7 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <button
            type="button"
            onClick={() =>
              navigate("/therapist/patients")
            }
            className="inline-flex items-center gap-2 rounded-xl border border-[#DCE0D5] bg-white px-4 py-2 text-sm font-medium text-[#3F684F] shadow-xs transition hover:border-[#C2CBBF] hover:bg-[#FAFBF7] hover:text-[#1F3D2E]"
          >
            <ArrowLeft size={17} />
            Back to Assigned Patients
          </button>

          <div className="rounded-2xl border border-[#DCE3D7] bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#EBD8D8] bg-[#F5EAEA] text-[#8A3F3F]">
              <UserRound size={24} />
            </div>

            <h2 className="mt-5 text-lg font-semibold text-[#1F3D2E]">
              Patient unavailable
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#7A806F]">
              {error ||
                "The requested patient could not be found."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const completedSessions = sessions.filter(
    (session) =>
      session.status === "COMPLETED"
  ).length;

  const upcomingSessions = sessions.filter(
    (session) =>
      session.status === "PLANNED" ||
      session.status === "SCHEDULED"
  ).length;

  const inProgressSessions = sessions.filter(
    (session) =>
      session.status === "IN_PROGRESS"
  ).length;

  return (
    <div className="min-h-full bg-[#F7F6F0] px-5 py-7 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">

        {/* =====================================================
            BACK BUTTON
            ===================================================== */}

        <div>
          <button
            type="button"
            onClick={() =>
              navigate("/therapist/patients")
            }
            className="inline-flex items-center gap-2 rounded-xl border border-[#DCE0D5] bg-white px-4 py-2 text-sm font-medium text-[#3F684F] shadow-xs transition hover:border-[#C2CBBF] hover:bg-[#FAFBF7] hover:text-[#1F3D2E]"
          >
            <ArrowLeft size={17} />
            <span>Back to Assigned Patients</span>
          </button>
        </div>

        {/* =====================================================
            PAGE HEADER
            ===================================================== */}

        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
            PATIENT CARE
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-[#173F32] sm:text-4xl">
            Patient Details
          </h1>

          <p className="max-w-2xl text-sm leading-relaxed text-[#7A806F]">
            Review patient information and therapy care
            details.
          </p>
        </section>

        {/* =====================================================
            PATIENT PROFILE
            ===================================================== */}

        <section className="rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm md:p-7">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">

            <div className="flex min-w-0 items-center gap-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#D4E2CE] bg-[#EEF3EA] text-[#3F684F]">
                <UserRound size={28} />
              </div>

              <div className="min-w-0">
                <h2 className="truncate text-2xl font-bold tracking-tight text-[#173F32]">
                  {patient.fullName}
                </h2>

                <p className="mt-1 break-all text-xs font-medium text-[#7A806F]">
                  Patient ID: {patient.id}
                </p>
              </div>
            </div>

            <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-[#D4E2CE] bg-[#EEF3EA] px-3.5 py-1.5 text-xs font-semibold text-[#3F684F]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#3F684F]" />
              Assigned Patient
            </span>
          </div>
        </section>

        {/* =====================================================
            PATIENT INFORMATION
            ===================================================== */}

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">

          {/* PERSONAL INFORMATION */}

          <div className="flex h-full flex-col rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4E2CE] bg-[#EEF3EA] text-[#3F684F]">
                <UserRound size={20} />
              </div>

              <div>
                <h3 className="text-base font-semibold text-[#173F32]">
                  Personal Information
                </h3>

                <p className="mt-0.5 text-xs text-[#7A806F]">
                  Basic patient details
                </p>
              </div>
            </div>

            <div className="mt-6 flex-1 space-y-4">

              <div className="flex items-center justify-between gap-4 border-b border-[#EEF0EA] pb-3.5">
                <span className="text-sm text-[#7A806F]">
                  Age
                </span>

                <span className="text-sm font-semibold text-[#1F3D2E]">
                  {patient.age !== null
                    ? `${patient.age} years`
                    : "Not recorded"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 border-b border-[#EEF0EA] pb-3.5">
                <span className="text-sm text-[#7A806F]">
                  Gender
                </span>

                <span className="text-sm font-semibold text-[#1F3D2E]">
                  {patient.gender ||
                    "Not recorded"}
                </span>
              </div>

              <div className="flex items-start justify-between gap-4 pt-0.5">
                <span className="shrink-0 text-sm text-[#7A806F]">
                  Address
                </span>

                <span className="max-w-xs break-words text-right text-sm font-semibold text-[#1F3D2E]">
                  {patient.address ||
                    "Not recorded"}
                </span>
              </div>

            </div>
          </div>

          {/* CONTACT INFORMATION */}

          <div className="flex h-full flex-col rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#EAE0CF] bg-[#F5F1E8] text-[#A46A4C]">
                <Phone size={20} />
              </div>

              <div>
                <h3 className="text-base font-semibold text-[#173F32]">
                  Contact Information
                </h3>

                <p className="mt-0.5 text-xs text-[#7A806F]">
                  Patient contact details
                </p>
              </div>
            </div>

            <div className="mt-6 flex-1 space-y-4">

              <div className="flex items-start gap-3.5 border-b border-[#EEF0EA] pb-3.5">
                <Phone
                  size={17}
                  className="mt-0.5 shrink-0 text-[#A46A4C]"
                />

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#7A806F]">
                    Phone
                  </p>

                  <p className="mt-1 break-words text-sm font-semibold text-[#1F3D2E]">
                    {patient.phone ||
                      "Not recorded"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 border-b border-[#EEF0EA] pb-3.5">
                <Mail
                  size={17}
                  className="mt-0.5 shrink-0 text-[#A46A4C]"
                />

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#7A806F]">
                    Email
                  </p>

                  <p className="mt-1 break-all text-sm font-semibold text-[#1F3D2E]">
                    {patient.email ||
                      "Not recorded"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 pt-0.5">
                <MapPin
                  size={17}
                  className="mt-0.5 shrink-0 text-[#A46A4C]"
                />

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-[#7A806F]">
                    Location
                  </p>

                  <p className="mt-1 break-words text-sm font-semibold text-[#1F3D2E]">
                    {patient.address ||
                      "Not recorded"}
                  </p>
                </div>
              </div>

            </div>
          </div>
        </section>

        {/* =====================================================
            MEDICAL HISTORY & CLINICAL SUMMARY
            ===================================================== */}

        <section className="rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm md:p-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4E2CE] bg-[#EEF3EA] text-[#3F684F]">
                <HeartPulse size={20} />
              </div>

              <div>
                <h3 className="text-base font-semibold text-[#173F32]">
                  Medical History & Care Considerations
                </h3>

                <p className="mt-0.5 text-xs text-[#7A806F]">
                  Clinical information and precautions for therapy care
                </p>
              </div>
            </div>

            {emrSummary?.medicalRecord?.prakritiDominant && (
              <span className="inline-flex w-fit items-center rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1 text-xs font-semibold text-amber-800">
                Prakriti: {emrSummary.medicalRecord.prakritiDominant}
              </span>
            )}
          </div>

          {/* Allergies and Precautions */}
          {emrSummary?.medicalRecord?.allergies && emrSummary.medicalRecord.allergies.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-xs text-rose-800">
              <span className="font-semibold">⚠ Therapy Precaution (Allergies):</span>
              <span>{emrSummary.medicalRecord.allergies.join(", ")}</span>
            </div>
          )}

          {/* Chronic Conditions */}
          {emrSummary?.medicalRecord?.chronicConditions && emrSummary.medicalRecord.chronicConditions.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#766F63]">Chronic Conditions:</span>
              {emrSummary.medicalRecord.chronicConditions.map((cond, cIdx) => (
                <span
                  key={cIdx}
                  className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900"
                >
                  {cond}
                </span>
              ))}
            </div>
          )}

          <div className="mt-5 rounded-xl border border-[#E5E8DC] bg-[#F8F6F0] p-4 sm:p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1F3D2E]">
              Clinical Summary
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#4F594C]">
              {emrSummary?.medicalRecord?.clinicalObservations ||
                patient.medicalHistory ||
                "No medical history has been recorded."}
            </p>
          </div>

          {/* Latest Doctor Clinical Note & Observation Button */}
          {emrSummary?.consultationNotes && emrSummary.consultationNotes.length > 0 && (
            <div className="mt-6 border-t border-[#EEF0EA] pt-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#1F3D2E]">
                  Consultation Notes & Doctor Instructions
                </span>
              </div>
              <div className="space-y-3.5">
                {emrSummary.consultationNotes.slice(0, 2).map((note) => (
                  <div key={note.id} className="rounded-xl border border-[#E4E7DC] bg-[#FAF9F5] p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <span className="text-sm font-semibold text-[#173F32]">
                        {note.doctorName}: {note.diagnosis}
                      </span>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-xs font-medium text-[#7A806F]">{note.consultationDate}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setObservingNote(note);
                            setIsObservationModalOpen(true);
                          }}
                          className="inline-flex items-center rounded-lg bg-[#1F3D2E] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#2C5340]"
                        >
                          + Record Observation
                        </button>
                      </div>
                    </div>
                    {note.treatmentRecommendations && (
                      <p className="mt-2.5 text-xs leading-relaxed text-[#4E463D]">
                        <strong className="text-[#1F3D2E]">Treatment Plan:</strong> {note.treatmentRecommendations}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* =====================================================
            THERAPY OVERVIEW
            ===================================================== */}

        <section>
          <div className="mb-4">
            <h3 className="text-lg font-semibold tracking-tight text-[#173F32]">
              Therapy Overview
            </h3>

            <p className="mt-1 text-sm text-[#7A806F]">
              Summary of this patient's therapy sessions.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">

            <div className="h-full rounded-2xl border border-[#D5E1F0] bg-[#EAF1F8] p-6 shadow-sm transition duration-200 hover:border-[#C2D4EB] hover:bg-[#E3ECF6] hover:shadow-md">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#365F91]">
                    Total Sessions
                  </p>

                  <p className="mt-2.5 text-3xl font-bold tracking-tight text-[#365F91]">
                    {sessionsLoading
                      ? "—"
                      : sessions.length}
                  </p>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D9E6F3] text-[#365F91]">
                  <CalendarDays size={20} />
                </div>
              </div>
            </div>

            <div className="h-full rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-6 shadow-sm transition duration-200 hover:border-[#DFCEB3] hover:bg-[#EFE6D8] hover:shadow-md">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#936B3D]">
                    Scheduled
                  </p>

                  <p className="mt-2.5 text-3xl font-bold tracking-tight text-[#936B3D]">
                    {sessionsLoading
                      ? "—"
                      : upcomingSessions}
                  </p>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EADEC9] text-[#936B3D]">
                  <Clock3 size={20} />
                </div>
              </div>
            </div>

            <div className="h-full rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-6 shadow-sm transition duration-200 hover:border-[#BCD9CB] hover:bg-[#E2EFE9] hover:shadow-md">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#34765E]">
                    Completed
                  </p>

                  <p className="mt-2.5 text-3xl font-bold tracking-tight text-[#34765E]">
                    {sessionsLoading
                      ? "—"
                      : completedSessions}
                  </p>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE4] text-[#34765E]">
                  <CheckCircle2 size={20} />
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* =====================================================
            THERAPY SESSIONS
            ===================================================== */}

        <section className="rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm md:p-7">

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

            <div>
              <h3 className="text-lg font-semibold tracking-tight text-[#173F32]">
                Therapy Sessions
              </h3>

              <p className="mt-1 text-sm text-[#7A806F]">
                Scheduled and recorded therapy sessions for
                this patient.
              </p>
            </div>

            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#D4E2CE] bg-[#EEF3EA] px-3.5 py-1.5 text-xs font-semibold text-[#3F684F]">
              <CalendarDays size={14} />

              {sessionsLoading
                ? "Loading..."
                : `${sessions.length} sessions`}
            </div>
          </div>

          {/* STATUS ERROR */}

          {statusError && (
            <div className="mt-5 rounded-xl border border-[#E6C9C9] bg-[#FFF8F8] p-4">
              <p className="text-sm font-medium text-[#8A3F3F]">
                {statusError}
              </p>
            </div>
          )}

          {/* SESSION ERROR */}

          {sessionsError && (
            <div className="mt-5 rounded-xl border border-[#E6C9C9] bg-[#FFF8F8] p-4">
              <p className="text-sm font-medium text-[#8A3F3F]">
                {sessionsError}
              </p>
            </div>
          )}

          {/* SESSION LOADING */}

          {sessionsLoading && (
            <div className="mt-6 space-y-4">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="animate-pulse rounded-2xl border border-[#E5E8DE] bg-[#FAFBF8] p-5 md:p-6"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-4">
                      <div className="h-11 w-11 rounded-xl bg-[#E8EBE3]" />
                      <div className="space-y-2">
                        <div className="h-4 w-40 rounded bg-[#E8EBE3]" />
                        <div className="h-3 w-28 rounded bg-[#EEF0EA]" />
                      </div>
                    </div>
                    <div className="h-9 w-36 rounded-full bg-[#EEF0EA]" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* SESSION LIST */}

          {!sessionsLoading &&
            !sessionsError &&
            sessions.length > 0 && (
              <div className="mt-6 space-y-5">

                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className="rounded-2xl border border-[#E4E7DC] bg-[#FCFCF9] p-5 shadow-xs transition duration-200 hover:border-[#C9D2C4] hover:shadow-sm md:p-6"
                  >

                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-[1.2fr_1.4fr_auto] lg:items-center">

                      {/* THERAPY */}

                      <div className="flex min-w-0 items-start gap-4">

                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4E2CE] bg-[#EEF3EA] text-[#3F684F]">
                          <HeartPulse size={20} />
                        </div>

                        <div className="min-w-0">
                          <h4 className="break-words text-base font-semibold text-[#173F32]">
                            {session.therapyName}
                          </h4>

                          <p className="mt-1 text-xs font-medium text-[#7A806F]">
                            Day {session.dayNumber}
                            {" • "}
                            Session{" "}
                            {session.sequenceOrder}
                          </p>
                        </div>

                      </div>

                      {/* DATE / TIME */}

                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">

                        <div className="flex items-start gap-3 rounded-xl border border-[#ECEFE6] bg-white px-3.5 py-2.5">
                          <CalendarDays
                            size={16}
                            className="mt-0.5 shrink-0 text-[#A46A4C]"
                          />

                          <div className="min-w-0">
                            <p className="text-[11px] font-medium uppercase tracking-wide text-[#7A806F]">
                              Date
                            </p>

                            <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                              {formatDate(
                                session.sessionDate
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-3 rounded-xl border border-[#ECEFE6] bg-white px-3.5 py-2.5">
                          <Clock3
                            size={16}
                            className="mt-0.5 shrink-0 text-[#A46A4C]"
                          />

                          <div className="min-w-0">
                            <p className="text-[11px] font-medium uppercase tracking-wide text-[#7A806F]">
                              Time
                            </p>

                            <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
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
                        </div>

                      </div>

                      {/* STATUS CONTROL */}

                      <div className="flex flex-col items-start gap-1.5 md:col-span-2 lg:col-span-1 lg:items-end">

                        <span className="text-[11px] font-medium uppercase tracking-wide text-[#7A806F]">
                          Status
                        </span>

                        <div className="relative">

                          <select
                            value={session.status}
                            disabled={
                              updatingSessionId ===
                              session.id
                            }
                            onChange={(event) =>
                              handleStatusChange(
                                session,
                                event.target
                                  .value as TherapySessionStatus
                              )
                            }
                            className={`appearance-none rounded-full border-0 py-2 pl-9 pr-9 text-xs font-semibold outline-none transition focus:ring-2 focus:ring-[#C8D8C4] disabled:cursor-wait disabled:opacity-60 ${getStatusClasses(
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

                          <div className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 items-center">
                            {updatingSessionId ===
                            session.id ? (
                              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            ) : (
                              getStatusIcon(
                                session.status
                              )
                            )}
                          </div>

                          <ChevronDown
                            size={14}
                            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
                          />

                        </div>

                      </div>

                    </div>

                    {/* DURATION / NOTES */}

                    <div className="mt-5 flex flex-col gap-3 border-t border-[#EEF0EA] pt-4">

                      <div>
                        <span className="inline-flex items-center gap-2 rounded-lg border border-[#E3E8DB] bg-[#F4F6F0] px-3 py-1.5 text-xs text-[#647065]">
                          <Clock3 size={14} className="text-[#A46A4C]" />
                          Planned duration:
                          <span className="font-semibold text-[#1F3D2E]">
                            {session.plannedDurationMinutes}{" "}
                            minutes
                          </span>
                        </span>
                      </div>

                      {session.notes && (
                        <div className="rounded-xl border border-[#EAE8DF] bg-[#F8F6F0] px-4 py-3 text-xs leading-relaxed text-[#5F665B]">
                          {session.notes}
                        </div>
                      )}

                    </div>

                    {/* DAILY PROGRESS ASSESSMENT ACTION */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D8E5D4] bg-[#EEF3EA]/75 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Activity size={15} className="text-[#3F684F]" />
                        <span className="text-xs font-semibold text-[#1F3D2E]">
                          Daily Progress Assessment
                        </span>
                        {session.status === "COMPLETED" && getAssessmentForSession(session.id) && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            <CheckCircle2 size={11} /> Recorded
                          </span>
                        )}
                        {session.status === "COMPLETED" && getAssessmentForSession(session.id)?.reviewedByDoctorName && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-semibold text-sky-800">
                            <Stethoscope size={11} /> Dr. Reviewed ({getAssessmentForSession(session.id)?.improvementPercentage ?? 0}%)
                          </span>
                        )}
                      </div>

                      {(() => {
                        const isAssigned = isAssignedToCurrentTherapist(session);
                        const existingAssessment = getAssessmentForSession(session.id);

                        if (session.status !== "COMPLETED") {
                          return (
                            <span className="text-[11px] italic text-[#7A806F]">
                              Session must be marked Completed to record progress assessment
                            </span>
                          );
                        }

                        if (!session.therapistId) {
                          return (
                            <span className="inline-flex items-center rounded-md border border-[#EFE5C8] bg-[#FDF9ED] px-2.5 py-1 text-[11px] font-medium text-[#9A7B38]">
                              Therapist unassigned
                            </span>
                          );
                        }

                        if (!isAssigned) {
                          return (
                            <span className="inline-flex items-center rounded-md border border-[#E2E6DE] bg-[#F4F6F2] px-2.5 py-1 text-[11px] font-medium text-[#7A806F]">
                              Assigned to another therapist
                            </span>
                          );
                        }

                        // Session is COMPLETED and assigned to currently logged-in therapist:
                        if (existingAssessment) {
                          return (
                            <button
                              type="button"
                              onClick={() => handleOpenAssessment(session)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#3F684F] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1F3D2E] shadow-xs transition hover:bg-[#EEF3EA]"
                            >
                              <FileCheck2 size={13} className="text-[#3F684F]" />
                              View / Edit Assessment
                            </button>
                          );
                        }

                        return (
                          <button
                            type="button"
                            onClick={() => handleOpenAssessment(session)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F3D2E] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#2A523D]"
                          >
                            <PlusCircle size={13} />
                            + Add Progress Assessment
                          </button>
                        );
                      })()}
                    </div>

                  </div>
                ))}

              </div>
            )}

          {/* EMPTY STATE */}

          {!sessionsLoading &&
            !sessionsError &&
            sessions.length === 0 && (
              <div className="mt-6 rounded-2xl border border-[#ECEFE6] bg-[#FAFBF7] px-6 py-12 text-center">

                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4E2CE] bg-[#EEF3EA] text-[#3F684F]">
                  <CalendarDays size={21} />
                </div>

                <h4 className="mt-4 text-sm font-semibold text-[#1F3D2E]">
                  No therapy sessions
                </h4>

                <p className="mx-auto mt-2 max-w-md text-sm text-[#7A806F]">
                  No therapy sessions are currently
                  recorded for this patient.
                </p>

              </div>
            )}

        </section>

        {/* =====================================================
            DAILY PROGRESS ASSESSMENTS HISTORY
            ===================================================== */}
        <section className="rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm md:p-7">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#A46A4C]">
                Clinical Tracking
              </p>
              <h3 className="mt-1.5 text-lg font-semibold tracking-tight text-[#173F32]">
                Daily Progress Assessments ({progressList.length})
              </h3>
              <p className="mt-1 text-sm text-[#7A806F]">
                Longitudinal therapy response, symptoms reported, and doctor clinical review.
              </p>
            </div>
          </div>

          {progressLoading ? (
            <div className="mt-6 rounded-xl border border-[#ECEFE6] bg-[#FAFBF7] py-10 text-center text-xs font-medium text-[#7A806F]">
              Loading progress records...
            </div>
          ) : progressList.length > 0 ? (
            <div className="mt-6 space-y-5">
              {progressList.map((prog) => (
                <div
                  key={prog.id}
                  className="rounded-2xl border border-[#E4E7DC] bg-[#FCFCF9] p-5 shadow-xs transition hover:border-[#C9D2C4] md:p-6"
                >
                  <div className="flex flex-col gap-3 border-b border-[#ECEFE6] pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4E2CE] bg-[#EEF3EA] text-[#3F684F]">
                        <Activity size={18} />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-sm font-bold text-[#173F32]">
                            Day {prog.dayNumber} Assessment
                          </span>
                          {prog.therapyName && (
                            <span className="text-xs font-semibold text-[#3F684F]">
                              • {prog.therapyName}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#7A806F]">
                          {formatDate(prog.assessmentDate)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {prog.reviewedByDoctorName ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                          <Stethoscope size={13} />
                          Reviewed by {prog.reviewedByDoctorName}
                          {prog.improvementPercentage !== null && prog.improvementPercentage !== undefined && (
                            <span className="font-bold">({prog.improvementPercentage}%)</span>
                          )}
                        </span>
                      ) : (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                          Pending Doctor Review
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-5 text-xs leading-relaxed lg:grid-cols-2">
                    <div className="space-y-2.5 rounded-xl border border-[#E6EAE0] bg-white p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3F684F]">
                        Therapist Observations
                      </p>

                      {prog.symptoms && (
                        <p className="text-[#4E554B]">
                          <strong className="text-[#173F32]">Reported Symptoms:</strong> {prog.symptoms}
                        </p>
                      )}
                      <p className="text-[#4E554B]">
                        <strong className="text-[#173F32]">Therapist Observations:</strong> {prog.observations}
                      </p>
                      {prog.therapyResponse && (
                        <p className="text-[#4E554B]">
                          <strong className="text-[#173F32]">Therapy Response:</strong>{" "}
                          <span className="inline-block rounded-md border border-[#D4E2CE] bg-[#EEF3EA] px-2 py-0.5 font-semibold text-[#2F6B46]">
                            {prog.therapyResponse}
                          </span>
                        </p>
                      )}
                      {prog.discomfortSideEffects && (
                        <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-800">
                          <strong>Discomfort / Adverse Signs:</strong> {prog.discomfortSideEffects}
                        </p>
                      )}
                      {prog.notesForDoctor && (
                        <p className="rounded-lg border border-[#E3ECE0] bg-[#F5F8F3] p-2.5 text-[#1F3D2E]">
                          <strong>Notes for Doctor:</strong> {prog.notesForDoctor}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2.5 rounded-xl border border-[#E5E3D8] bg-[#F8F6F0] p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A46A4C]">
                        <Stethoscope size={14} className="text-[#3F684F]" />
                        Doctor Clinical Evaluation
                      </div>
                      {prog.reviewedByDoctorName ? (
                        <div className="space-y-2 text-[#4E463D]">
                          {prog.clinicalAssessment && (
                            <p>
                              <strong className="text-[#173F32]">Assessment:</strong> {prog.clinicalAssessment}
                            </p>
                          )}
                          {prog.treatmentAdjustments && (
                            <p>
                              <strong className="text-[#173F32]">Adjustments:</strong> {prog.treatmentAdjustments}
                            </p>
                          )}
                          {prog.nextRecommendation && (
                            <p>
                              <strong className="text-[#173F32]">Next Advice:</strong> {prog.nextRecommendation}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="italic text-[#7A806F]">
                          Awaiting doctor consultation and progress evaluation.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-[#ECEFE6] bg-[#FAFBF7] px-6 py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4E2CE] bg-[#EEF3EA] text-[#3F684F]">
                <Activity size={20} />
              </div>
              <p className="mt-3 text-sm font-medium text-[#7A806F]">
                No daily progress assessments recorded yet for this patient.
              </p>
            </div>
          )}
        </section>

        {/* =====================================================
            CARE STATUS
            ===================================================== */}

        <section className="grid grid-cols-1 gap-5 md:grid-cols-3">

          <div className="h-full rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-5 shadow-sm transition duration-200 hover:border-[#BCD9CB] hover:shadow-md sm:p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE4] text-[#34765E]">
                <CalendarDays size={20} />
              </div>

              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#4A7565]">
                  Care Status
                </p>

                <p className="mt-1 text-base font-bold text-[#173F32]">
                  Active Assignment
                </p>
              </div>
            </div>
          </div>

          <div className="h-full rounded-2xl border border-[#D5E1F0] bg-[#EAF1F8] p-5 shadow-sm transition duration-200 hover:border-[#C2D4EB] hover:shadow-md sm:p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D9E6F3] text-[#365F91]">
                <UserRound size={20} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#4E6D94]">
                  Patient
                </p>

                <p className="mt-1 truncate text-base font-bold text-[#173F32]">
                  {patient.fullName}
                </p>
              </div>
            </div>
          </div>

          <div className="h-full rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-5 shadow-sm transition duration-200 hover:border-[#DFCEB3] hover:shadow-md sm:p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EADEC9] text-[#A46A4C]">
                <HeartPulse size={20} />
              </div>

              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#7E5D38]">
                  Active Sessions
                </p>

                <p className="mt-1 text-base font-bold text-[#173F32]">
                  {sessionsLoading
                    ? "—"
                    : inProgressSessions > 0
                    ? `${inProgressSessions} in progress`
                    : `${upcomingSessions} scheduled`}
                </p>
              </div>
            </div>
          </div>

        </section>

        {/* Therapy Observation Modal */}
        <TherapyObservationModal
          isOpen={isObservationModalOpen}
          onClose={() => {
            setIsObservationModalOpen(false);
            setObservingNote(null);
          }}
          note={observingNote}
          onSave={async (noteId: string, data: AddTherapyObservationRequest) => {
            await addTherapyObservation(noteId, data);
            if (patient?.id) {
              const updatedEmr = await getPatientEMR(patient.id);
              setEmrSummary(updatedEmr);
            }
          }}
        />

        {/* Daily Progress Assessment Modal */}
        {selectedSessionForAssessment && patient && (
          <TherapistProgressAssessmentModal
            isOpen={isAssessmentModalOpen}
            onClose={() => {
              setIsAssessmentModalOpen(false);
              setSelectedSessionForAssessment(null);
              setSelectedAssessmentForEdit(null);
            }}
            session={selectedSessionForAssessment}
            patient={patient}
            existingAssessment={selectedAssessmentForEdit}
            onSaveSuccess={(saved) => {
              setProgressList((prev) => {
                const existingIndex = prev.findIndex((p) => p.id === saved.id);
                if (existingIndex >= 0) {
                  const updated = [...prev];
                  updated[existingIndex] = saved;
                  return updated;
                }
                return [saved, ...prev];
              });
            }}
          />
        )}

      </div>
    </div>
  );
}

export default TherapistPatientDetailsPage;