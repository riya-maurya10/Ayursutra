
import React, { useEffect, useState } from "react";

import {
  CalendarDays,
  Clock3,
  Leaf,
  UserRound,
  Utensils,
  AlertCircle,
  ChevronDown,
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

  const [doctorNames, setDoctorNames] = useState<
    Record<string, string>
  >({});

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

        const dietResponse = await apiClient.get<
          ApiResponse<DietPlan[]>
        >(`/diet-plans/patient/${patientId}`);

        const plans: DietPlan[] = dietResponse.data.data || [];

        setDietPlans(plans);

        // 3. GET UNIQUE DOCTOR IDS

        const uniqueDoctorIds = [
          ...new Set(
            plans
              .map((plan) => plan.doctorId)
              .filter((doctorId): doctorId is string =>
                Boolean(doctorId)
              )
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
              console.error(
                `Unable to fetch doctor ${doctorId}:`,
                error
              );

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
        console.error(
          "Unable to fetch patient diet plans:",
          error
        );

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
  // STATUS CLASSES
  // ===================================================

  const getStatusClasses = (status: string): string => {
    switch (status?.toUpperCase()) {
      case "ACTIVE":
      case "IN_PROGRESS":
        return "border border-[#BFD3B5] bg-white text-[#1F3D2E]";

      case "COMPLETED":
        return "border border-[#B7D3BF] bg-[#D7EBDD] text-[#173F32]";

      case "CANCELLED":
        return "border border-[#E7B8B2] bg-[#FDF0ED] text-[#984D43]";

      default:
        return "border border-[#DCE2D4] bg-white text-[#526357]";
    }
  };

  // ===================================================
  // LOADING
  // ===================================================

  if (loading) {
    return (
      <div className="min-h-full bg-[#F8F6F0] p-6 text-[#173F32] lg:p-8">
        <div className="animate-pulse space-y-6">
          <div className="space-y-2">
            <div className="h-3 w-36 rounded bg-[#E1E5DA]" />
            <div className="h-8 w-52 rounded-lg bg-[#E1E5DA]" />
            <div className="h-4 w-80 max-w-full rounded bg-[#E1E5DA]" />
          </div>
          <div className="overflow-hidden rounded-2xl border border-[#E1E5DA] bg-[#FFFDF8]">
            <div className="h-24 bg-[#EAF0E3]" />
            <div className="grid gap-3.5 p-6 sm:grid-cols-2 lg:grid-cols-3">
              <div className="h-20 rounded-xl bg-[#F8F6F0]" />
              <div className="h-20 rounded-xl bg-[#F8F6F0]" />
              <div className="h-20 rounded-xl bg-[#F8F6F0]" />
            </div>
            <div className="px-6 pb-6">
              <div className="h-44 rounded-2xl bg-[#F8F6F0]" />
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
      <div className="min-h-full bg-[#F8F6F0] p-6 text-[#173F32] lg:p-8">
        <div className="rounded-2xl border border-[#E6C7C1] bg-[#FFFDF8] p-10 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#E6C7C1] bg-[#FDF0ED] text-[#A44A3F]">
            <AlertCircle size={24} />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-[#173F32]">
            Unable to load diet plan
          </h2>

          <p className="mt-2 text-sm leading-6 text-[#526357]">
            {errorMessage}
          </p>
        </div>
      </div>
    );
  }

  // ===================================================
  // NO PLAN
  // ===================================================

  if (dietPlans.length === 0) {
    return (
      <div className="min-h-full space-y-6 bg-[#F8F6F0] p-6 text-[#173F32] lg:p-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
            NUTRITION & WELLNESS
          </p>

          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[30px]">
            My Diet Plan
          </h1>

          <p className="mt-1 text-sm text-[#526357]">
            Your personalized Ayurvedic dietary recommendations.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E1E5DA] bg-[#FFFDF8] px-6 py-14 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#DCE7D5] bg-[#EAF0E3] text-[#1F3D2E]">
            <Leaf size={26} />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-[#173F32]">
            No diet plan available
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#526357]">
            Your doctor has not assigned a diet plan yet.
            Once a plan is assigned, it will appear here.
          </p>
        </div>
      </div>
    );
  }

  // ===================================================
  // MAIN PAGE
  // ===================================================

  return (
    <div className="min-h-full space-y-6 bg-[#F8F6F0] p-6 text-[#173F32] lg:p-8">

      {/* PAGE HEADER */}

      <section className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
            NUTRITION & WELLNESS
          </p>

          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[30px]">
            My Diet Plan
          </h1>

          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#526357]">
            Follow your personalized dietary schedule during your Panchakarma treatment.
          </p>
        </div>

        <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE7D5] bg-[#EAF0E3] text-[#1F3D2E] sm:flex">
          <Utensils size={18} />
        </div>
      </section>

      {/* COLLAPSIBLE DIET PLANS */}

      <div className="space-y-4">
        {dietPlans.map((plan: DietPlan, index: number) => (
          <details
            key={plan.id}
            open={index === 0}
            className="group overflow-hidden rounded-2xl border border-[#DCE7D5] bg-[#FFFDF8] shadow-sm"
          >

            {/* DROPDOWN HEADER */}

            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 border-l-4 border-l-[#1F3D2E] bg-[#EAF0E3] px-5 py-4 transition hover:bg-[#E1EAD9] group-open:border-b group-open:border-b-[#DCE7D5] sm:px-6 [&::-webkit-details-marker]:hidden">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1F3D2E] text-white shadow-2xs">
                  <Leaf size={20} />
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A46A4C]">
                    DIET PLAN {index + 1}
                  </p>

                  <h2 className="mt-0.5 truncate text-base font-semibold tracking-tight text-[#173F32] sm:text-lg">
                    {plan.planName}
                  </h2>

                  {plan.diagnosis && (
                    <p className="mt-0.5 truncate text-xs text-[#526357] sm:text-[13px]">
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

                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#DCE7D5] bg-white text-[#1F3D2E] shadow-2xs transition-transform duration-200 group-open:rotate-180">
                  <ChevronDown size={18} />
                </div>
              </div>
            </summary>

            {/* DROPDOWN CONTENT */}

            <div>

              {/* BASIC INFORMATION */}

              <div className="border-b border-[#E1E5DA] bg-[#FFFDF8] p-5 sm:p-6">

                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#526357]">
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

                  <div className="flex h-full items-center gap-3.5 rounded-xl border border-[#E1E5DA] bg-[#F8F6F0]/75 p-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
                      <CalendarDays size={18} />
                    </div>

                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#526357]">
                        Start Date
                      </p>

                      <p className="mt-0.5 text-sm font-semibold text-[#173F32] sm:text-[15px]">
                        {formatDate(plan.startDate)}
                      </p>
                    </div>
                  </div>

                  {/* END DATE */}

                  <div className="flex h-full items-center gap-3.5 rounded-xl border border-[#E1E5DA] bg-[#F8F6F0]/75 p-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
                      <CalendarDays size={18} />
                    </div>

                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#526357]">
                        End Date
                      </p>

                      <p className="mt-0.5 text-sm font-semibold text-[#173F32] sm:text-[15px]">
                        {formatDate(plan.endDate)}
                      </p>
                    </div>
                  </div>

                  {/* DOCTOR */}

                  <div className="flex h-full items-center gap-3.5 rounded-xl border border-[#E1E5DA] bg-[#F8F6F0]/75 p-4 sm:col-span-2 lg:col-span-1">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5EAE2] text-[#A46A4C]">
                      <UserRound size={18} />
                    </div>

                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#526357]">
                        Doctor
                      </p>

                      <p className="mt-0.5 truncate text-sm font-semibold text-[#173F32] sm:text-[15px]">
                        {doctorNames[plan.doctorId] || "Loading..."}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* DIET SCHEDULE */}

              <div className="bg-white p-5 sm:p-6">

                {/* SCHEDULE HEADER */}

                <div className="mb-5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A46A4C]">
                      YOUR DAILY NUTRITION
                    </p>

                    <h3 className="mt-1 text-lg font-semibold tracking-tight text-[#173F32] sm:text-xl">
                      Daily Meals
                    </h3>
                  </div>

                  <span className="shrink-0 rounded-full border border-[#DCE7D5] bg-[#EAF0E3] px-3.5 py-1.5 text-xs font-semibold text-[#1F3D2E]">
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
                        className="overflow-hidden rounded-2xl border border-[#DCE7D5] bg-[#FFFDF8] shadow-2xs"
                      >

                        {/* DAY HEADER */}

                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE7D5] bg-[#EAF0E3]/80 px-4 py-3.5 sm:px-5">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1F3D2E] text-sm font-semibold text-white">
                              {day.dayNumber}
                            </div>

                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#526357]">
                                Day {day.dayNumber}
                              </p>

                              <p className="mt-0.5 text-sm font-semibold text-[#173F32]">
                                {formatDate(day.date)}
                              </p>
                            </div>
                          </div>

                          {day.phase && (
                            <span className="max-w-full shrink-0 rounded-full border border-[#DCE7D5] bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#1F3D2E]">
                              {day.phase.replace(/_/g, " ")}
                            </span>
                          )}
                        </div>

                        {/* MEALS */}

                        <div className="divide-y divide-[#E8ECE3] bg-white">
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
                                    className="p-4 transition-colors hover:bg-[#FAFBF8] sm:p-5"
                                  >
                                    <div className="flex items-start gap-3 sm:gap-4">

                                      {/* MEAL ICON */}

                                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
                                        <Utensils size={16} />
                                      </div>

                                      {/* MEAL DETAILS */}

                                      <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2.5">

                                          <h4 className="text-[15px] font-semibold capitalize text-[#173F32]">
                                            {meal.mealType || "Meal"}
                                          </h4>

                                          {meal.mealTime && (
                                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E1E5DA] bg-[#F8F6F0] px-2.5 py-0.5 text-xs font-medium text-[#526357]">
                                              <Clock3 size={12} className="text-[#A46A4C]" />
                                              {meal.mealTime}
                                            </span>
                                          )}
                                        </div>

                                        {/* FOOD ITEMS */}

                                        {meal.foodItems && (
                                          <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-[#173F32]">
                                            {meal.foodItems}
                                          </p>
                                        )}

                                        {/* INSTRUCTIONS */}

                                        {meal.instructions && (
                                          <div className="mt-3 rounded-lg bg-[#F8F6F0] px-3.5 py-2.5">
                                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#526357]">
                                              Instructions
                                            </p>

                                            <p className="mt-1 whitespace-pre-line break-words text-xs leading-5 text-[#526357] sm:text-[13px]">
                                              {meal.instructions}
                                            </p>
                                          </div>
                                        )}

                                        {/* RESTRICTIONS */}

                                        {meal.restrictions && (
                                          <div className="mt-2.5 rounded-lg border border-[#F0DDD0] bg-[#FDF5EE] px-3.5 py-2.5 text-xs leading-5 text-[#8F5334] sm:text-[13px]">
                                            <strong className="font-semibold text-[#A46A4C]">
                                              Restrictions:
                                            </strong>{" "}
                                            <span className="break-words">{meal.restrictions}</span>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                )
                              )
                          ) : (
                            <div className="px-5 py-7 text-center">
                              <p className="text-sm text-[#526357]">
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
                <div className="border-t border-[#E1E5DA] bg-[#F8F6F0]/80 px-5 py-4.5 sm:px-6">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#A46A4C]" />
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A46A4C]">
                      Doctor's Notes
                    </p>
                  </div>

                  <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-[#526357]">
                    {plan.notes}
                  </p>
                </div>
              )}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
};

export default PatientDietPlanPage;
