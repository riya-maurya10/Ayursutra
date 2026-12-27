import { useEffect, useMemo, useState } from "react";
import { Search, UserPlus, Users, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";

import {
  getAllPatients,
  type PatientResponse,
} from "../../services/doctor/doctorService";

function ReceptionistPatientsPage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState<PatientResponse[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadPatients = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await getAllPatients();
        setPatients(data);
      } catch (err: any) {
        console.error("Failed to load patients:", err);

        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Unable to load patients."
        );
      } finally {
        setLoading(false);
      }
    };

    loadPatients();
  }, []);

  const filteredPatients = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return patients;
    }

    return patients.filter((patient) => {
      return (
        patient.fullName.toLowerCase().includes(query) ||
        patient.email.toLowerCase().includes(query) ||
        patient.phone.toLowerCase().includes(query)
      );
    });
  }, [patients, search]);

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#71834F]">
            PATIENT MANAGEMENT
          </p>

          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-[#1F3D2E]">
            Patients
          </h1>

          <p className="mt-1.5 text-sm text-[#7A806F]">
            View and manage registered patients.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/receptionist/patients/register")}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#294C3A]"
        >
          <UserPlus size={17} />
          Register Patient
        </button>
      </div>

      {/* Stats */}
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="h-full rounded-2xl border border-[#D5E1F0] bg-[#EAF1F8] p-6 shadow-sm transition duration-200 hover:border-[#C2D4EB] hover:bg-[#E3ECF6] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#365F91]">
                Total Patients
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#365F91]">
                {patients.length}
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
              <Users size={20} />
            </div>
          </div>
        </div>

        <div className="h-full rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-6 shadow-sm transition duration-200 hover:border-[#BCD9CB] hover:bg-[#E2EFE9] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#34765E]">
                Showing
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#34765E]">
                {filteredPatients.length}
              </p>

              <p className="mt-1 text-xs text-[#4A7565]">
                Matching current search
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
              <Search size={19} />
            </div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="rounded-2xl border border-[#DCE5D5] bg-white p-5 shadow-sm">
        <div className="relative">
          <Search
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#71834F]"
          />

          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by patient name, email or phone..."
            className="h-12 w-full rounded-xl border border-[#D7DFD1] bg-[#FCFBF7] pl-11 pr-4 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#9CA195] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
          />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-2xl border border-[#E6C7C1] bg-[#FDF0ED] px-5 py-3.5 text-sm font-medium text-[#914D43]">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="rounded-2xl border border-[#DCE5D5] bg-white p-12 text-center shadow-sm">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-3 border-[#E5EBDD] border-t-[#1F3D2E]" />
          <p className="mt-3 text-sm font-medium text-[#7A806F]">
            Loading patients...
          </p>
        </div>
      ) : filteredPatients.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE5D5] bg-white p-12 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3EA] text-[#53683D]">
            <Users size={22} />
          </div>

          <h3 className="mt-4 text-base font-semibold text-[#1F3D2E]">
            No patients found
          </h3>

          <p className="mt-1.5 text-sm text-[#7A806F]">
            Try changing your search or register a new patient.
          </p>

          {!search && (
            <button
              type="button"
              onClick={() =>
                navigate("/receptionist/patients/register")
              }
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#1F3D2E] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#294C3A]"
            >
              <UserPlus size={16} />
              Register First Patient
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#DCE5D5] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="border-b border-[#E5E3D8] bg-[#F7F6F0]">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#5F6F5C]">
                    Patient
                  </th>

                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#5F6F5C]">
                    Contact
                  </th>

                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#5F6F5C]">
                    Age
                  </th>

                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#5F6F5C]">
                    Gender
                  </th>

                  <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-[#5F6F5C]">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#ECEFE6]">
                {filteredPatients.map((patient) => (
                  <tr
                    key={patient.id}
                    className="transition even:bg-[#FCFBF8]/60 hover:bg-[#F6F8F3]"
                  >
                    <td className="px-6 py-5">
                      <div>
                        <p className="text-sm font-semibold text-[#1F3D2E]">
                          {patient.fullName}
                        </p>

                        <p className="mt-1 text-xs text-[#8A8E82]">
                          ID: {patient.id}
                        </p>
                      </div>
                    </td>

                    <td className="px-6 py-5">
                      <p className="text-sm font-medium text-[#2F4A3B]">
                        {patient.phone}
                      </p>

                      <p className="mt-1 text-xs text-[#8A8E82]">
                        {patient.email}
                      </p>
                    </td>

                    <td className="px-6 py-5 text-sm text-[#536054]">
                      {patient.age ?? "—"}
                    </td>

                    <td className="px-6 py-5 text-sm text-[#536054]">
                      {patient.gender || "—"}
                    </td>

                    <td className="px-6 py-5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/receptionist/patients/${patient.id}`
                          )
                        }
                        title="View Patient Details"
                        aria-label="View Patient Details"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#CFE0D4] bg-[#F2F6F0] text-[#1F3D2E] transition hover:border-[#B6CEBE] hover:bg-[#E7EFE4]"
                      >
                        <Eye size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default ReceptionistPatientsPage;