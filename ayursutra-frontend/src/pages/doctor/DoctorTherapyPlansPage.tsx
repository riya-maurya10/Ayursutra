import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Search,
  Stethoscope,
  UserRound,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import apiClient from "../../services/api/client";
import {
  getAllPatients,
  type PatientResponse,
} from "../../services/doctor/doctorService";
import { DoctorPageHeading } from "../../components/doctor/DoctorPageHeading";

interface TherapyPlanItem {
  day: number;
  therapyId: string;
  therapyName: string;
  durationMinutes: number;
  sequenceOrder: number;
}

interface TherapyPlan {
  id: string;
  patientId: string;
  doctorId: string;
  planName: string;
  diagnosis: string;
  startDate: string;
  endDate: string;
  status: string;
  therapies: TherapyPlanItem[];
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

type StatusFilter =
  | "ALL"
  | "PLANNED"
  | "IN_PROGRESS"
  | "COMPLETED";

function DoctorTherapyPlansPage() {
  const [plans, setPlans] = useState<TherapyPlan[]>([]);
  const [patients, setPatients] = useState<PatientResponse[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("ALL");

  /*
   * ============================================================
   * LOAD THERAPY PLANS + PATIENTS
   * ============================================================
   */
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError("");

        const [plansResponse, patientsResponse] =
          await Promise.all([
            apiClient.get<ApiResponse<TherapyPlan[]>>(
              "/therapy-plans/doctor/my"
            ),
            getAllPatients(),
          ]);

        setPlans(plansResponse.data.data ?? []);
        setPatients(patientsResponse ?? []);
      } catch (err) {
        console.error(
          "Failed to load doctor therapy plans:",
          err
        );

        setError(
          "Unable to load therapy plans. Please try again."
        );
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  /*
   * ============================================================
   * GET PATIENT
   * ============================================================
   */
  const getPatient = (patientId: string) => {
    return patients.find(
      (patient) => patient.id === patientId
    );
  };

  /*
   * ============================================================
   * SUMMARY COUNTS
   * ============================================================
   */
  const totalPlans = plans.length;

  const plannedPlans = plans.filter(
    (plan) =>
      plan.status?.toUpperCase() === "PLANNED"
  ).length;

  const inProgressPlans = plans.filter(
    (plan) =>
      plan.status?.toUpperCase() === "IN_PROGRESS"
  ).length;

  const completedPlans = plans.filter(
    (plan) =>
      plan.status?.toUpperCase() === "COMPLETED"
  ).length;

  /*
   * ============================================================
   * SEARCH + STATUS FILTER
   * ============================================================
   */
  const filteredPlans = plans.filter((plan) => {
    const search = searchTerm.trim().toLowerCase();

    const patient = getPatient(plan.patientId);

    const patientName =
      patient?.fullName?.toLowerCase() ?? "";

    const planName =
      plan.planName?.toLowerCase() ?? "";

    const diagnosis =
      plan.diagnosis?.toLowerCase() ?? "";

    const planStatus =
      plan.status?.toLowerCase() ?? "";

    const therapyNames =
      (plan.therapies ?? [])
        .map(
          (therapy) =>
            therapy.therapyName?.toLowerCase() ?? ""
        )
        .join(" ");

    const matchesSearch =
      search === "" ||
      patientName.includes(search) ||
      planName.includes(search) ||
      diagnosis.includes(search) ||
      planStatus.includes(search) ||
      therapyNames.includes(search);

    const matchesStatus =
      statusFilter === "ALL" ||
      plan.status?.toUpperCase() === statusFilter;

    return matchesSearch && matchesStatus;
  });

  /*
   * ============================================================
   * FORMAT DATE
   * ============================================================
   */
  const formatDate = (date: string) => {
    if (!date) {
      return "—";
    }

    return new Date(
      `${date}T00:00:00`
    ).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  /*
   * ============================================================
   * FORMAT STATUS
   * ============================================================
   */
  const formatStatus = (status: string) => {
    if (!status) {
      return "Unknown";
    }

    return status
      .toLowerCase()
      .split("_")
      .map(
        (word) =>
          word.charAt(0).toUpperCase() +
          word.slice(1)
      )
      .join(" ");
  };

  /*
   * ============================================================
   * STATUS CLASSES
   * ============================================================
   */
  const getStatusClasses = (status: string) => {
    switch (status?.toUpperCase()) {
      case "PLANNED":
        return "border-[#C9DDF2] bg-[#EEF5FC] text-[#2F5B94]";

      case "IN_PROGRESS":
        return "border-[#C5E2D4] bg-[#EAF5F0] text-[#276B50]";

      case "COMPLETED":
        return "border-[#D7CCE9] bg-[#F1EDF9] text-[#64528A]";

      case "CANCELLED":
        return "border-[#EDC8C3] bg-[#FDF0EE] text-[#A24136]";

      default:
        return "border-[#DCE2D4] bg-[#F7F8F4] text-[#5C665B]";
    }
  };

  /*
   * ============================================================
   * STATUS DOT
   * ============================================================
   */
  const getStatusDot = (status: string) => {
    switch (status?.toUpperCase()) {
      case "PLANNED":
        return "bg-[#3B73B9]";

      case "IN_PROGRESS":
        return "bg-[#2F7D5D]";

      case "COMPLETED":
        return "bg-[#76649A]";

      case "CANCELLED":
        return "bg-[#C44D40]";

      default:
        return "bg-[#768074]";
    }
  };

  /*
   * ============================================================
   * CARD LEFT ACCENT
   * ============================================================
   */
  const getCardAccentClass = (status: string) => {
    switch (status?.toUpperCase()) {
      case "PLANNED":
        return "border-l-[#4F83C4]";

      case "IN_PROGRESS":
        return "border-l-[#34765E]";

      case "COMPLETED":
        return "border-l-[#76649A]";

      case "CANCELLED":
        return "border-l-[#C2594E]";

      default:
        return "border-l-[#6B8771]";
    }
  };

  /*
   * ============================================================
   * CLEAR FILTERS
   * ============================================================
   */
  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
  };

  /*
   * ============================================================
   * LOADING
   * ============================================================
   */
  if (loading) {
    return (
      <div className="flex min-h-[500px] items-center justify-center bg-[#F8F6F0]/60 px-6">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#DCE5D5] border-t-[#1F3D2E]" />

          <p className="mt-4 text-sm font-medium text-[#173D2D]">
            Loading therapy plans...
          </p>

          <p className="mt-1 text-xs text-[#766F63]">
            Fetching your treatment plans
          </p>
        </div>
      </div>
    );
  }

  /*
   * ============================================================
   * PAGE
   * ============================================================
   */
  return (
    <div className="w-full space-y-5 bg-[#F8F6F0]/60 px-6 py-5 lg:px-8">
      {/* ========================================================
          HEADER
      ========================================================= */}

      <DoctorPageHeading className="px-1" title="Therapy Plans" />

      {/* ========================================================
          SUMMARY CARDS
      ========================================================= */}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Plans */}
        <div className="flex h-full flex-col justify-between rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#DEC9AA] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#A46A4C] sm:text-[13px]">
                Total Plans
              </p>

              <p className="mt-1.5 text-[28px] font-bold leading-tight tracking-tight text-[#173D2D] tabular-nums sm:text-[30px]">
                {totalPlans}
              </p>
            </div>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E2CEB0] bg-[#EDE1CF] text-[#A46A4C]">
              <ClipboardList className="h-[18px] w-[18px]" />
            </div>
          </div>

          <p className="mt-2 text-xs text-[#8E6F4E]">
            All treatment plans
          </p>
        </div>

        {/* Planned */}
        <div className="flex h-full flex-col justify-between rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#BFCFDF] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#365F91] sm:text-[13px]">
                Planned
              </p>

              <p className="mt-1.5 text-[28px] font-bold leading-tight tracking-tight text-[#173D2D] tabular-nums sm:text-[30px]">
                {plannedPlans}
              </p>
            </div>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CADAEF] bg-[#DCE8F5] text-[#365F91]">
              <CalendarDays className="h-[18px] w-[18px]" />
            </div>
          </div>

          <p className="mt-2 text-xs text-[#547196]">
            Awaiting treatment
          </p>
        </div>

        {/* In Progress */}
        <div className="flex h-full flex-col justify-between rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#B6D7C7] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#34765E] sm:text-[13px]">
                In Progress
              </p>

              <p className="mt-1.5 text-[28px] font-bold leading-tight tracking-tight text-[#173D2D] tabular-nums sm:text-[30px]">
                {inProgressPlans}
              </p>
            </div>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C4DFD2] bg-[#DCECE3] text-[#34765E]">
              <Clock3 className="h-[18px] w-[18px]" />
            </div>
          </div>

          <p className="mt-2 text-xs text-[#4D7A67]">
            Active treatment
          </p>
        </div>

        {/* Completed */}
        <div className="flex h-full flex-col justify-between rounded-2xl border border-[#DED6ED] bg-[#F0EDF7] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#CFC4E4] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#76649A] sm:text-[13px]">
                Completed
              </p>

              <p className="mt-1.5 text-[28px] font-bold leading-tight tracking-tight text-[#173D2D] tabular-nums sm:text-[30px]">
                {completedPlans}
              </p>
            </div>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D3C7E8] bg-[#E5DFF0] text-[#76649A]">
              <CheckCircle2 className="h-[18px] w-[18px]" />
            </div>
          </div>

          <p className="mt-2 text-xs text-[#6E6089]">
            Finished treatment
          </p>
        </div>
      </div>

      {/* ========================================================
          SEARCH + STATUS FILTER (SLIM / COMPACT)
      ========================================================= */}

      <div className="rounded-2xl border border-[#DCE2D4] bg-white px-4 py-3.5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {/* Search */}
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8771]" />

            <input
              type="text"
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
              placeholder="Search patient, plan, diagnosis or therapy..."
              className="h-10 w-full rounded-xl border border-[#D8DDD0] bg-white pl-10 pr-9 text-sm text-[#173D2D] outline-none transition placeholder:text-[#8E9588] hover:border-[#B8C4B4] focus:border-[#6B8771] focus:ring-2 focus:ring-[#6B8771]/20"
            />

            {/* Clear button */}
            {searchTerm.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#766F63] transition hover:bg-[#F1F4EC] hover:text-[#1F3D2E]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Status Filters */}
          <div className="flex shrink-0 flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setStatusFilter("ALL")}
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition sm:text-[13px] ${
                statusFilter === "ALL"
                  ? "border-[#1F3D2E] bg-[#1F3D2E] text-white shadow-2xs"
                  : "border-[#DCE2D4] bg-[#F8F6F0]/70 text-[#4F5B4E] hover:border-[#B6C5B0] hover:bg-[#EEF3EA] hover:text-[#1F3D2E]"
              }`}
            >
              All
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter("PLANNED")}
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition sm:text-[13px] ${
                statusFilter === "PLANNED"
                  ? "border-[#1F3D2E] bg-[#1F3D2E] text-white shadow-2xs"
                  : "border-[#DCE2D4] bg-[#F8F6F0]/70 text-[#4F5B4E] hover:border-[#B6C5B0] hover:bg-[#EEF3EA] hover:text-[#1F3D2E]"
              }`}
            >
              Planned
            </button>

            <button
              type="button"
              onClick={() =>
                setStatusFilter("IN_PROGRESS")
              }
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition sm:text-[13px] ${
                statusFilter === "IN_PROGRESS"
                  ? "border-[#1F3D2E] bg-[#1F3D2E] text-white shadow-2xs"
                  : "border-[#DCE2D4] bg-[#F8F6F0]/70 text-[#4F5B4E] hover:border-[#B6C5B0] hover:bg-[#EEF3EA] hover:text-[#1F3D2E]"
              }`}
            >
              In Progress
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter("COMPLETED")}
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition sm:text-[13px] ${
                statusFilter === "COMPLETED"
                  ? "border-[#1F3D2E] bg-[#1F3D2E] text-white shadow-2xs"
                  : "border-[#DCE2D4] bg-[#F8F6F0]/70 text-[#4F5B4E] hover:border-[#B6C5B0] hover:bg-[#EEF3EA] hover:text-[#1F3D2E]"
              }`}
            >
              Completed
            </button>
          </div>
        </div>

