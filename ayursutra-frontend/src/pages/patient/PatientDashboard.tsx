import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Leaf,
  UserRound,
  Utensils,
  Wind,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import apiClient from "../../services/api/client";

interface PatientProfile {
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

interface DietMeal {
  sequenceOrder: number;
  mealType: string;
  mealTime: string;
  foodItems: string;
  instructions: string;
  restrictions: string;
}

interface DietPlanDay {
  dayNumber: number;
  date: string;
  phase: string;
  meals: DietMeal[];
}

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

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

function PatientDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [dietPlans, setDietPlans] = useState<DietPlan[]>([]);
  const [loadingDietPlans, setLoadingDietPlans] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const fetchProfile = async () => {
      try {
        const response = await apiClient.get<ApiResponse<PatientProfile>>(
          "/patients/me"
        );
        if (isMounted) setProfile(response.data.data);
      } catch (error: any) {
        if (error.response?.status === 404 || error.response?.status === 400) {
          if (isMounted) setProfile(null);
        } else {
          console.error("Unable to fetch patient profile:", error);
        }
      } finally {
        if (isMounted) setLoadingProfile(false);
      }
    };

    fetchProfile();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!profile?.id) {
      setDietPlans([]);
      setLoadingDietPlans(false);
      return;
    }

    let isMounted = true;

    const fetchDietPlans = async () => {
      try {
        setLoadingDietPlans(true);
        const response = await apiClient.get<ApiResponse<DietPlan[]>>(
          `/diet-plans/patient/${profile.id}`
        );
        if (isMounted) setDietPlans(response.data.data || []);
      } catch (error) {
        console.error("Unable to fetch patient diet plans:", error);
        if (isMounted) setDietPlans([]);
      } finally {
        if (isMounted) setLoadingDietPlans(false);
      }
    };

    fetchDietPlans();
    return () => {
      isMounted = false;
    };
  }, [profile?.id]);

  const profileCompletion = useMemo(() => {
    if (!profile) return 25;

    const fields = [
      profile.fullName,
      profile.email,
      profile.phone,
      profile.age,
      profile.gender,
      profile.address,
      profile.medicalHistory,
    ];

    const completed = fields.filter(
      (field) =>
        field !== null &&
        field !== undefined &&
        String(field).trim() !== ""
    ).length;

    return Math.round((completed / fields.length) * 100);
  }, [profile]);

  const showProfileCompletion = !loadingProfile && profileCompletion < 100;
  const firstName = user?.fullName?.trim().split(/\s+/)[0] || "there";

  const today = useMemo(() => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }, []);

  const formattedToday = useMemo(
    () =>
      new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      }),
    []
  );

  const currentDietPlan = useMemo(() => {
    if (!dietPlans.length) return null;

    const planForToday = dietPlans.find(
      (plan) => today >= plan.startDate && today <= plan.endDate
    );
    if (planForToday) return planForToday;

    const activePlan = dietPlans.find(
      (plan) => plan.status?.toUpperCase() === "ACTIVE"
    );
    if (activePlan) return activePlan;

    return [...dietPlans].sort((a, b) =>
      b.startDate.localeCompare(a.startDate)
    )[0];
  }, [dietPlans, today]);

  const currentDietDay = useMemo(() => {
    if (!currentDietPlan) return null;

    const exactDay = currentDietPlan.days?.find((day) => day.date === today);
    if (exactDay) return exactDay;

    const start = new Date(`${currentDietPlan.startDate}T00:00:00`);
    const current = new Date(`${today}T00:00:00`);
    const difference =
      Math.floor(
        (current.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
      ) + 1;

    return (
      currentDietPlan.days?.find((day) => day.dayNumber === difference) || null
    );
  }, [currentDietPlan, today]);

  const formatDate = (dateString: string) => {
    if (!dateString) return "";
    const [year, month, day] = dateString.split("-");
    if (!year || !month || !day) return dateString;

    return new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    ).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const quickLinks = [
    {
      eyebrow: "YOUR DETAILS",
      title: "Personal & health profile",
      description: "View and manage your personal information.",
      icon: UserRound,
      path: "/patient/profile",
      iconBg: "bg-[#EEF1E8]",
      iconColor: "text-[#536B43]",
    },
    {
      eyebrow: "YOUR TREATMENT",
      title: "Panchakarma care",
      description: "Review your therapy plan and treatment schedule.",
      icon: Leaf,
      path: "/patient/plan",
      iconBg: "bg-[#F2EEDC]",
      iconColor: "text-[#88743B]",
    },
    {
      eyebrow: "YOUR WELLNESS",
      title: "Treatment progress",
      description: "Follow your recorded progress and assessments.",
      icon: ClipboardList,
      path: "/patient/progress",
      iconBg: "bg-[#E8EFEB]",
      iconColor: "text-[#356B4B]",
    },
  ];

  const meals = useMemo(
    () =>
      [...(currentDietDay?.meals || [])].sort(
        (a, b) => a.sequenceOrder - b.sequenceOrder
      ),
    [currentDietDay]
  );

  return (
    <div className="min-h-full bg-[#F8F6F0] text-[#173D2D]">
      <main className="mx-auto w-full max-w-[1440px] space-y-6 px-5 py-6 sm:px-7 lg:px-10 lg:py-8">
        {/* Welcome */}
        <section className="relative overflow-hidden rounded-[26px] border border-[#1F3D2E] bg-[#173D2D] px-6 py-7 text-white shadow-sm sm:px-8 sm:py-8">
          <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full border border-white/10 bg-white/[0.03]" />
          <div className="pointer-events-none absolute -bottom-36 right-36 h-64 w-64 rounded-full border border-white/10 bg-white/[0.02]" />

          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#DCE0BA]">
                Patient dashboard
              </p>
              <h1 className="mt-2 text-2xl font-semibold leading-[1.15] tracking-tight text-white/95 sm:text-[34px]">
                Welcome back,{" "}
                <span className="font-bold text-[#F3EFCE]">{firstName}</span>
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-white/75 sm:text-[15px]">
                Your care journey, all in one place.
              </p>
            </div>

            <div className="inline-flex w-fit shrink-0 items-center gap-2 self-start rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white/90 sm:self-auto">
              <CalendarDays size={15} />
              <span>{formattedToday}</span>
            </div>
          </div>
        </section>

        {/* Profile completion appears instead of a separate profile quick-link */}
        {showProfileCompletion && (
          <section className="rounded-2xl border border-[#C9DBC2] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#D4DFCD] bg-[#EEF1E8] text-[#1F3D2E]">
                  <UserRound size={20} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-tight text-[#173D2D] sm:text-lg">
                    Complete your patient profile
                  </h2>
                  <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#6B7468]">
                    Add your basic health information so your AyurSutra care
                    team can keep your patient record up to date.
                  </p>
                  <div className="mt-3.5 flex flex-wrap items-center gap-3">
                    <div className="h-2.5 w-48 max-w-[60vw] overflow-hidden rounded-full bg-[#EAEDE3]">
                      <div
                        className="h-full rounded-full bg-[#1F3D2E] transition-all duration-300"
                        style={{ width: `${profileCompletion}%` }}
                      />
                    </div>
                    <span className="rounded-full border border-[#D4DFCD] bg-[#EEF1E8] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#1F3D2E]">
                      {profileCompletion}% complete
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate("/patient/profile")}
                className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#294C3A] sm:w-auto cursor-pointer"
              >
                Complete profile <ArrowRight size={16} />
              </button>
            </div>
          </section>
        )}

        {/* Quick links */}
        <section>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A46A4C]">
                Quick access
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#173D2D] sm:text-2xl">
                Your care at a glance
              </h2>
            </div>
          </div>

          <div
            className={`grid gap-4 sm:grid-cols-2 ${
              showProfileCompletion ? "lg:grid-cols-2" : "lg:grid-cols-3"
            }`}
          >
            {quickLinks
              .filter(
                (link) =>
                  !(showProfileCompletion && link.path === "/patient/profile")
              )
              .map((link) => {
                const Icon = link.icon;
                return (
                  <button
                    key={link.path}
                    type="button"
                    onClick={() => navigate(link.path)}
                    className="group flex h-full min-h-[168px] flex-col justify-between rounded-2xl border border-[#DCE2D4] bg-white p-5 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#9EB49E] hover:shadow-md sm:p-6 cursor-pointer"
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-xl border border-black/5 ${link.iconBg} ${link.iconColor}`}
                      >
                        <Icon size={20} />
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F8F6F0] text-[#6B8771] transition group-hover:translate-x-0.5 group-hover:bg-[#1F3D2E] group-hover:text-white">
                        <ArrowRight size={16} />
                      </span>
                    </div>
                    <div className="mt-5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6B8771]">
                        {link.eyebrow}
                      </p>
                      <h3 className="mt-1 text-lg font-semibold tracking-tight text-[#173D2D]">
                        {link.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-[#6B7468]">
                        {link.description}
                      </p>
                    </div>
                  </button>
                );
              })}
          </div>
        </section>

        {/* Diet plan and supporting care panel */}
        <section className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.75fr)]">
          <div className="flex flex-col overflow-hidden rounded-2xl border border-[#DCE2D4] bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-[#ECEFE6] bg-[#FAF9F4] p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF1E8] text-[#1F3D2E]">
                    <Utensils size={14} />
                  </span>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6B8771]">
                    Daily nutrition
                  </p>
                </div>
                <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#173D2D] sm:text-[22px]">
                  Today&apos;s diet plan
                </h2>

                {loadingDietPlans ? (
                  <p className="mt-1.5 text-sm text-[#6B7468]">
                    Loading your dietary plan...
                  </p>
                ) : currentDietPlan ? (
                  <div className="mt-1.5 space-y-1">
                    <p className="text-sm font-semibold text-[#1F3D2E]">
                      {currentDietPlan.planName}
                    </p>
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#766F63]">
                      <CalendarDays size={13} className="text-[#6B8771]" />
                      <span>
                        {formatDate(currentDietPlan.startDate)} –{" "}
                        {formatDate(currentDietPlan.endDate)}
                        {currentDietDay?.dayNumber
                          ? ` · Day ${currentDietDay.dayNumber}`
                          : ""}
                      </span>
                    </p>
                  </div>
                ) : (
                  <p className="mt-1.5 text-sm text-[#6B7468]">
                    Your prescribed meals will appear here.
                  </p>
                )}
              </div>

              {currentDietPlan?.status && (
                <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-[#C9DBC2] bg-[#EEF1E8] px-3 py-1 text-xs font-semibold text-[#1F3D2E]">
                  <CheckCircle2 size={13} />
                  {currentDietPlan.status}
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
              <div>
                {loadingDietPlans ? (
                  <div className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-[#ECEFE6] bg-[#FAF9F4] px-5 text-center">
                    <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#DCE5D5] border-t-[#1F3D2E]" />
                    <p className="mt-3 text-sm font-medium text-[#6B7468]">
                      Fetching your meals...
                    </p>
                  </div>
                ) : !currentDietPlan ? (
                  <div className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-[#D6DDD0] bg-[#FAF9F4] px-5 py-8 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF1E8] text-[#6B8771]">
                      <Leaf size={21} />
                    </span>
                    <h3 className="mt-4 text-sm font-semibold text-[#173D2D]">
                      No diet plan assigned yet
                    </h3>
                    <p className="mt-1 max-w-sm text-xs leading-5 text-[#766F63]">
                      Your diet recommendations will be available here once a
                      plan has been prescribed by your care team.
                    </p>
                  </div>
                ) : !currentDietDay ? (
                  <div className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-[#D6DDD0] bg-[#FAF9F4] px-5 py-8 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF1E8] text-[#6B8771]">
                      <CalendarDays size={20} />
                    </span>
                    <h3 className="mt-4 text-sm font-semibold text-[#173D2D]">
                      No meals scheduled for today
                    </h3>
                    <p className="mt-1 max-w-sm text-xs leading-5 text-[#766F63]">
                      Open your full diet plan to review the complete schedule.
                    </p>
                  </div>
                ) : meals.length === 0 ? (
                  <div className="flex min-h-[160px] flex-col items-center justify-center rounded-xl border border-dashed border-[#D6DDD0] bg-[#FAF9F4] px-5 py-8 text-center">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF1E8] text-[#6B8771]">
                      <Utensils size={18} />
                    </span>
                    <p className="mt-3 text-sm font-medium text-[#6B7468]">
                      No meal details have been added for today.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {meals.map((meal, index) => (
                      <div
                        key={`${meal.mealType}-${meal.sequenceOrder}-${index}`}
                        className="rounded-xl border border-[#E5E8DE] bg-[#FCFBF8] p-4 transition hover:border-[#C9DBC2]"
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-[15px] font-semibold capitalize text-[#173D2D]">
                                {meal.mealType}
                              </h3>
                              {meal.restrictions && (
                                <span className="rounded-full border border-[#EEDCCB] bg-[#FBF1E8] px-2.5 py-0.5 text-[11px] font-medium text-[#A46A4C]">
                                  Dietary note
                                </span>
                              )}
                            </div>
                            {meal.foodItems && (
                              <p className="mt-1.5 break-words text-sm leading-relaxed text-[#374338]">
                                {meal.foodItems}
                              </p>
                            )}
                            {meal.instructions && (
                              <p className="mt-1.5 break-words text-xs leading-5 text-[#6B7468]">
                                {meal.instructions}
                              </p>
                            )}
                            {meal.restrictions && (
                              <p className="mt-2 break-words rounded-lg border border-[#EEDCCB] bg-[#FBF1E8]/80 px-3 py-2 text-xs leading-5 text-[#8A5636]">
                                Note: {meal.restrictions}
                              </p>
                            )}
                          </div>
                          {meal.mealTime && (
                            <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-[#D8E1D1] bg-[#EEF1E8] px-3 py-1 text-xs font-semibold text-[#1F3D2E]">
                              <Clock3 size={12} />
                              {meal.mealTime}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-5 border-t border-[#ECEFE6] pt-4">
                <button
                  type="button"
                  onClick={() => navigate("/patient/diet-plan")}
                  className="group inline-flex items-center gap-2 text-sm font-semibold text-[#1F3D2E] transition hover:text-[#6B8771] cursor-pointer"
                >
                  View full diet plan{" "}
                  <ArrowRight
                    size={16}
                    className="transition group-hover:translate-x-0.5"
                  />
                </button>
              </div>
            </div>
          </div>

          <aside className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[#D4DFCD] bg-[#EAEDE3] p-6 shadow-sm sm:p-7">
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/25" />

            <div className="relative">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4DFCD] bg-white text-[#1F3D2E] shadow-2xs">
                <Wind size={20} />
              </span>
              <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6B8771]">
                A note for your day
              </p>
              <h2 className="mt-2 font-serif text-2xl font-semibold leading-snug tracking-tight text-[#173D2D]">
                Consistency matters more than perfection.
              </h2>
              <p className="mt-3 text-sm leading-7 text-[#4F5B4E]">
                Use your prescribed care plan as your guide. If you have
                questions about meals, therapies, or daily instructions,
                connect with your AyurSutra care team.
              </p>
            </div>

            <div className="relative mt-8 border-t border-[#D3DCC8] pt-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6B8771]">
                Need to check your schedule?
              </p>
              <button
                type="button"
                onClick={() => navigate("/patient/sessions")}
                className="group mt-2.5 inline-flex w-full items-center justify-between rounded-xl border border-[#C8D6BF] bg-white px-4 py-2.5 text-sm font-semibold text-[#1F3D2E] shadow-2xs transition hover:border-[#1F3D2E] hover:bg-[#1F3D2E] hover:text-white cursor-pointer"
              >
                <span>View my sessions</span>
                <ArrowRight
                  size={16}
                  className="transition group-hover:translate-x-0.5"
                />
              </button>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}

export default PatientDashboard;
