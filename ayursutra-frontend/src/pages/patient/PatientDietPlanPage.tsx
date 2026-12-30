import React, { useEffect, useMemo, useState } from "react";

import {
  Activity,
  AlertCircle,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Clock3,
  UserRound,
  Utensils,
} from "lucide-react";

import apiClient from "../../services/api/client";

// =====================================================
// API RESPONSE
// =====================================================

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

// =====================================================
// PATIENT
// =====================================================

interface PatientProfile {
  id: string;
  fullName?: string;
  name?: string;
  email?: string;
}

// =====================================================
// DIET MEAL
// =====================================================

interface DietMeal {
  sequenceOrder: number | null;
  mealType: string | null;
  mealTime: string | null;
  foodItems: string | null;
  instructions: string | null;
  restrictions: string | null;
}

// =====================================================
// DIET PLAN DAY
// =====================================================

interface DietPlanDay {
  dayNumber: number;
  date: string;
  phase: string | null;
  meals: DietMeal[];
}

// =====================================================
// DIET PLAN
// =====================================================

interface DietPlan {
  id: string;
  patientId: string;
  therapyPlanId: string | null;
  doctorId: string;
  planName: string;
  diagnosis: string | null;
  startDate: string;
  endDate: string;
  status: string;
  notes: string | null;
  days: DietPlanDay[];
}

// =====================================================
// DOCTOR
// =====================================================

interface DoctorResponse {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  specialization: string;
  qualification: string;
  experienceYears: number;
  licenseNumber: string;
  available: boolean;
}

// =====================================================
// COMPONENT
// =====================================================