        {/* Result count */}
        <div className="mt-3 flex items-center justify-between border-t border-[#ECEFE6] pt-2.5">
          <p className="text-xs text-[#766F63]">
            Showing{" "}
            <span className="font-semibold text-[#173D2D]">
              {filteredPlans.length}
            </span>{" "}
            of{" "}
            <span className="font-semibold text-[#173D2D]">
              {plans.length}
            </span>{" "}
            plans
          </p>

          {(searchTerm || statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-[#1F3D2E] transition hover:text-[#A46A4C]"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* ========================================================
          ERROR
      ========================================================= */}

      {error && (
        <div className="rounded-2xl border border-[#E6C7C1] bg-[#FDF0ED] px-5 py-4 shadow-2xs">
          <p className="text-sm font-medium text-[#914D43]">
            {error}
          </p>
        </div>
      )}

      {/* ========================================================
          NO RESULTS
      ========================================================= */}

      {!error && filteredPlans.length === 0 && (
        <div className="rounded-2xl border border-[#DCE2D4] bg-white px-6 py-14 text-center shadow-sm">
          <div className="mx-auto flex h-13 w-13 items-center justify-center rounded-2xl bg-[#EAF3EF] text-[#34765E]">
            <Search className="h-6 w-6" />
          </div>

          <h2 className="mt-4 text-lg font-semibold text-[#173D2D]">
            {searchTerm || statusFilter !== "ALL"
              ? "No matching therapy plans"
              : "No therapy plans yet"}
          </h2>

          <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-[#766F63]">
            {searchTerm || statusFilter !== "ALL"
              ? "Try a different search term or clear the filters to see all treatment plans."
              : "Therapy plans that you create for your patients will appear here."}
          </p>

          {(searchTerm || statusFilter !== "ALL") && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-5 rounded-xl bg-[#1F3D2E] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#294C3A]"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* ========================================================
          THERAPY PLANS
      ========================================================= */}

      {!error && filteredPlans.length > 0 && (
        <div className="space-y-4">
          {filteredPlans.map((plan) => {
            const patient = getPatient(plan.patientId);

            return (
              <div
                key={plan.id}
                className={`rounded-2xl border border-[#DCE2D4] border-l-4 bg-white p-5 shadow-sm transition hover:border-[#B8CBB8] hover:shadow-md ${getCardAccentClass(
                  plan.status
                )}`}
              >
                {/* ------------------------------------------------
                    PLAN HEADER
                ------------------------------------------------- */}

                <div className="flex flex-col gap-3.5 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-semibold leading-snug text-[#173D2D] sm:text-[19px]">
                        {plan.planName}
                      </h2>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${getStatusClasses(
                          plan.status
                        )}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${getStatusDot(
                            plan.status
                          )}`}
                        />

                        {formatStatus(plan.status)}
                      </span>
                    </div>

                    {/* Patient */}
                    <div className="mt-2 flex flex-wrap items-center gap-2.5">
                      <div className="flex items-center gap-2 text-sm text-[#4F5B4E]">
                        <UserRound className="h-4 w-4 shrink-0 text-[#6B8771]" />

                        <span className="font-medium text-[#173D2D]">
                          {patient?.fullName ??
                            "Unknown Patient"}
                        </span>
                      </div>

                      <span className="rounded-md border border-[#E5E2D6] bg-[#F8F6F0] px-2 py-0.5 text-[11px] font-medium text-[#766F63]">
                        Plan ID: {plan.id.slice(-8)}
                      </span>
                    </div>
                  </div>

                  {/* Dates */}
                  <div className="flex w-fit shrink-0 items-center gap-2 rounded-xl border border-[#DCE5D5] bg-[#F8F6F0] px-3.5 py-2 text-xs font-medium text-[#374338] sm:text-[13px]">
                    <CalendarDays className="h-4 w-4 text-[#1F3D2E]" />

                    <span>
                      {formatDate(plan.startDate)}

                      <span className="mx-1.5 text-[#9AA396]">
                        →
                      </span>

                      {formatDate(plan.endDate)}
                    </span>
                  </div>
                </div>

                {/* Divider */}
                <div className="my-4 h-px bg-[#ECEFE6]" />

                {/* ------------------------------------------------
                    DIAGNOSIS
                ------------------------------------------------- */}

                <div className="rounded-xl border border-[#D4DFCD] bg-[#F3F7F0] p-3.5">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C9DBC2] bg-[#E5EFE0] text-[#1F3D2E]">
                      <Stethoscope className="h-4 w-4" />
                    </div>

                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B8771]">
                        Diagnosis
                      </p>

                      <p className="mt-0.5 text-sm font-medium leading-relaxed text-[#173D2D]">
                        {plan.diagnosis ||
                          "No diagnosis provided"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* ------------------------------------------------
                    TREATMENT SCHEDULE
                ------------------------------------------------- */}

                <div className="mt-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-[#173D2D]">
                        Treatment Schedule
                      </p>

                      <p className="mt-0.5 text-xs text-[#766F63]">
                        Therapies included in this treatment
                        plan
                      </p>
                    </div>

                    <span className="shrink-0 rounded-full border border-[#DCE2D4] bg-[#F8F6F0] px-2.5 py-0.5 text-xs font-medium text-[#4F5B4E]">
                      {plan.therapies?.length ?? 0}{" "}
                      {(plan.therapies?.length ?? 0) === 1
                        ? "therapy"
                        : "therapies"}
                    </span>
                  </div>

                  {plan.therapies &&
                    plan.therapies.length > 0 ? (
                    <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                      {plan.therapies.map(
                        (therapy, index) => (
                          <div
                            key={`${plan.id}-${therapy.day}-${therapy.sequenceOrder}-${index}`}
                            className="rounded-xl border border-[#DCE5D5] bg-[#F8FAF6] p-3.5 transition hover:border-[#B8CBB8]"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <p className="min-w-0 break-words text-sm font-semibold leading-snug text-[#173D2D]">
                                {therapy.therapyName}
                              </p>

                              <span className="shrink-0 rounded-md border border-[#CFE0D4] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1F3D2E] shadow-2xs">
                                Day {therapy.day}
                              </span>
                            </div>

                            <p className="mt-2 text-xs text-[#6B7468]">
                              {therapy.durationMinutes}{" "}
                              minutes

                              <span className="mx-1.5 text-[#9AA396]">
                                •
                              </span>

                              Sequence{" "}
                              {therapy.sequenceOrder}
                            </p>
                          </div>
                        )
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 rounded-xl border border-dashed border-[#D6DDD0] bg-[#FAF9F4] px-4 py-5 text-center">
                      <p className="text-sm text-[#766F63]">
                        No therapies added to this plan.
                      </p>
                    </div>
                  )}
                </div>

                {/* ------------------------------------------------
                    ACTION
                ------------------------------------------------- */}

                <div className="mt-4 flex items-center justify-end border-t border-[#ECEFE6] pt-3.5">
                  <Link
                    to={`/doctor/patients/${plan.patientId}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8DCCB] bg-[#F8FAF6] px-3.5 py-2 text-xs font-semibold text-[#1F3D2E] transition hover:border-[#1F3D2E] hover:bg-[#1F3D2E] hover:text-white"
                  >
                    View Patient Record
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default DoctorTherapyPlansPage;