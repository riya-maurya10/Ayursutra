
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Phone,
  Search,
  UsersRound,
} from "lucide-react";

import {
  getAllPatients,
} from "../../services/doctor/doctorService";

import type {
  PatientResponse,
} from "../../services/doctor/doctorService";
import { DoctorPageHeading } from "../../components/doctor/DoctorPageHeading";

function MyPatientsPage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadPatients();
  }, []);

  const loadPatients = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getAllPatients();

      setPatients(data);
    } catch (err) {
      console.error("Failed to load patients:", err);
      setError("Unable to load patients.");
    } finally {
      setLoading(false);
    }
  };

  const filteredPatients = useMemo(() => {
    const value = search.trim().toLowerCase();

    if (!value) {
      return patients;
    }

    return patients.filter((patient) =>
      [
        patient.fullName,
        patient.email,
        patient.phone,
        patient.gender,
      ]
        .filter(Boolean)
        .some((field) =>
          String(field).toLowerCase().includes(value)
        )
    );
  }, [patients, search]);

  const getInitials = (name?: string) => {
    if (!name) return "P";

    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("");
  };

  return (
    <div className="w-full space-y-5 bg-[#F8F6F0]/60 px-6 py-5 lg:px-8">

      {/* PAGE HEADER */}
      <DoctorPageHeading className="px-1" title="My Patients" />

      {/* SEARCH / SUMMARY */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#DCE2D4] bg-white px-4 py-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between">

        {/* Search */}
        <div className="relative w-full sm:max-w-[440px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8771]" />

          <input
            type="text"
            placeholder="Search by name, email or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-xl border border-[#D8DDD0] bg-white pl-10 pr-4 text-sm text-[#173F32] outline-none transition placeholder:text-[#8E9588] hover:border-[#B8C4B4] focus:border-[#6B8771] focus:ring-2 focus:ring-[#6B8771]/20"
          />
        </div>

        {/* Count */}
        <div className="w-fit rounded-xl border border-[#E4E8DE] bg-[#F8F6F0] px-3.5 py-2 text-xs font-medium text-[#665849] sm:text-[13px]">
          <span className="font-semibold text-[#173F32] tabular-nums">
            {filteredPatients.length}
          </span>{" "}
          {filteredPatients.length === 1 ? "patient" : "patients"} under your care
        </div>
      </div>

      {/* CONTENT */}
      <div className="overflow-hidden rounded-2xl border border-[#DCE2D4] bg-white shadow-sm">

        {/* Card heading */}
        <div className="flex items-center gap-3.5 border-b border-[#DCE2D4] bg-[#F3F7F0] px-5 py-4 sm:px-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C9DBC2] bg-[#E5EFE0] text-[#1F3D2E]">
            <UsersRound className="h-[18px] w-[18px]" />
          </div>

          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-[#173F32] sm:text-lg">
              Patient Records
            </h2>

            <p className="mt-0.5 text-xs text-[#6B7468] sm:text-[13px]">
              Select a patient to view their clinical record and treatment plan.
            </p>
          </div>
        </div>

        {/* LOADING */}
        {loading && (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-[#DCE5D5] border-t-[#1F3D2E]" />

            <p className="mt-4 text-sm font-medium text-[#173F32]">
              Loading patient records...
            </p>
          </div>
        )}

        {/* ERROR */}
        {!loading && error && (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E6C7C1] bg-[#FDF0ED] text-[#914D43]">
              <AlertCircle className="h-5 w-5" />
            </div>

            <p className="mt-3 text-sm font-medium text-[#914D43]">
              {error}
            </p>

            <button
              type="button"
              onClick={loadPatients}
              className="mt-4 inline-flex items-center justify-center rounded-xl bg-[#1F3D2E] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#294C3A] sm:text-sm cursor-pointer"
            >
              Try Again
            </button>
          </div>
        )}

        {/* EMPTY */}
        {!loading &&
          !error &&
          filteredPatients.length === 0 && (
            <div className="px-6 py-14 text-center">

              <div className="mx-auto flex h-13 w-13 items-center justify-center rounded-2xl bg-[#EAF3EF] text-[#34765E]">
                <UsersRound className="h-6 w-6" />
              </div>

              <h3 className="mt-4 text-base font-semibold text-[#173F32] sm:text-lg">
                {search
                  ? "No matching patients"
                  : "No patients found"}
              </h3>

              <p className="mx-auto mt-1.5 max-w-md text-sm text-[#766F63]">
                {search
                  ? "Try searching with a different name, email or phone number."
                  : "Patient records will appear here once they are registered."}
              </p>

            </div>
          )}

        {/* PATIENT LIST */}
        {!loading &&
          !error &&
          filteredPatients.length > 0 && (
            <div>

              {/* Column heading */}
              <div className="hidden grid-cols-[minmax(260px,2fr)_1fr_1fr_160px] border-b border-[#E5E8DE] bg-[#FAF9F4] px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#766F63] md:grid">

                <div>Patient</div>
                <div>Age / Gender</div>
                <div>Contact</div>
                <div className="text-right">Action</div>

              </div>

              {/* Rows */}
              {filteredPatients.map((patient) => (
                <div
                  key={patient.id}
                  className="group border-b border-[#ECEFE6] px-5 py-4 transition last:border-b-0 hover:bg-[#F7FAF5] md:px-6"
                >

                  <div className="grid gap-4 md:grid-cols-[minmax(260px,2fr)_1fr_1fr_160px] md:items-center">

                    {/* PATIENT */}
                    <div className="flex min-w-0 items-center gap-3.5">

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C9DBC2] bg-[#EAF2E6] text-xs font-bold text-[#1F3D2E] sm:h-11 sm:w-11 sm:text-sm">
                        {getInitials(patient.fullName)}
                      </div>

                      <div className="min-w-0 flex-1">

                        <p className="truncate text-[15px] font-semibold text-[#173F32] sm:text-base">
                          {patient.fullName || "Unnamed Patient"}
                        </p>

                        <p className="mt-0.5 truncate text-xs text-[#766F63] sm:text-[13px]">
                          {patient.email || "No email available"}
                        </p>

                      </div>

                    </div>

                    {/* AGE / GENDER */}
                    <div className="min-w-0">

                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9588] md:hidden">
                        Demographics
                      </p>

                      <p className="mt-1 text-sm font-medium text-[#374338] md:mt-0">
                        {patient.age ?? "—"} years
                        <span className="mx-2 text-[#B5AEA1]">
                          •
                        </span>
                        {patient.gender || "—"}
                      </p>

                    </div>

                    {/* CONTACT */}
                    <div className="min-w-0">

                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E9588] md:hidden">
                        Contact
                      </p>

                      <div className="mt-1 flex min-w-0 items-center gap-2 text-sm font-medium text-[#374338] md:mt-0">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-[#6B8771]" />
                        <span className="truncate">
                          {patient.phone || "No phone available"}
                        </span>
                      </div>

                    </div>

                    {/* ACTION */}
                    <div className="flex md:justify-end">

                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/doctor/patients/${patient.id}`
                          )
                        }
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#294C3A] md:w-auto sm:text-[13px] cursor-pointer"
                      >
                        View Patient
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>

                    </div>

                  </div>

                </div>
              ))}

            </div>
          )}

      </div>
    </div>
  );
}

export default MyPatientsPage;
