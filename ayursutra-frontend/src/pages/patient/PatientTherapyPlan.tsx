
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  FileText,
  Loader2,
  Printer,
  AlertCircle,
} from "lucide-react";

import {
  getMyTherapyPlans,
} from "../../services/therapyPlan/therapyPlanService";

import type {
  TherapyPlan,
} from "../../services/therapyPlan/therapyPlanService";

import {
  getMyPatientProfile,
} from "../../services/patient/patientService";

import type {
  PatientProfile,
} from "../../services/patient/patientService";

import {
  printAyurvedicPrescription,
} from "../../utils/pdfExport";

function PatientTherapyPlan() {
  const [plans, setPlans] = useState<TherapyPlan[]>([]);
  const [patient, setPatient] = useState<PatientProfile | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [profileError, setProfileError] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setError("");
      setProfileError("");

      const [plansResult, profileResult] = await Promise.allSettled([
        getMyTherapyPlans(),
        getMyPatientProfile(),
      ]);

      if (plansResult.status === "fulfilled") {
        setPlans(plansResult.value);
      } else {
        console.error("Unable to fetch therapy plans:", plansResult.reason);
        setError("Unable to load your therapy plans. Please try again later.");
      }

      if (profileResult.status === "fulfilled") {
        setPatient(profileResult.value);
      } else {
        console.error("Unable to fetch patient profile:", profileResult.reason);
        setPatient(null);
        setProfileError(
          "Your patient profile could not be loaded. Please update your profile before printing the prescription."
        );
      }

      setLoading(false);
    };

    fetchData();
  }, []);

  const formatDate = (date: string) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusStyle = (status: string) => {
    switch (status?.toUpperCase()) {
      case "ACTIVE":
        return "bg-[#E4EFE8] text-[#1F5439]";

      case "COMPLETED":
        return "border border-[#B7D3BF] bg-[#D7EBDD] text-[#173F32]";

      case "CANCELLED":
        return "bg-[#FBECEB] text-[#9A3F36]";

      case "PLANNED":
        return "bg-[#F6EDE5] text-[#965C3A]";

      default:
        return "bg-[#EFF2EC] text-[#5C665B]";
    }
  };

  const handlePrint = (plan: TherapyPlan) => {
    if (!patient) {
      setProfileError(
        "Patient profile is required to print the prescription."
      );
      return;
    }

    printAyurvedicPrescription({
      patientName: patient.fullName || "—",
      patientAge: patient.age ?? undefined,
      patientGender: patient.gender ?? undefined,
      patientPhone: patient.phone || undefined,
      primaryDosha: patient.primaryDosha || undefined,
      therapyPlanName: plan.planName,
      diagnosis: plan.diagnosis || undefined,

      therapies: plan.therapies
        .slice()
        .sort(
          (a, b) =>
            a.day - b.day ||
            a.sequenceOrder - b.sequenceOrder
        )
        .map((therapy) => ({
          name: therapy.therapyName,
          duration: `${therapy.durationMinutes} Mins`,
          frequency: `Day ${therapy.day} · Sequence ${therapy.sequenceOrder}`,
        })),
    });
  };

  if (loading) {
    return (
      <div className="min-h-full bg-[#F8F6F0] p-6 lg:p-8">
        <div className="flex min-h-[500px] items-center justify-center">
          <div className="text-center">
            <Loader2 size={32} className="mx-auto animate-spin text-[#1F3D2E]" />
            <span className="mt-4 block text-sm font-medium text-[#173F32]">
              Preparing your treatment journey...
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full space-y-6 bg-[#F8F6F0] p-6 text-[#173F32] lg:p-8">

      {/* Page Header */}
      <section>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
          YOUR TREATMENT PLAN
        </p>

        <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[30px]">
          My Therapy Plan
        </h1>

        <p className="mt-1 text-sm text-[#6B7468]">
          Your personalized Panchakarma schedule, daily therapies, and clinical guidance.
        </p>
      </section>

      {/* Errors */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-[#E6C7C1] bg-[#FDF0ED] px-4 py-3 text-sm font-medium text-[#914D43]">
          <AlertCircle size={17} className="mt-0.5 shrink-0 text-[#A24136]" />
          <span>{error}</span>
        </div>
      )}

      {profileError && (
        <div className="flex items-start gap-3 rounded-xl border border-[#E7D5AE] bg-[#FBF6E8] px-4 py-3 text-sm font-medium text-[#7F642B]">
          <AlertCircle size={17} className="mt-0.5 shrink-0 text-[#8E6F2D]" />
          <span>{profileError}</span>
        </div>
      )}

      {/* Empty State */}
      {!error && plans.length === 0 && (
        <section className="rounded-2xl border border-[#D8D2C3] bg-[#FFFDF8] px-6 py-12 shadow-sm sm:px-10">
          <div className="mx-auto max-w-md text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF1E8] text-[#1F3D2E]">
              <FileText size={22} />
            </div>

            <h2 className="mt-4 text-lg font-semibold text-[#173F32]">
              Your wellness journey starts here
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-[#665849]">
              Your personalized therapy plan will appear here
              once your doctor creates and assigns one to you.
            </p>

            <div className="mt-6 rounded-xl border border-[#E5E1D6] bg-[#F8F6F0] p-4 text-left">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A46A4C]">
                What happens next
              </p>

              <p className="mt-1.5 text-sm leading-6 text-[#665849]">
                Your doctor will prepare a treatment plan based
                on your consultation and assessment.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Therapy Plans */}
      {plans.length > 0 && (
        <div className="space-y-6">
          {plans.map((plan) => {
            const sortedTherapies = plan.therapies
              .slice()
              .sort(
                (a, b) =>
                  a.day - b.day ||
                  a.sequenceOrder - b.sequenceOrder
              );

            return (
              <section
                key={plan.id}
                className="overflow-hidden rounded-2xl border border-[#D4DFCD] bg-[#FFFDF8] shadow-sm"
              >
                {/* Treatment Plan Overview */}
                <div className="border-b border-[#D4DFCD] bg-[#EAF0E3] p-5 sm:p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5C7058]">
                        YOUR PERSONALIZED PLAN
                      </p>

                      <h2 className="mt-1 break-words text-lg font-semibold tracking-tight text-[#1F3D2E] sm:text-xl">
                        {plan.planName}
                      </h2>

                      {plan.diagnosis && (
                        <p className="mt-2 inline-block max-w-full break-words rounded-lg border border-[#D4DFCD] bg-[#F8F6F0] px-3 py-1.5 text-sm text-[#665849]">
                          <span className="font-medium text-[#A46A4C]">
                            Diagnosis:
                          </span>{" "}
                          {plan.diagnosis}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${getStatusStyle(
                          plan.status
                        )}`}
                      >
                        {plan.status}
                      </span>

                      <button
                        onClick={() => handlePrint(plan)}
                        disabled={!patient}
                        title={
                          !patient
                            ? "Patient profile unavailable"
                            : "Print prescription"
                        }
                        className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#294C3A] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                      >
                        <Printer size={15} />
                        Print Prescription
                      </button>
                    </div>
                  </div>
                </div>

                {/* Compact Dates Timeline */}
                <div className="border-b border-[#E5E1D6] bg-[#F8F6F0]/75 px-5 py-4 sm:px-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                    <div className="flex items-center gap-2.5">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#1F3D2E]" />
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#766F63]">
                          Start Date
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-[#173F32]">
                          {formatDate(plan.startDate)}
                        </p>
                      </div>
                    </div>

                    <div className="hidden flex-1 items-center gap-2 sm:flex">
                      <span className="h-px flex-1 bg-[#D8D2C3]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-[#A46A4C]" />
                      <span className="h-px flex-1 bg-[#D8D2C3]" />
                    </div>

                    <div className="flex items-center gap-2.5 sm:flex-row-reverse sm:text-right">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#A46A4C]" />
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#766F63]">
                          End Date
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-[#173F32]">
                          {formatDate(plan.endDate)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Planned Therapies */}
                <div className="p-5 sm:p-6">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-bold text-[#173F32] sm:text-base">
                      Planned Therapies
                    </h3>

                    <span className="shrink-0 rounded-full bg-[#EEF1E8] px-3 py-1 text-xs font-semibold text-[#1F3D2E]">
                      {plan.therapies.length}{" "}
                      {plan.therapies.length === 1
                        ? "Therapy"
                        : "Therapies"}
                    </span>
                  </div>

                  {sortedTherapies.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D8D2C3] bg-[#F8F6F0]/60 px-5 py-7 text-center">
                      <p className="text-sm text-[#766F63]">
                        No therapies have been added to this plan yet.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#ECEFE6] overflow-hidden rounded-xl border border-[#E5E1D6] bg-white">
                      {sortedTherapies.map((therapy, index) => (
                        <div
                          key={`${therapy.therapyId}-${therapy.day}-${index}`}
                          className="flex flex-col gap-3 px-4 py-3.5 transition hover:bg-[#F8F6F0]/60 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <span className="inline-flex h-8 w-16 shrink-0 items-center justify-center rounded-lg bg-[#EEF1E8] text-xs font-semibold text-[#1F3D2E]">
                              Day {therapy.day}
                            </span>

                            <h4 className="min-w-0 break-words text-sm font-semibold text-[#173F32] sm:text-[15px]">
                              {therapy.therapyName}
                            </h4>
                          </div>

                          <div className="flex shrink-0 items-center gap-4 text-xs text-[#665849] sm:justify-end">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F6F0] px-2.5 py-1 font-medium text-[#1F3D2E]">
                              <Clock3
                                size={13}
                                className="text-[#6B8771]"
                              />
                              {therapy.durationMinutes} min
                            </span>

                            <span className="font-medium text-[#766F63]">
                              Sequence {therapy.sequenceOrder}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Footer Note */}
      {plans.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#D8D2C3] bg-[#EEF1E8]/75 px-5 py-4 shadow-2xs">
          <CheckCircle2
            size={17}
            className="mt-0.5 shrink-0 text-[#1F3D2E]"
          />

          <p className="text-xs leading-6 text-[#374B3E] sm:text-sm">
            Your therapy plan is prepared by your care team.
            Follow the schedule prescribed by your doctor and
            consult them if you have any concerns.
          </p>
        </div>
      )}
    </div>
  );
}

export default PatientTherapyPlan;
