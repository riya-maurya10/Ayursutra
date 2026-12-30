import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileText,
  Layers3,
  ListChecks,
  Loader2,
  Printer,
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

  const summary = useMemo(() => {
    const totalPlans = plans.length;
    const activePlans = plans.filter(
      (plan) => plan.status?.toUpperCase() === "ACTIVE"
    ).length;
    const completedPlans = plans.filter(
      (plan) => plan.status?.toUpperCase() === "COMPLETED"
    ).length;
    const totalTherapies = plans.reduce(
      (sum, plan) => sum + (plan.therapies?.length ?? 0),
      0
    );

    return {
      totalPlans,
      activePlans,
      completedPlans,
      totalTherapies,
    };
  }, [plans]);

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
        return "border border-[#C2DEC9] bg-[#E4EFE8] text-[#1F5439]";

      case "COMPLETED":
        return "border border-[#B7D3BF] bg-[#D7EBDD] text-[#173F32]";

      case "CANCELLED":
        return "border border-[#EECAC6] bg-[#FBECEB] text-[#9A3F36]";

      case "PLANNED":
        return "border border-[#E6D4C4] bg-[#F6EDE5] text-[#965C3A]";

      default:
        return "border border-[#DDE3D8] bg-[#EFF2EC] text-[#5C665B]";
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

      therapies: (plan.therapies ?? [])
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
      <div className="min-h-full bg-[#F8F6F0] p-5 sm:p-6 lg:p-8">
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
    <div className="min-h-full space-y-6 bg-[#F8F6F0] p-5 text-[#173F32] sm:p-6 lg:p-8">
      {/* Page Header */}
      <section>
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
          YOUR TREATMENT JOURNEY
        </p>

        <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[30px]">
          My Therapy Plan
        </h1>

        <p className="mt-1 text-sm text-[#6B7468]">
          Your personalized Panchakarma schedule, daily therapies, and clinical guidance.
        </p>
      </section>

      {/* Summary Cards */}
      {!error && (
        <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {/* Total Plans */}
          <div className="flex h-full flex-col justify-between rounded-2xl border border-[#CCD8C2] bg-[#E1E9D7] p-4 shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C7058]">
                  Total Plans
                </p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#1F3D2E] tabular-nums sm:text-[28px]">
                  {summary.totalPlans}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D3DFC9] text-[#1F3D2E]">
                <ClipboardList size={18} />
              </div>
            </div>
            <p className="mt-2 text-xs text-[#6B7468]">
              Assigned treatment plans
            </p>
          </div>

          {/* Active Plans */}
          <div className="flex h-full flex-col justify-between rounded-2xl border border-[#C5DACE] bg-[#DCEAE1] p-4 shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#35634A]">
                  Active Plans
                </p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#1F3D2E] tabular-nums sm:text-[28px]">
                  {summary.activePlans}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#CDE0D4] text-[#1F5439]">
                <Activity size={18} />
              </div>
            </div>
            <p className="mt-2 text-xs text-[#547261]">
              Currently in progress
            </p>
          </div>

          {/* Completed Plans */}
          <div className="flex h-full flex-col justify-between rounded-2xl border border-[#C7D9E2] bg-[#DDE8EE] p-4 shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#45637A]">
                  Completed Plans
                </p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#1F3D2E] tabular-nums sm:text-[28px]">
                  {summary.completedPlans}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#CFDFE8] text-[#2F5B78]">
                <CheckCircle2 size={18} />
              </div>
            </div>
            <p className="mt-2 text-xs text-[#5C7384]">
              Finished treatment plans
            </p>
          </div>

          {/* Total Therapies */}
          <div className="flex h-full flex-col justify-between rounded-2xl border border-[#D6CCE6] bg-[#E5DFF0] p-4 shadow-2xs transition duration-200 hover:-translate-y-0.5 hover:shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#665685]">
                  Total Therapies
                </p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-[#1F3D2E] tabular-nums sm:text-[28px]">
                  {summary.totalTherapies}
                </p>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DAD2E9] text-[#5D4C7E]">
                <Layers3 size={18} />
              </div>
            </div>
            <p className="mt-2 text-xs text-[#706486]">
              Across all treatment plans
            </p>
          </div>
        </section>
      )}

      {/* Independent Error & Warning Messages */}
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
        <section className="rounded-2xl border border-[#E5E1D6] bg-[#FFFDF8] px-6 py-10 shadow-sm sm:px-8">
          <div className="mx-auto max-w-md text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
              <FileText size={22} />
            </div>

            <h2 className="mt-4 text-lg font-semibold text-[#173F32]">
              Your wellness journey starts here
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-[#6B7468]">
              Your personalized therapy plan will appear here
              once your doctor creates and assigns one to you.
            </p>

            <div className="mt-5 rounded-xl border border-[#E5E1D6] bg-[#F8F6F0] p-4 text-left">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A46A4C]">
                What happens next
              </p>

              <p className="mt-1.5 text-sm leading-6 text-[#6B7468]">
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
            const therapiesList = plan.therapies ?? [];
            const sortedTherapies = therapiesList
              .slice()
              .sort(
                (a, b) =>
                  a.day - b.day ||
                  a.sequenceOrder - b.sequenceOrder
              );

            return (
              <section
                key={plan.id}
                className="overflow-hidden rounded-2xl border border-[#D7E0D0] bg-[#FFFDF8] shadow-sm"
              >
                {/* Treatment Plan Overview Header */}
                <div className="border-b border-[#D7E0D0] bg-[#EAF0E3] p-5 sm:p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5C7058]">
                        PERSONALIZED TREATMENT PLAN
                      </p>

                      <h2 className="mt-1 break-words text-xl font-semibold tracking-tight text-[#1F3D2E] sm:text-2xl">
                        {plan.planName}
                      </h2>

                      {plan.diagnosis && (
                        <div className="mt-2.5 inline-flex max-w-full flex-wrap items-baseline gap-1.5 rounded-lg border border-[#E6D6C7] bg-[#F6EDE5]/90 px-3 py-1.5 text-sm text-[#173F32]">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#A46A4C]">
                            Diagnosis:
                          </span>
                          <span className="break-words font-medium text-[#173F32]">
                            {plan.diagnosis}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
                      <span
                        className={`inline-flex h-7 items-center rounded-full px-3 text-[11px] font-semibold uppercase tracking-wider ${getStatusStyle(
                          plan.status
                        )}`}
                      >
                        {plan.status}
                      </span>

                      <button
                        type="button"
                        onClick={() => handlePrint(plan)}
                        disabled={!patient}
                        title={
                          !patient
                            ? "Patient profile unavailable"
                            : "Print prescription"
                        }
                        className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#173F32] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Printer size={15} />
                        Print Prescription
                      </button>
                    </div>
                  </div>
                </div>

                {/* Treatment Timeline */}
                <div className="border-b border-[#E5E1D6] bg-[#FAF7F0] px-5 py-4 sm:px-6">
                  <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center sm:justify-between sm:gap-6">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EAF0E3] text-[#1F3D2E]">
                        <CalendarDays size={16} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B7468]">
                          Start Date
                        </p>
                        <p className="mt-0.5 truncate text-sm font-semibold text-[#173F32]">
                          {formatDate(plan.startDate)}
                        </p>
                      </div>
                    </div>

                    <div className="hidden flex-1 items-center gap-2 sm:flex">
                      <span className="h-px flex-1 bg-[#D8D2C3]" />
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#A46A4C]" />
                      <span className="h-px flex-1 bg-[#D8D2C3]" />
                    </div>

                    <div className="flex items-center gap-3 sm:flex-row-reverse sm:text-right">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F6EDE5] text-[#A46A4C]">
                        <CalendarDays size={16} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B7468]">
                          End Date
                        </p>
                        <p className="mt-0.5 truncate text-sm font-semibold text-[#173F32]">
                          {formatDate(plan.endDate)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Planned Therapies */}
                <div className="p-5 sm:p-6">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF0E3] text-[#1F3D2E]">
                        <ListChecks size={17} />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-[#173F32] sm:text-base">
                          Planned Therapies
                        </h3>
                        <p className="text-xs text-[#6B7468]">
                          Your day-wise treatment schedule
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-full bg-[#EAF0E3] px-3 py-1 text-xs font-semibold text-[#1F3D2E]">
                      {therapiesList.length}{" "}
                      {therapiesList.length === 1
                        ? "Therapy"
                        : "Therapies"}
                    </span>
                  </div>

                  {sortedTherapies.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D8D2C3] bg-[#F8F6F0]/80 px-5 py-7 text-center">
                      <ClipboardList
                        size={20}
                        className="mx-auto mb-2 text-[#8C9589]"
                      />
                      <p className="text-sm text-[#6B7468]">
                        No therapies have been added to this plan yet.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[#ECE8DD] overflow-hidden rounded-xl border border-[#E5E1D6] bg-[#FFFDF8]">
                      {sortedTherapies.map((therapy, index) => (
                        <div
                          key={`${therapy.therapyId}-${therapy.day}-${index}`}
                          className="flex flex-col gap-2.5 px-4 py-3.5 transition hover:bg-[#F8F6F0]/80 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <span className="inline-flex h-8 w-16 shrink-0 items-center justify-center rounded-lg bg-[#EAF0E3] text-xs font-semibold text-[#1F3D2E]">
                              Day {therapy.day}
                            </span>

                            <h4 className="min-w-0 break-words text-sm font-semibold text-[#1F3D2E] sm:text-[15px]">
                              {therapy.therapyName}
                            </h4>
                          </div>

                          <div className="flex shrink-0 items-center gap-3 text-xs text-[#6B7468] sm:justify-end sm:gap-4">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E1D6] bg-[#F8F6F0] px-2.5 py-1 font-medium text-[#1F3D2E]">
                              <Clock3
                                size={13}
                                className="text-[#5C7058]"
                              />
                              {therapy.durationMinutes} min
                            </span>

                            <span className="font-medium text-[#6B7468]">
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

      {/* Footer Care Guidance */}
      {plans.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#D4DFCD] bg-[#EAF0E3] px-5 py-4 shadow-2xs">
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