const PatientDietPlanPage: React.FC = () => {
  const [dietPlans, setDietPlans] = useState<DietPlan[]>([]);

  const [doctorNames, setDoctorNames] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  // ===================================================
  // FETCH DIET PLANS
  // ===================================================

  useEffect(() => {
    const fetchDietPlans = async () => {
      try {
        setLoading(true);
        setErrorMessage("");

        // 1. GET LOGGED-IN PATIENT

        const profileResponse = await apiClient.get<
          ApiResponse<PatientProfile>
        >("/patients/me");

        const patientId = profileResponse.data.data?.id;

        if (!patientId) {
          throw new Error("Patient ID not found");
        }

        // 2. GET PATIENT DIET PLANS

        const dietResponse = await apiClient.get<ApiResponse<DietPlan[]>>(
          `/diet-plans/patient/${patientId}`
        );

        const plans: DietPlan[] = dietResponse.data.data || [];

        setDietPlans(plans);

        // 3. GET UNIQUE DOCTOR IDS

        const uniqueDoctorIds = [
          ...new Set(
            plans
              .map((plan) => plan.doctorId)
              .filter((doctorId): doctorId is string => Boolean(doctorId))
          ),
        ];

        // 4. FETCH DOCTORS

        const doctorResults = await Promise.all(
          uniqueDoctorIds.map(async (doctorId) => {
            try {
              const response = await apiClient.get<
                ApiResponse<DoctorResponse>
              >(`/doctors/${doctorId}`);

              const doctor = response.data.data;

              return {
                id: doctorId,
                name: doctor?.fullName || "Doctor",
              };
            } catch (error) {
              console.error(`Unable to fetch doctor ${doctorId}:`, error);

              return {
                id: doctorId,
                name: "Doctor",
              };
            }
          })
        );

        // 5. CREATE DOCTOR NAME MAP

        const doctorMap: Record<string, string> = {};

        doctorResults.forEach((doctor) => {
          doctorMap[doctor.id] = doctor.name;
        });

        setDoctorNames(doctorMap);
      } catch (error: any) {
        console.error("Unable to fetch patient diet plans:", error);

        if (error.response?.status === 404) {
          setDietPlans([]);
        } else {
          setErrorMessage(
            error.response?.data?.message ||
              error.message ||
              "Unable to load your diet plan."
          );
        }
      } finally {
        setLoading(false);
      }
    };

    fetchDietPlans();
  }, []);

  // ===================================================
  // SUMMARY COUNTS
  // ===================================================

  const summary = useMemo(() => {
    const totalPlans = dietPlans.length;
    const activePlans = dietPlans.filter((plan) => {
      const normalized = plan.status?.toUpperCase();
      return normalized === "ACTIVE" || normalized === "IN_PROGRESS";
    }).length;
    const plannedDays = dietPlans.reduce(
      (sum, plan) => sum + (plan.days?.length ?? 0),
      0
    );
    const scheduledMeals = dietPlans.reduce(
      (sum, plan) =>
        sum +
        (plan.days ?? []).reduce(
          (daySum, day) => daySum + (day.meals?.length ?? 0),
          0
        ),
      0
    );

    return {
      totalPlans,
      activePlans,
      plannedDays,
      scheduledMeals,
    };
  }, [dietPlans]);

  // ===================================================
  // DATE FORMAT
  // ===================================================

  const formatDate = (dateString: string): string => {
    if (!dateString) {
      return "Date not available";
    }

    const date = new Date(`${dateString}T00:00:00`);

    if (Number.isNaN(date.getTime())) {
      return "Date not available";
    }

    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // ===================================================
  // STATUS & MEAL STYLING
  // ===================================================

  const getStatusClasses = (status: string): string => {
    switch (status?.toUpperCase()) {
      case "ACTIVE":
      case "IN_PROGRESS":
        return "border border-[#D5E2CC] bg-[#EAF0E3] text-[#36543D]";

      case "COMPLETED":
        return "border border-[#DFE1DA] bg-[#F0F1EC] text-[#647064]";

      case "CANCELLED":
        return "border border-[#E9D7D2] bg-[#F5EBE8] text-[#A46A4C]";

      default:
        return "border border-[#E4DFD3] bg-[#F3EFE6] text-[#80694F]";
    }
  };

  // ===================================================
  // LOADING
  // ===================================================

  if (loading) {
    return (
      <div className="min-h-full bg-[#F8F6F0] p-5 text-[#33443B] sm:p-6 lg:p-8">
        <div className="animate-pulse space-y-6">
          <div className="space-y-2">
            <div className="h-3 w-36 rounded bg-[#E8E7DF]" />
            <div className="h-8 w-52 rounded-lg bg-[#E8E7DF]" />
            <div className="h-4 w-80 max-w-full rounded bg-[#EFEEE8]" />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="h-28 rounded-2xl border border-[#E8E7DF] bg-white" />
            <div className="h-28 rounded-2xl border border-[#E8E7DF] bg-white" />
            <div className="h-28 rounded-2xl border border-[#E8E7DF] bg-white" />
            <div className="h-28 rounded-2xl border border-[#E8E7DF] bg-white" />
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E8E7DF] bg-white">
            <div className="h-24 bg-[#EAF0E3]/60" />
            <div className="grid gap-3.5 bg-[#FAF9F5] p-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="h-20 rounded-xl border border-[#EAE8E0] bg-white" />
              <div className="h-20 rounded-xl border border-[#EAE8E0] bg-white" />
              <div className="h-20 rounded-xl border border-[#EAE8E0] bg-white" />
            </div>
            <div className="bg-[#FAF9F5] px-6 pb-6">
              <div className="h-44 rounded-2xl border border-[#EAE8E0] bg-white" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ===================================================
  // ERROR
  // ===================================================

  if (errorMessage) {
    return (
      <div className="min-h-full bg-[#F8F6F0] p-5 text-[#33443B] sm:p-6 lg:p-8">
        <div className="rounded-2xl border border-[#E9D7D2] bg-white p-10 text-center shadow-[0_4px_18px_rgba(31,61,46,0.05)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#E9D7D2] bg-[#F5EBE8] text-[#A46A4C]">
            <AlertCircle size={24} />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-[#1F3D2E]">
            Unable to load diet plan
          </h2>

          <p className="mt-2 text-sm leading-6 text-[#788078]">
            {errorMessage}
          </p>
        </div>
      </div>
    );
  }

  // ===================================================
  // MAIN PAGE (INCLUDING SUCCESSFUL EMPTY STATE)
  // ===================================================

  return (
    <div className="min-h-full space-y-6 bg-[#F8F6F0] p-5 text-[#33443B] sm:p-6 lg:p-8">
      {/* PAGE HEADER */}

      <section className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
            NUTRITION &amp; WELLNESS
          </p>

          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[30px]">
            My Diet Plan
          </h1>

          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#788078]">
            Follow your personalized dietary schedule during your Panchakarma treatment.
          </p>
        </div>

        <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE3D4] bg-[#EAF0E3] text-[#1F3D2E] sm:flex">
          <Utensils size={18} />
        </div>
      </section>

      {/* SUMMARY CARDS */}

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1 — Total Diet Plans */}
        <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#DCE6F3] bg-[#EFF4FC] p-4 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#C5D6EC] hover:shadow-sm sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-[#37648D]">
                Total Diet Plans
              </p>
              <p className="mt-2 text-[28px] font-bold leading-none tracking-tight text-[#193F5C] tabular-nums">
                {summary.totalPlans}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D2E1F3] bg-[#DFEAF7] text-[#47749F]">
              <ClipboardList size={18} />
            </div>
          </div>
          <p className="mt-3 text-xs font-medium text-[#627D96]">
            Assigned nutrition plans
          </p>
        </div>

        {/* Card 2 — Active Diet Plans */}
        <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#D8E9DF] bg-[#EAF4EF] p-4 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#C1DDD0] hover:shadow-sm sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-[#356B53]">
                Active Diet Plans
              </p>
              <p className="mt-2 text-[28px] font-bold leading-none tracking-tight text-[#214D39] tabular-nums">
                {summary.activePlans}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CCE2D6] bg-[#DCECE3] text-[#477D65]">
              <Activity size={18} />
            </div>
          </div>
          <p className="mt-3 text-xs font-medium text-[#648575]">
            Currently in progress
          </p>
        </div>

        {/* Card 3 — Planned Days */}
        <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#E3DDF0] bg-[#F0EDF7] p-4 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#D0C7E6] hover:shadow-sm sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-[#71618F]">
                Planned Days
              </p>
              <p className="mt-2 text-[28px] font-bold leading-none tracking-tight text-[#4D416D] tabular-nums">
                {summary.plannedDays}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D8CFE9] bg-[#E5DFF1] text-[#79669E]">
              <CalendarDays size={18} />
            </div>
          </div>
          <p className="mt-3 text-xs font-medium text-[#82769B]">
            Across all nutrition plans
          </p>
        </div>

        {/* Card 4 — Scheduled Meals */}
        <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#EFE2D6] bg-[#F8F0E9] p-4 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#E2CEBC] hover:shadow-sm sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-[#926A49]">
                Scheduled Meals
              </p>
              <p className="mt-2 text-[28px] font-bold leading-none tracking-tight text-[#684B34] tabular-nums">
                {summary.scheduledMeals}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6D4C4] bg-[#F0E3D7] text-[#A47750]">
              <Utensils size={18} />
            </div>
          </div>
          <p className="mt-3 text-xs font-medium text-[#A18770]">
            Across all planned days
          </p>
        </div>
      </section>

      {/* NO PLAN / EMPTY STATE OR DIET PLANS */}

      {dietPlans.length === 0 ? (
        <section className="rounded-2xl border border-[#E8E7DF] bg-white px-6 py-10 text-center shadow-[0_4px_18px_rgba(31,61,46,0.05)] sm:px-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#DCE3D4] bg-[#EAF0E3] text-[#1F3D2E]">
            <Utensils size={22} />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-[#1F3D2E]">
            No diet plan available
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#788078]">
            Your doctor has not assigned a diet plan yet.
            Once a plan is assigned, it will appear here.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {dietPlans.map((plan: DietPlan, index: number) => (
            <details
              key={plan.id}
              open={index === 0}
              className="group overflow-hidden rounded-2xl border border-[#E8E7DF] bg-white shadow-[0_4px_18px_rgba(31,61,46,0.05)] transition hover:border-[#D6D4CA]"
            >
              {/* DROPDOWN HEADER */}

              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 border-l-4 border-l-[#1F3D2E] bg-white px-5 py-4 transition hover:bg-[#FAF9F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F3D2E]/30 group-open:border-b group-open:border-b-[#EFEEE8] sm:px-6 [&::-webkit-details-marker]:hidden">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
                    <Utensils size={19} />
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A46A4C]">
                      DIET PLAN {index + 1}
                    </p>

                    <h2 className="mt-0.5 break-words text-base font-semibold tracking-tight text-[#1F3D2E] sm:text-lg">
                      {plan.planName}
                    </h2>

                    {plan.diagnosis && (
                      <p className="mt-0.5 break-words text-xs text-[#68766D] sm:text-[13px]">
                        {plan.diagnosis}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                  <span
                    className={`hidden rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-wider sm:inline-flex ${getStatusClasses(
                      plan.status
                    )}`}
                  >
                    {plan.status?.replace(/_/g, " ")}
                  </span>

                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E8E7DF] bg-[#FAF9F5] text-[#1F3D2E] transition-transform duration-200 group-open:rotate-180">
                    <ChevronDown size={18} />
                  </div>
                </div>
              </summary>

              {/* DROPDOWN CONTENT */}

              <div>
                {/* BASIC INFORMATION */}

                <div className="border-b border-[#EFEEE8] bg-[#FAF9F5] p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#294438]">
                      Plan Information
                    </p>

                    <span
                      className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-wider sm:hidden ${getStatusClasses(
                        plan.status
                      )}`}
                    >
                      {plan.status?.replace(/_/g, " ")}
                    </span>
                  </div>

                  <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {/* START DATE */}

                    <div className="flex h-full items-center gap-3.5 rounded-xl border border-[#EAE8E0] bg-white p-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#647A61]">
                        <CalendarDays size={18} />
                      </div>

                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#788078]">
                          Start Date
                        </p>

                        <p className="mt-0.5 break-words text-sm font-semibold text-[#33443B] sm:text-[15px]">
                          {formatDate(plan.startDate)}
                        </p>
                      </div>
                    </div>

                    {/* END DATE */}

                    <div className="flex h-full items-center gap-3.5 rounded-xl border border-[#EAE8E0] bg-white p-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EFE6] text-[#80694F]">
                        <CalendarDays size={18} />
                      </div>

                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#788078]">
                          End Date
                        </p>

                        <p className="mt-0.5 break-words text-sm font-semibold text-[#33443B] sm:text-[15px]">
                          {formatDate(plan.endDate)}
                        </p>
                      </div>
                    </div>

                    {/* DOCTOR */}

                    <div className="flex h-full items-center gap-3.5 rounded-xl border border-[#EAE8E0] bg-white p-4 sm:col-span-2 lg:col-span-1">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4EAE3] text-[#A46A4C]">
                        <UserRound size={18} />
                      </div>

                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#788078]">
                          Doctor
                        </p>

                        <p className="mt-0.5 break-words text-sm font-semibold text-[#49634D] sm:text-[15px]">
                          {doctorNames[plan.doctorId] || "Loading..."}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* DIET SCHEDULE */}

                <div className="bg-[#FAF9F5] p-5 sm:p-6">
                  {/* SCHEDULE HEADER */}

                  <div className="mb-5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A46A4C]">
                        YOUR DAILY NUTRITION
                      </p>

                      <h3 className="mt-1 text-lg font-semibold tracking-tight text-[#294438] sm:text-xl">
                        Daily Meals
                      </h3>
                    </div>

                    <span className="shrink-0 rounded-full border border-[#DCE3D4] bg-[#EAF0E3] px-3.5 py-1.5 text-xs font-semibold text-[#36543D]">
                      {plan.days?.length || 0} days
                    </span>
                  </div>

                  {/* DAY CARDS */}

                  <div className="space-y-4">
                    {plan.days
                      ?.slice()
                      .sort(
                        (a: DietPlanDay, b: DietPlanDay) =>
                          a.dayNumber - b.dayNumber
                      )
                      .map((day: DietPlanDay) => (
                        <div
                          key={`${plan.id}-${day.dayNumber}`}
                          className="overflow-hidden rounded-2xl border border-[#EAE8E0] bg-white shadow-[0_4px_18px_rgba(31,61,46,0.04)]"
                        >
                          {/* DAY HEADER */}

                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE3D4] bg-[#EAF0E3] px-4 py-3.5 sm:px-5">
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1F3D2E] text-sm font-semibold text-white">
                                {day.dayNumber}
                              </div>

                              <div className="min-w-0">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1F3D2E]">
                                  Day {day.dayNumber}
                                </p>

                                <p className="mt-0.5 break-words text-sm font-semibold text-[#788078]">
                                  {formatDate(day.date)}
                                </p>
                              </div>
                            </div>

                            {day.phase && (
                              <span className="max-w-full shrink-0 rounded-full border border-[#DCE3D4] bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#49634D]">
                                {day.phase.replace(/_/g, " ")}
                              </span>
                            )}
                          </div>

                          {/* MEALS */}

                          <div className="divide-y divide-[#EFEEE8] bg-white">
                            {day.meals?.length ? (
                              day.meals
                                .slice()
                                .sort(
                                  (a: DietMeal, b: DietMeal) =>
                                    (a.sequenceOrder ?? 0) -
                                    (b.sequenceOrder ?? 0)
                                )
                                .map(
                                  (meal: DietMeal, mealIndex: number) => (
                                    <div
                                      key={`${plan.id}-${day.dayNumber}-${mealIndex}`}
                                      className="p-4 transition-colors hover:bg-[#FAF9F5] sm:p-5"
                                    >
                                      <div className="flex items-start gap-3 sm:gap-4">
                                        {/* MEAL ICON */}

                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAE8E0] bg-[#F3EFE6] text-[#647A61]">
                                          <Utensils size={16} />
                                        </div>

                                        {/* MEAL DETAILS */}

                                        <div className="min-w-0 flex-1">
                                          <div className="flex flex-wrap items-center gap-2.5">
                                            <h4 className="break-words text-[15px] font-semibold capitalize text-[#33443B]">
                                              {meal.mealType || "Meal"}
                                            </h4>

                                            {meal.mealTime && (
                                              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EAE8E0] bg-[#FAF9F5] px-2.5 py-0.5 text-xs font-medium text-[#A46A4C]">
                                                <Clock3
                                                  size={12}
                                                  className="text-[#A46A4C]"
                                                />
                                                {meal.mealTime}
                                              </span>
                                            )}
                                          </div>

                                          {/* FOOD ITEMS */}

                                          {meal.foodItems && (
                                            <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-[#68766D]">
                                              {meal.foodItems}
                                            </p>
                                          )}

                                          {/* INSTRUCTIONS */}

                                          {meal.instructions && (
                                            <div className="mt-3 rounded-xl border border-[#EAE8E0] bg-[#F3EFE6] px-3.5 py-2.5">
                                              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#66563F]">
                                                Instructions
                                              </p>

                                              <p className="mt-1 whitespace-pre-line break-words text-xs leading-5 text-[#33443B] sm:text-[13px]">
                                                {meal.instructions}
                                              </p>
                                            </div>
                                          )}

                                          {/* RESTRICTIONS */}

                                          {meal.restrictions && (
                                            <div className="mt-2.5 rounded-xl border border-[#EAE2DD] bg-[#F5EEEA] px-3.5 py-2.5 text-xs leading-5 text-[#33443B] sm:text-[13px]">
                                              <strong className="font-semibold text-[#865C4B]">
                                                Restrictions:
                                              </strong>{" "}
                                              <span className="break-words">
                                                {meal.restrictions}
                                              </span>
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  )
                                )
                            ) : (
                              <div className="bg-[#FAF9F5] px-5 py-6 text-center">
                                <p className="text-sm text-[#788078]">
                                  No meals specified for this day.
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* DOCTOR'S NOTES */}

                {plan.notes && (
                  <div className="border-t border-[#EFEEE8] bg-[#F1F3ED] px-5 py-4.5 sm:px-6">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-[#647A61]" />
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#52634E]">
                        Doctor&apos;s Notes
                      </p>
                    </div>

                    <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-[#33443B]">
                      {plan.notes}
                    </p>
                  </div>
                )}
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
};

export default PatientDietPlanPage;
