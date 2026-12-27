import React, { useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, CalendarDays, CheckCircle2, ClipboardCheck,
  FileText, HeartPulse, Loader2, MessageSquareText, Stethoscope, TrendingUp,
} from "lucide-react";
import apiClient from "../../services/api/client";

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}
interface PatientProfile {
  id: string;
  fullName?: string;
  name?: string;
  email?: string;
}
interface PatientProgress {
  id: string;
  patientId: string;
  therapyPlanId: string;
  therapySessionId?: string;
  therapyName?: string;
  assessmentDate: string;
  dayNumber: number;
  symptoms?: string;
  observations?: string;
  improvementPercentage?: number | null;
  therapyResponse?: string;
  discomfortSideEffects?: string;
  practitionerNotes?: string;
  notesForDoctor?: string;
  clinicalAssessment?: string;
  treatmentAdjustments?: string;
  nextRecommendation?: string;
  assessedByTherapistName?: string;
  reviewedByDoctorName?: string;
  reviewedAt?: string;
}
type FilterType = "ALL" | "LATEST";

const isReviewed = (item: PatientProgress) =>
  Boolean(item.reviewedAt || item.reviewedByDoctorName);

const formatDate = (value?: string) => {
  if (!value) return "—";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T12:00:00` : value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
    });
};

type DetailTone = "symptoms" | "observations" | "response" | "warning";

const DETAIL_TONE_CLASSES: Record<
  DetailTone,
  { container: string; icon: string; title: string }
> = {
  symptoms: {
    container: "border-[#E7EBE3] bg-[#F7F8F5]",
    icon: "text-[#637D5D]",
    title: "text-[#526C50]",
  },
  observations: {
    container: "border-[#EAE4F0] bg-[#F4F1F8]",
    icon: "text-[#85749C]",
    title: "text-[#71618D]",
  },
  response: {
    container: "border-[#E1EAF3] bg-[#EDF3F9]",
    icon: "text-[#647F9D]",
    title: "text-[#526F91]",
  },
  warning: {
    container: "border-[#F1E3CB] bg-[#FFF5E9]",
    icon: "text-[#A47B43]",
    title: "text-[#9A7138]",
  },
};

const Detail = ({
  icon, title, children, tone = "symptoms",
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  tone?: DetailTone;
}) => {
  const styles = DETAIL_TONE_CLASSES[tone];
  return (
    <div className={`rounded-xl border p-4 ${styles.container}`}>
      <div className="flex items-center gap-2">
        <span className={styles.icon}>{icon}</span>
        <h4 className={`text-[11px] font-semibold uppercase tracking-[0.13em] ${styles.title}`}>
          {title}
        </h4>
      </div>
      <p className="mt-2.5 text-sm leading-6 text-[#53635A]">
        {children}
      </p>
    </div>
  );
};

const PatientProgressPage: React.FC = () => {
  const [progress, setProgress] = useState<PatientProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<FilterType>("ALL");

  useEffect(() => {
    const fetchProgress = async () => {
      try {
        setLoading(true);
        setError("");
        const profileResponse = await apiClient.get<ApiResponse<PatientProfile>>(
          "/patients/me"
        );
        const patientId = profileResponse.data.data?.id;
        if (!patientId) throw new Error("Unable to determine the logged-in patient.");

        const response = await apiClient.get<ApiResponse<PatientProgress[]>>(
          `/patient-progress/patient/${patientId}`
        );
        if (response.data.success) setProgress(response.data.data || []);
        else setError(response.data.message || "Unable to fetch patient progress.");
      } catch (err: any) {
        console.error("Unable to fetch patient progress:", err);
        setError(
          err?.response?.data?.message || err?.message ||
          "Unable to load your progress."
        );
      } finally {
        setLoading(false);
      }
    };
    fetchProgress();
  }, []);

  const sorted = useMemo(
    () => [...progress].sort((a, b) =>
      new Date(b.assessmentDate).getTime() -
      new Date(a.assessmentDate).getTime() || b.dayNumber - a.dayNumber
    ),
    [progress]
  );
  const shown = filter === "LATEST" ? sorted.slice(0, 1) : sorted;
  const latest = sorted[0];
  const reviewedWithPercent = progress.filter(
    item => isReviewed(item) &&
      item.improvementPercentage !== null &&
      item.improvementPercentage !== undefined
  );
  const average = reviewedWithPercent.length
    ? Math.round(
      reviewedWithPercent.reduce(
        (sum, item) => sum + (item.improvementPercentage ?? 0), 0
      ) / reviewedWithPercent.length
    )
    : null;
  const latestPercent = latest && isReviewed(latest) &&
    latest.improvementPercentage !== null &&
    latest.improvementPercentage !== undefined
    ? latest.improvementPercentage
    : null;

  const heading = (
    <header className="mb-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
        YOUR AYURVEDIC CARE
      </p>
      <div className="mt-1 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[30px]">
            My Progress
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#68736C]">
            A clear view of your therapy journey, session observations and doctor-reviewed progress.
          </p>
        </div>
        {progress.length > 0 && (
          <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-[#E9E4DB] bg-[#FFFDF9] px-3.5 py-2 text-xs font-medium text-[#1F3D2E] shadow-2xs">
            <Activity size={15} className="text-[#A46A4C]" />
            {progress.length} {progress.length === 1 ? "assessment" : "assessments"}
          </span>
        )}
      </div>
    </header>
  );

  if (loading || error || progress.length === 0) {
    return (
      <div className="min-h-full bg-[#F8F6F0] p-6 lg:p-8">
        {heading}
        <div className="rounded-3xl border border-[#E9E4DB] bg-[#FFFDF9] px-6 py-14 text-center shadow-sm">
          {loading ? (
            <>
              <Loader2 className="mx-auto animate-spin text-[#526F91]" size={28} />
              <p className="mt-3 text-sm text-[#68736C]">Loading your progress...</p>
            </>
          ) : error ? (
            <>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F8EBE6] text-[#A65C58]">
                <AlertTriangle size={22} />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-[#1F3D2E]">
                Unable to load your progress
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#68736C]">{error}</p>
            </>
          ) : (
            <>
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF0E3] text-[#526C50]">
                <TrendingUp size={26} />
              </div>
              <h2 className="mt-5 text-xl font-semibold text-[#1F3D2E]">
                Your progress journey starts here
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#68736C]">
                Your therapist will add an assessment after each completed therapy session.
                You will see those updates here along with your doctor&apos;s clinical review.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[#F8F6F0] p-6 lg:p-8">
      {heading}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[
          {
            label: "Total assessments",
            value: String(progress.length),
            note: "Recorded therapy sessions",
            icon: <ClipboardCheck size={20} />,
            cardClasses: "border-[#DCE7F4] bg-[#EAF1FA] hover:border-[#C5D8EE]",
            iconClasses: "bg-[#DCE7F5] text-[#526F91]",
            labelClass: "text-[#526B88]",
            valueClass: "text-[#304D72]",
            noteClass: "text-[#64748B]",
          },
          {
            label: "Average improvement",
            value: average === null ? "—" : `${average}%`,
            note: "From doctor-reviewed assessments",
            icon: <TrendingUp size={20} />,
            cardClasses: "border-[#DCE5D4] bg-[#EAF0E3] hover:border-[#C6D6BA]",
            iconClasses: "bg-[#DCE7D5] text-[#526C50]",
            labelClass: "text-[#526C50]",
            valueClass: "text-[#294C37]",
            noteClass: "text-[#647363]",
          },
          {
            label: "Latest improvement",
            value: latestPercent === null ? "—" : `${latestPercent}%`,
            note: latest && !isReviewed(latest)
              ? "Awaiting doctor review" : "Most recent reviewed result",
            icon: <HeartPulse size={20} />,
            cardClasses: "border-[#E6DFF2] bg-[#F0EDF8] hover:border-[#D4C8EB]",
            iconClasses: "bg-[#E5DEF2] text-[#71618D]",
            labelClass: "text-[#71618D]",
            valueClass: "text-[#5E4D7C]",
            noteClass: "text-[#746987]",
          },
        ].map(card => (
          <div
            key={card.label}
            className={`flex h-full items-center justify-between gap-4 rounded-2xl border p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${card.cardClasses}`}
          >
            <div className="min-w-0">
              <p className={`text-[11px] font-semibold uppercase tracking-[0.13em] ${card.labelClass}`}>
                {card.label}
              </p>

              <p className={`mt-2 text-[30px] font-semibold leading-none tracking-tight tabular-nums sm:text-[32px] ${card.valueClass}`}>
                {card.value}
              </p>

              <p className={`mt-2 text-xs font-medium sm:text-[13px] ${card.noteClass}`}>
                {card.note}
              </p>
            </div>

            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${card.iconClasses}`}>
              {card.icon}
            </span>
          </div>
        ))}
      </section>

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#1F3D2E]">Treatment history</h2>
          <p className="mt-1 text-sm text-[#68736C]">Your progress, session by session</p>
        </div>
        <div className="inline-flex w-fit rounded-full border border-[#E9E4DB] bg-[#FFFDF9] p-1 shadow-2xs">
          {(["ALL", "LATEST"] as FilterType[]).map(value => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium transition ${filter === value
                  ? "bg-[#1F3D2E] text-white shadow-xs"
                  : "text-[#68736C] hover:bg-[#F2EEE6] hover:text-[#1F3D2E]"
                }`}
            >
              {value === "ALL" ? "All assessments" : "Latest"}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-5">
        {shown.map((item, index) => {
          const reviewed = isReviewed(item);
          const improvement = reviewed &&
            item.improvementPercentage !== null &&
            item.improvementPercentage !== undefined
            ? Math.min(Math.max(item.improvementPercentage, 0), 100)
            : null;

          return (
            <article
              key={item.id}
              className="overflow-hidden rounded-2xl border border-[#E9E4DB] bg-[#FFFDF9] shadow-sm transition duration-200 hover:shadow-md"
            >
              <div className="flex flex-col gap-4 border-b border-[#EFE4D5] bg-[#F6EFE5] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex min-w-0 items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEE2D1] text-[#A46A4C]">
                    <CalendarDays size={20} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-[#493F35]">Day {item.dayNumber}</h3>
                      {item.therapyName && (
                        <>
                          <span className="text-[#B8AA99]">·</span>
                          <span className="text-sm font-medium text-[#735F4D]">{item.therapyName}</span>
                        </>
                      )}
                      {index === 0 && (
                        <span className="rounded-full bg-[#F0EDF8] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#71618D]">
                          Latest
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#827263]">
                      Session assessment · {formatDate(item.assessmentDate)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${reviewed ? "bg-[#E8F2EB] text-[#427254]" : "bg-[#FFF1DB] text-[#9A7138]"
                    }`}>
                    {reviewed ? <CheckCircle2 size={14} /> : <Activity size={14} />}
                    {reviewed ? "Doctor reviewed" : "Awaiting doctor review"}
                  </span>
                  <div className="rounded-xl border border-[#DCE7F4] bg-[#EAF1FA] px-4 py-2 text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#64748B]">
                      Improvement
                    </p>
                    <p className="mt-0.5 text-lg font-semibold tabular-nums text-[#304D72]">
                      {improvement === null ? "—" : `${improvement}%`}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-3.5 p-5 sm:grid-cols-2 sm:p-6">
                <Detail icon={<Activity size={16} />} title="Symptoms" tone="symptoms">
                  {item.symptoms || "No symptoms recorded."}
                </Detail>
                <Detail icon={<FileText size={16} />} title="Therapist observations" tone="observations">
                  {item.observations || "No observations recorded."}
                </Detail>
                <Detail icon={<HeartPulse size={16} />} title="Therapy response" tone="response">
                  {item.therapyResponse || "No therapy response recorded."}
                </Detail>
                {item.discomfortSideEffects && (
                  <Detail icon={<AlertTriangle size={16} />} title="Discomfort / side effects" tone="warning">
                    {item.discomfortSideEffects}
                  </Detail>
                )}
              </div>

              {/* Internal practitioner notes and notes intended for the doctor
                  are deliberately not exposed in the patient-facing portal. */}
              {reviewed && (item.clinicalAssessment || item.treatmentAdjustments) && (
                <div className="mx-5 mb-4 rounded-xl border border-[#DCE7F4] bg-[#EAF1FA] p-4 sm:mx-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE7F4] pb-3">
                    <div className="flex items-center gap-2 text-[#526F91]">
                      <Stethoscope size={17} />
                      <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#45678F]">
                        Doctor&apos;s review
                      </h4>
                    </div>
                    {item.reviewedByDoctorName && (
                      <span className="text-xs text-[#64748B]">
                        Reviewed by Dr. {item.reviewedByDoctorName}
                        {item.reviewedAt ? ` · ${formatDate(item.reviewedAt)}` : ""}
                      </span>
                    )}
                  </div>
                  {item.clinicalAssessment && (
                    <p className="mt-3 text-sm leading-6 text-[#40556B]">{item.clinicalAssessment}</p>
                  )}
                  {item.treatmentAdjustments && (
                    <div className="mt-3 rounded-lg border border-[#E1EAF3] bg-[#F5F8FC] px-3.5 py-3 text-sm leading-6 text-[#526B88]">
                      <strong className="text-[#45678F]">Treatment adjustments: </strong>
                      {item.treatmentAdjustments}
                    </div>
                  )}
                </div>
              )}

              {item.nextRecommendation && (
                <div className="mx-5 mb-5 rounded-xl border border-[#F0DFD6] bg-[#F8EBE6] px-4 py-4 sm:mx-6 sm:mb-6">
                  <div className="flex items-center gap-2 text-[#A46A4C]">
                    <MessageSquareText size={16} />
                    <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#A46A4C]">
                      Next recommendation
                    </h4>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[#76594C]">{item.nextRecommendation}</p>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};

export default PatientProgressPage;
