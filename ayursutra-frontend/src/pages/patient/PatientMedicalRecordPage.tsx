
import { useEffect, useState, useCallback } from "react";
import {
  FileText,
  HeartPulse,
  Sparkles,
  CalendarDays,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import { getMyEMR } from "../../services/emr/emrService";
import type { PatientEMRSummaryResponse } from "../../types/emr";
import { PatientOverviewBanner } from "../../components/emr/PatientOverviewBanner";
import { MedicalHistorySection } from "../../components/emr/MedicalHistorySection";
import { AyurvedicAssessmentSection } from "../../components/emr/AyurvedicAssessmentSection";
import { ClinicalNotesTimeline } from "../../components/emr/ClinicalNotesTimeline";
import { ConnectedTherapyHistorySection } from "../../components/emr/ConnectedTherapyHistorySection";

export default function PatientMedicalRecordPage() {
  const [summary, setSummary] = useState<PatientEMRSummaryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  const [activeTab, setActiveTab] = useState<
    "summary" | "notes" | "history" | "ayurveda" | "therapies"
  >("summary");

  const loadRecord = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getMyEMR();
      setSummary(data);
    } catch (err: any) {
      console.error("Failed to load personal medical record:", err);
      setError(
        err?.response?.data?.message || err?.message || "Unable to load medical records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecord();
  }, [loadRecord]);

  if (loading) {
    return (
      <div className="min-h-full bg-[#F8F6F0] p-6 lg:p-8">
        <div className="flex min-h-[500px] items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-3 border-[#D8D2C3] border-t-[#1F3D2E]" />
            <p className="mt-4 text-sm font-medium text-[#173F32]">
              Loading your electronic health record...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !summary || !summary.patient) {
    return (
      <div className="min-h-full bg-[#F8F6F0] p-6 lg:p-8">
        <div className="rounded-2xl border border-[#D8D2C3] bg-[#FFFDF8] p-12 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-[#173F32]">Medical Record Unavailable</h2>
          <p className="mt-2 text-sm text-[#665849]">
            {error || "Could not retrieve medical record."}
          </p>
          <button
            onClick={loadRecord}
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#1F3D2E] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#294C3A] cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const {
    patient,
    medicalRecord,
    consultationNotes,
    therapyPlans,
    therapySessions,
    dietPlans,
    progressRecords,
    appointments,
  } = summary;

  return (
    <div className="min-h-full space-y-6 bg-[#F8F6F0] p-6 lg:p-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
            YOUR HEALTH RECORD
          </p>
          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[30px]">
            My Electronic Medical Record (EMR)
          </h1>
          <p className="mt-1 text-sm text-[#6B7468]">
            Your medical history, consultations and Ayurvedic health records.
          </p>
        </div>

        <button
          type="button"
          onClick={loadRecord}
          aria-label="Refresh medical record"
          title="Refresh medical record"
          disabled={loading}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#D4DFCD] bg-[#EEF1E8] text-[#1F3D2E] shadow-2xs transition hover:border-[#B6C5B0] hover:bg-[#E1EADF] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Patient Overview Banner */}
      <PatientOverviewBanner
        patient={patient}
        medicalRecord={medicalRecord}
        canEdit={false}
      />

      {/* Tab Navigation */}
      <div className="flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto border-b border-[#D8D2C3] pt-2 scrollbar-thin">
        <button
          onClick={() => setActiveTab("summary")}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-t-xl border-b-2 px-3.5 py-2.5 text-xs transition sm:text-[13px] cursor-pointer ${
            activeTab === "summary"
              ? "border-[#1F3D2E] bg-[#EEF1E8]/70 font-semibold text-[#1F3D2E]"
              : "border-transparent font-medium text-[#665849] hover:bg-[#F3F5EC] hover:text-[#1F3D2E]"
          }`}
        >
          <ShieldCheck size={15} />
          Overview & Prescriptions
        </button>

        <button
          onClick={() => setActiveTab("notes")}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-t-xl border-b-2 px-3.5 py-2.5 text-xs transition sm:text-[13px] cursor-pointer ${
            activeTab === "notes"
              ? "border-[#1F3D2E] bg-[#EEF1E8]/70 font-semibold text-[#1F3D2E]"
              : "border-transparent font-medium text-[#665849] hover:bg-[#F3F5EC] hover:text-[#1F3D2E]"
          }`}
        >
          <FileText size={15} />
          Doctor Consultations ({consultationNotes?.length || 0})
        </button>

        <button
          onClick={() => setActiveTab("history")}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-t-xl border-b-2 px-3.5 py-2.5 text-xs transition sm:text-[13px] cursor-pointer ${
            activeTab === "history"
              ? "border-[#1F3D2E] bg-[#EEF1E8]/70 font-semibold text-[#1F3D2E]"
              : "border-transparent font-medium text-[#665849] hover:bg-[#F3F5EC] hover:text-[#1F3D2E]"
          }`}
        >
          <HeartPulse size={15} />
          Medical History & Vitals
        </button>

        <button
          onClick={() => setActiveTab("ayurveda")}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-t-xl border-b-2 px-3.5 py-2.5 text-xs transition sm:text-[13px] cursor-pointer ${
            activeTab === "ayurveda"
              ? "border-[#1F3D2E] bg-[#EEF1E8]/70 font-semibold text-[#1F3D2E]"
              : "border-transparent font-medium text-[#665849] hover:bg-[#F3F5EC] hover:text-[#1F3D2E]"
          }`}
        >
          <Sparkles size={15} />
          Ayurvedic Constitution (Doshas)
        </button>

        <button
          onClick={() => setActiveTab("therapies")}
          className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-t-xl border-b-2 px-3.5 py-2.5 text-xs transition sm:text-[13px] cursor-pointer ${
            activeTab === "therapies"
              ? "border-[#1F3D2E] bg-[#EEF1E8]/70 font-semibold text-[#1F3D2E]"
              : "border-transparent font-medium text-[#665849] hover:bg-[#F3F5EC] hover:text-[#1F3D2E]"
          }`}
        >
          <CalendarDays size={15} />
          Therapies & Visits
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "summary" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#D8D2C3] bg-[#FFFDF8] p-5 shadow-sm sm:p-6">
            <h3 className="border-b border-[#E8E5DA] pb-3.5 text-base font-semibold tracking-tight text-[#173F32]">
              Active Doctor Prescriptions & Formulations
            </h3>

            {consultationNotes &&
            consultationNotes.some((n) => n.prescribedMedicines?.length > 0) ? (
              <div className="mt-4 space-y-4">
                {consultationNotes.map((note) => {
                  if (!note.prescribedMedicines || note.prescribedMedicines.length === 0) {
                    return null;
                  }

                  return (
                    <div
                      key={note.id}
                      className="rounded-xl border border-[#E2DED2] bg-[#F8F6F0]/80 p-4 text-xs"
                    >
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E1D6] pb-2.5">
                        <span className="text-[13px] font-semibold text-[#1F3D2E]">
                          Prescribed by {note.doctorName} on {note.consultationDate}
                        </span>
                        <span className="rounded-lg border border-[#DCE2D4] bg-white px-2.5 py-1 text-[11px] font-medium text-[#6B7468]">
                          Diagnosis: {note.diagnosis}
                        </span>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {note.prescribedMedicines.map((med, mIdx) => (
                          <div
                            key={mIdx}
                            className="rounded-xl border border-[#DCE2D4] bg-white p-3.5 shadow-2xs transition hover:border-[#9EB49E] hover:shadow-sm"
                          >
                            <span className="block text-sm font-semibold text-[#173F32]">
                              {med.medicineName}
                            </span>
                            <span className="mt-1 block text-xs font-medium text-[#6B7468]">
                              {med.formulation || "Formulation"} • {med.dosage}
                            </span>
                            <span className="mt-2 inline-block rounded-md bg-[#EEF1E8] px-2 py-0.5 text-[11px] font-semibold text-[#1F3D2E]">
                              Timing: {med.timing}
                            </span>
                            {med.instructions && (
                              <p className="mt-2 text-xs leading-relaxed italic text-[#766F63]">
                                {med.instructions}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-dashed border-[#D8D2C3] bg-[#F8F6F0]/60 px-4 py-6 text-center text-xs italic text-[#766F63]">
                No active prescriptions on record.
              </p>
            )}
          </div>

          <ConnectedTherapyHistorySection
            therapyPlans={therapyPlans || []}
            therapySessions={therapySessions || []}
            dietPlans={dietPlans || []}
            progressRecords={progressRecords || []}
            appointments={appointments || []}
          />
        </div>
      )}

      {activeTab === "notes" && (
        <ClinicalNotesTimeline
          notes={consultationNotes || []}
          currentUserId={patient.userId}
          userRole="PATIENT"
        />
      )}

      {activeTab === "history" && (
        <MedicalHistorySection medicalRecord={medicalRecord} canEdit={false} />
      )}

      {activeTab === "ayurveda" && (
        <AyurvedicAssessmentSection
          medicalRecord={medicalRecord}
          patientId={patient.id}
          canAssess={false}
        />
      )}

      {activeTab === "therapies" && (
        <ConnectedTherapyHistorySection
          therapyPlans={therapyPlans || []}
          therapySessions={therapySessions || []}
          dietPlans={dietPlans || []}
          progressRecords={progressRecords || []}
          appointments={appointments || []}
        />
      )}
    </div>
  );
}
