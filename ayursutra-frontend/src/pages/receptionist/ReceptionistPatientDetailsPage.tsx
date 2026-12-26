import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Mail,
  MapPin,
  Phone,
  UserRound,
  CalendarDays,
  HeartPulse,
  Loader2,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import {
  getPatientById,
  type PatientResponse,
} from "../../services/doctor/doctorService";

function ReceptionistPatientDetailsPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [patient, setPatient] = useState<PatientResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadPatient = async () => {
      if (!id) {
        setError("Patient ID is missing.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const data = await getPatientById(id);

        if (!mounted) return;

        setPatient(data);
      } catch (err: any) {
        if (!mounted) return;

        setError(
          err?.response?.data?.message ||
            "Unable to load patient details."
        );
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadPatient();

    return () => {
      mounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[500px] items-center justify-center">
        <div className="flex items-center gap-3 text-[#6B7F4E]">
          <Loader2
            size={22}
            className="animate-spin"
          />
          <span className="text-sm font-medium">
            Loading patient details...
          </span>
        </div>
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 py-2">

        <button
          type="button"
          onClick={() => navigate("/receptionist/patients")}
          className="inline-flex items-center gap-2 rounded-xl border border-[#1F3D2E]/25 bg-white px-4 py-2.5 text-sm font-medium text-[#1F3D2E] shadow-xs transition hover:border-[#1F3D2E]/45 hover:bg-[#F2F6F0]"
        >
          <ArrowLeft size={17} />
          Back to Patients
        </button>

        <div className="rounded-2xl border border-[#E6C7C1] bg-[#FDF0ED] px-5 py-4 text-sm text-[#914D43]">
          {error || "Patient details could not be found."}
        </div>

      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7 py-2">

      {/* =====================================================
          PAGE HEADER
      ===================================================== */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#71834F]">
            Front Desk
          </p>

          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-[#1F3D2E]">
            Patient Details
          </h1>

          <p className="mt-1.5 text-sm text-[#7A806F]">
            View registered patient information.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/receptionist/patients")}
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-[#1F3D2E]/25 bg-white px-4 py-2.5 text-sm font-medium text-[#1F3D2E] shadow-xs transition hover:border-[#1F3D2E]/45 hover:bg-[#F2F6F0]"
        >
          <ArrowLeft size={17} />
          Back to Patients
        </button>

      </div>

      {/* =====================================================
          PATIENT PROFILE HEADER
      ===================================================== */}

      <div className="overflow-hidden rounded-3xl border border-[#DCE5D5] bg-white shadow-sm">

        <div className="border-b border-[#ECE6D8] bg-[#FCFBF7] px-6 py-7 md:px-8">

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">

            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#D4E2CF] bg-[#EEF3EA] shadow-xs">
              <UserRound
                size={34}
                className="text-[#4F6B43]"
              />
            </div>

            <div className="min-w-0">

              <h2 className="text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[26px]">
                {patient.fullName}
              </h2>

              <span className="mt-2 inline-flex items-center rounded-full border border-[#DCE5D5] bg-[#F3F6F0] px-3 py-1 text-xs font-medium text-[#53683D]">
                Patient ID: {patient.id}
              </span>

            </div>

          </div>

        </div>

        {/* ===================================================
            BASIC INFORMATION
        =================================================== */}

        <div className="p-6 md:p-8">

          <div className="grid gap-5 md:grid-cols-2">

            {/* Age */}

            <div className="h-full rounded-2xl border border-[#D5E1F0] bg-[#EAF1F8] p-5 shadow-xs transition duration-200 hover:border-[#C2D4EB]">

              <div className="flex items-center gap-3.5">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
                  <CalendarDays size={19} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#4E6D94]">
                    Age
                  </p>

                  <p className="mt-1 text-base font-semibold text-[#365F91]">
                    {patient.age ?? "Not provided"}
                  </p>
                </div>

              </div>

            </div>

            {/* Gender */}

            <div className="h-full rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-5 shadow-xs transition duration-200 hover:border-[#DEC9AA]">

              <div className="flex items-center gap-3.5">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EDE1CF] text-[#936B3D]">
                  <UserRound size={19} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#7E613E]">
                    Gender
                  </p>

                  <p className="mt-1 text-base font-semibold text-[#936B3D]">
                    {patient.gender || "Not provided"}
                  </p>
                </div>

              </div>

            </div>

            {/* Phone */}

            <div className="h-full rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-5 shadow-xs transition duration-200 hover:border-[#BCD9CB]">

              <div className="flex items-center gap-3.5">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
                  <Phone size={19} />
                </div>

                <div className="min-w-0">

                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#4A7565]">
                    Phone
                  </p>

                  <p className="mt-1 truncate text-base font-semibold text-[#34765E]">
                    {patient.phone || "Not provided"}
                  </p>

                </div>

              </div>

            </div>

            {/* Email */}

            <div className="h-full rounded-2xl border border-[#DED6ED] bg-[#F0EDF7] p-5 shadow-xs transition duration-200 hover:border-[#CFC4E4]">

              <div className="flex items-center gap-3.5">

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E5DFF0] text-[#76649A]">
                  <Mail size={19} />
                </div>

                <div className="min-w-0">

                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#6E6089]">
                    Email
                  </p>

                  <p className="mt-1 truncate text-base font-semibold text-[#76649A]">
                    {patient.email || "Not provided"}
                  </p>

                </div>

              </div>

            </div>

          </div>

          {/* =================================================
              ADDRESS
          ================================================= */}

          <div className="mt-5 rounded-2xl border border-[#D4E1CD] bg-[#EEF3EA]/75 p-5 sm:p-6">

            <div className="flex items-start gap-3.5">

              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E1EAD9] text-[#4F6B43]">
                <MapPin size={19} />
              </div>

              <div className="min-w-0">

                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#53683D]">
                  Address
                </p>

                <p className="mt-1.5 text-sm leading-relaxed text-[#2F4A3B]">
                  {patient.address || "Address not provided"}
                </p>

              </div>

            </div>

          </div>

          {/* =================================================
              MEDICAL HISTORY
          ================================================= */}

          <div className="mt-5 rounded-2xl border border-[#E9DCC8] bg-[#FAF6EE] p-5 sm:p-6">

            <div className="flex items-start gap-3.5">

              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F2E5D5] text-[#A46A4C]">
                <HeartPulse size={19} />
              </div>

              <div className="min-w-0">

                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8E5B40]">
                  Medical History
                </p>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#3F4A43]">
                  {patient.medicalHistory ||
                    "No medical history provided."}
                </p>

              </div>

            </div>

          </div>

        </div>

      </div>

    </div>
  );
}

export default ReceptionistPatientDetailsPage;