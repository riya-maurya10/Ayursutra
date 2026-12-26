import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Users,
  UserRound,
  Phone,
  Mail,
  MapPin,
  CalendarDays,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

import {
  getMyPatients,
  type PatientResponse,
} from "../../services/therapist/therapistService";

function AssignedPatientsPage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [filteredPatients, setFilteredPatients] = useState<PatientResponse[]>(
    []
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchPatients = async () => {
    try {
      setLoading(true);
      setError("");

      const data = await getMyPatients();

      setPatients(data);
      setFilteredPatients(data);
    } catch (err) {
      console.error("Failed to fetch assigned patients:", err);
      setError(
        "Unable to load your assigned patients. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  useEffect(() => {
    const query = searchTerm.trim().toLowerCase();

    if (!query) {
      setFilteredPatients(patients);
      return;
    }

    const filtered = patients.filter((patient) => {
      return (
        patient.fullName.toLowerCase().includes(query) ||
        patient.email.toLowerCase().includes(query) ||
        patient.phone.includes(query)
      );
    });

    setFilteredPatients(filtered);
  }, [searchTerm, patients]);

  const handleViewPatient = (patientId: string) => {
    navigate(`/therapist/patients/${patientId}`);
  };

  return (
    <div className="px-5 py-7 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">

        {/* =====================================================
            PAGE HEADER
            ===================================================== */}

        <section className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#71834F]">
            PATIENT CARE
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-[#1F3D2E] sm:text-4xl">
            Assigned Patients
          </h1>

          <p className="max-w-2xl text-sm leading-relaxed text-[#7A806F]">
            View and manage the patients currently assigned to your
            therapy sessions.
          </p>
        </section>

        {/* =====================================================
            SUMMARY CARD
            ===================================================== */}

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="h-full rounded-2xl border border-[#D5E1F0] bg-[#EAF1F8] p-6 shadow-sm transition duration-200 hover:border-[#C2D4EB] hover:bg-[#E3ECF6] hover:shadow-md">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#365F91]">
                  Assigned Patients
                </p>

                <p className="mt-2.5 text-3xl font-bold tracking-tight text-[#365F91]">
                  {loading ? "—" : patients.length}
                </p>

                <p className="mt-1.5 text-xs text-[#4E6D94]">
                  Patients currently in your care
                </p>
              </div>

              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#D9E6F3] text-[#365F91]">
                <Users size={22} />
              </div>
            </div>
          </div>

          <div className="h-full rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-6 shadow-sm transition duration-200 hover:border-[#DFCEB3] hover:bg-[#EFE6D8] hover:shadow-md">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#936B3D]">
                  Showing
                </p>

                <p className="mt-2.5 text-3xl font-bold tracking-tight text-[#936B3D]">
                  {loading ? "—" : filteredPatients.length}
                </p>

                <p className="mt-1.5 text-xs text-[#7E5D38]">
                  Matching patients
                </p>
              </div>

              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EADEC9] text-[#936B3D]">
                <UserRound size={22} />
              </div>
            </div>
          </div>
        </section>

        {/* =====================================================
            SEARCH
            ===================================================== */}

        <section className="rounded-2xl border border-[#DCE3D7] bg-white p-5 shadow-sm sm:p-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#5F6D5A]">
            Find a patient
          </p>

          <div className="relative">
            <div className="pointer-events-none absolute left-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-[#EEF3EA] text-[#3F684F]">
              <Search size={16} />
            </div>

            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search patients by name, email or phone..."
              className="h-[50px] w-full rounded-xl border border-[#D9DDCF] bg-[#FAFBF7] pl-14 pr-4 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#9A9F92] focus:border-[#8FA68E] focus:bg-white focus:ring-2 focus:ring-[#DDE7D9]"
            />
          </div>
        </section>

        {/* =====================================================
            ERROR
            ===================================================== */}

        {error && (
          <div className="flex flex-col gap-4 rounded-2xl border border-[#E6C9C9] bg-[#FFF8F8] p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-[#8A3F3F]">
                Unable to load patients
              </p>

              <p className="mt-1 text-sm text-[#9A6868]">
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={fetchPatients}
              className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#8A3F3F] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#743636]"
            >
              <RotateCcw size={16} />
              Try Again
            </button>
          </div>
        )}

        {/* =====================================================
            LOADING
            ===================================================== */}

        {loading && (
          <div className="grid grid-cols-1 gap-6 pt-2 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="animate-pulse rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm"
              >
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-2xl bg-[#E8EBE3]" />

                  <div className="flex-1">
                    <div className="h-4 w-32 rounded bg-[#E8EBE3]" />
                    <div className="mt-2 h-3 w-24 rounded bg-[#EEF0EA]" />
                  </div>
                </div>

                <div className="mt-6 space-y-3">
                  <div className="h-3 w-full rounded bg-[#EEF0EA]" />
                  <div className="h-3 w-4/5 rounded bg-[#EEF0EA]" />
                  <div className="h-3 w-3/5 rounded bg-[#EEF0EA]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* =====================================================
            PATIENT LIST
            ===================================================== */}

        {!loading && !error && filteredPatients.length > 0 && (
          <section className="pt-2">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[#1F3D2E]">
                  Your Patients
                </h2>

                <p className="mt-1 text-sm text-[#7A806F]">
                  Patients linked to your therapy sessions.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {filteredPatients.map((patient) => (
                <div
                  key={patient.id}
                  className="group flex h-full flex-col rounded-2xl border border-[#DCE3D7] bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#BFCBBB] hover:shadow-md"
                >
                  {/* Patient identity */}

                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#DCE6D8] bg-[#EEF3EA] text-[#3F684F]">
                        <UserRound size={24} />
                      </div>

                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold text-[#1F3D2E]">
                          {patient.fullName}
                        </h3>

                        <p className="mt-1 text-xs font-medium text-[#8A8F82]">
                          Patient ID: {patient.id.slice(-8)}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-full border border-[#D4E2CE] bg-[#EEF4EB] px-3 py-1 text-xs font-semibold text-[#3F684F]">
                      Assigned
                    </span>
                  </div>

                  {/* Basic information */}

                  <div className="mt-5 flex-1 space-y-3 border-t border-[#E8ECE3] pt-5">
                    {patient.age !== null && (
                      <div className="flex items-center gap-3 text-sm">
                        <UserRound
                          size={16}
                          className="shrink-0 text-[#8A6A3B]"
                        />

                        <span className="text-[#5F665B]">
                          {patient.age} years
                          {patient.gender
                            ? ` • ${patient.gender}`
                            : ""}
                        </span>
                      </div>
                    )}

                    {patient.phone && (
                      <div className="flex items-center gap-3 text-sm">
                        <Phone
                          size={16}
                          className="shrink-0 text-[#8A6A3B]"
                        />

                        <span className="truncate text-[#5F665B]">
                          {patient.phone}
                        </span>
                      </div>
                    )}

                    {patient.email && (
                      <div className="flex items-center gap-3 text-sm">
                        <Mail
                          size={16}
                          className="shrink-0 text-[#8A6A3B]"
                        />

                        <span className="truncate text-[#5F665B]">
                          {patient.email}
                        </span>
                      </div>
                    )}

                    {patient.address && (
                      <div className="flex items-start gap-3 text-sm">
                        <MapPin
                          size={16}
                          className="mt-0.5 shrink-0 text-[#8A6A3B]"
                        />

                        <span className="text-[#5F665B]">
                          {patient.address}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Medical history */}

                  <div className="mt-5 rounded-xl border border-[#E4E9DC] bg-[#F3F5EF] p-4">
                    <div className="flex items-center gap-2">
                      <CalendarDays
                        size={15}
                        className="shrink-0 text-[#3F684F]"
                      />

                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#3F5743]">
                        Medical History
                      </p>
                    </div>

                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#4F594C]">
                      {patient.medicalHistory ||
                        "No medical history recorded."}
                    </p>
                  </div>

                  {/* Action */}

                  <button
                    type="button"
                    onClick={() => handleViewPatient(patient.id)}
                    className="mt-5 flex w-full items-center justify-between rounded-xl bg-[#1F3D2E] px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#2A503D]"
                  >
                    <span>View Patient</span>

                    <ChevronRight
                      size={17}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* =====================================================
            NO SEARCH RESULTS
            ===================================================== */}

        {!loading &&
          !error &&
          patients.length > 0 &&
          filteredPatients.length === 0 && (
            <div className="rounded-2xl border border-[#DCE3D7] bg-white px-6 py-14 text-center shadow-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF3EA] text-[#3F684F]">
                <Search size={24} />
              </div>

              <h3 className="mt-4 text-base font-semibold text-[#1F3D2E]">
                No patients found
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm text-[#7A806F]">
                No assigned patients match your current search.
                Try a different name, email or phone number.
              </p>
            </div>
          )}

        {/* =====================================================
            EMPTY STATE
            ===================================================== */}

        {!loading && !error && patients.length === 0 && (
          <div className="rounded-2xl border border-[#DCE3D7] bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF3EA] text-[#3F684F]">
              <Users size={24} />
            </div>

            <h3 className="mt-4 text-base font-semibold text-[#1F3D2E]">
              No assigned patients
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-[#7A806F]">
              You currently have no patients assigned through therapy
              sessions.
            </p>
          </div>
        )}

      </div>
    </div>
  );
}

export default AssignedPatientsPage;