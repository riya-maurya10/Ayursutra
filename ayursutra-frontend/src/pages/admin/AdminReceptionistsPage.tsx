import { useEffect, useMemo, useState } from "react";
import {
  Eye,
  Mail,
  Phone,
  Plus,
  Power,
  PowerOff,
  Search,
  UserRound,
  X,
  Clock,
  Send,
} from "lucide-react";

import apiClient from "../../services/api/client";
import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import InviteStaffModal from "../../components/admin/InviteStaffModal";
import StaffInvitationsTab from "../../components/admin/StaffInvitationsTab";
import StaffPendingVerificationTab from "../../components/admin/StaffPendingVerificationTab";

interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  enabled: boolean;
}

interface ReceptionistForm {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

const emptyForm: ReceptionistForm = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
};

const getInitials = (name: string) => {
  return (
    name
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "R"
  );
};

const getUsersFromResponse = (response: any): User[] => {
  return response?.data?.data ?? response?.data ?? [];
};

const AdminReceptionistsPage = () => {
  const [receptionists, setReceptionists] = useState<User[]>([]);
  const [activeTab, setActiveTab] = useState<"ACTIVE" | "PENDING" | "INVITATIONS">("ACTIVE");
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [invitationRefreshKey, setInvitationRefreshKey] = useState(0);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [showView, setShowView] = useState(false);

  const [selectedReceptionist, setSelectedReceptionist] =
    useState<User | null>(null);

  const [form, setForm] = useState<ReceptionistForm>(emptyForm);

  /* =========================================================
     FETCH RECEPTIONISTS
  ========================================================= */

  const fetchReceptionists = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await apiClient.get("/users");

      const users = getUsersFromResponse(response);

      const receptionistUsers = users.filter(
        (user: User) =>
          user.role?.toUpperCase() === "RECEPTIONIST"
      );

      setReceptionists(receptionistUsers);
    } catch (err: any) {
      console.error("Failed to fetch receptionists:", err);

      setError(
        err?.response?.data?.message ||
          "Failed to load receptionists."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReceptionists();
  }, []);

  /* =========================================================
     FILTER
  ========================================================= */

  const filteredReceptionists = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return receptionists;
    }

    return receptionists.filter((receptionist) => {
      return (
        receptionist.fullName
          ?.toLowerCase()
          .includes(query) ||
        receptionist.email
          ?.toLowerCase()
          .includes(query) ||
        receptionist.phone
          ?.toLowerCase()
          .includes(query)
      );
    });
  }, [receptionists, search]);

  /* =========================================================
     COUNTS
  ========================================================= */

  const totalReceptionists = receptionists.length;

  const activeReceptionists = receptionists.filter(
    (receptionist) => receptionist.enabled !== false
  ).length;

  const inactiveReceptionists = receptionists.filter(
    (receptionist) => receptionist.enabled === false
  ).length;

  /* =========================================================
     FORM
  ========================================================= */

  const openAddForm = () => {
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setForm(emptyForm);
  };

  const handleFormChange = (
    field: keyof ReceptionistForm,
    value: string
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  /* =========================================================
     ADD RECEPTIONIST
  ========================================================= */

  const handleAddReceptionist = async (
    event: React.FormEvent
  ) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (
      !form.fullName.trim() ||
      !form.email.trim() ||
      !form.phone.trim() ||
      !form.password.trim()
    ) {
      setError("Please fill in all required fields.");
      return;
    }

    try {
      setSaving(true);

      await apiClient.post("/users/register", {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        role: "RECEPTIONIST",
      });

      setSuccess("Receptionist added successfully.");

      setShowForm(false);
      setForm(emptyForm);

      await fetchReceptionists();
    } catch (err: any) {
      console.error("Failed to add receptionist:", err);

      setError(
        err?.response?.data?.message ||
          "Failed to add receptionist."
      );
    } finally {
      setSaving(false);
    }
  };

  /* =========================================================
     ACTIVATE / DEACTIVATE
  ========================================================= */

  const handleAccountStatus = async (
    receptionist: User
  ) => {
    try {
      setError("");
      setSuccess("");

      const action =
        receptionist.enabled === false
          ? "activate"
          : "deactivate";

      await apiClient.put(
        `/users/${receptionist.id}/${action}`
      );

      setSuccess(
        receptionist.enabled === false
          ? "Receptionist account activated successfully."
          : "Receptionist account deactivated successfully."
      );

      if (
        selectedReceptionist &&
        selectedReceptionist.id === receptionist.id
      ) {
        setSelectedReceptionist({
          ...receptionist,
          enabled: receptionist.enabled === false,
        });
      }

      await fetchReceptionists();
    } catch (err: any) {
      console.error(
        "Failed to update receptionist account:",
        err
      );

      setError(
        err?.response?.data?.message ||
          "Failed to update account status."
      );
    }
  };

  /* =========================================================
     STATUS HELPERS
  ========================================================= */

  const getAccountStatus = (receptionist: User) => {
    return receptionist.enabled === false
      ? "Inactive"
      : "Active";
  };

  const getAccountStatusClasses = (receptionist: User) => {
    return receptionist.enabled === false
      ? "border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145]"
      : "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]";
  };

  /* =========================================================
     VIEW
  ========================================================= */

  const openView = (receptionist: User) => {
    setSelectedReceptionist(receptionist);
    setError("");
    setSuccess("");
    setShowView(true);
  };

  const closeView = () => {
    setShowView(false);
    setSelectedReceptionist(null);
  };

  return (
    <div className="flex min-h-screen bg-[#F8F6F0]">
      <Sidebar role="ADMIN" />

      <div className="flex min-w-0 flex-1 flex-col lg:ml-72">
        <Topbar
          title="Admin Portal"
          userName={
            localStorage.getItem("userFullName") || "User"
          }
          role={
            localStorage.getItem("userRole") || "ADMIN"
          }
        />

        <main className="flex-1 p-4 md:p-6">
          {/* =================================================
              HEADER
          ================================================= */}

          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
                Front Desk Staff
              </p>

              <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
                Receptionists
              </h1>

              <p className="mt-2 text-sm font-normal leading-relaxed text-[#6B7468]">
                Manage receptionist accounts and access.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsInviteModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-[#294C3A]"
            >
              <Send className="h-4 w-4" />
              Invite Receptionist
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="mb-4 inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-[#E7E1D5] bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setActiveTab("ACTIVE")}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm transition ${
                activeTab === "ACTIVE"
                  ? "bg-[#E8EFE5] font-semibold text-[#1F3D2E]"
                  : "font-medium text-[#68756B] hover:bg-[#F8F6F0] hover:text-[#1F3D2E]"
              }`}
            >
              <UserRound className="h-4 w-4 shrink-0" />
              <span>Active Receptionists</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeTab === "ACTIVE"
                    ? "bg-[#1F3D2E]/10 text-[#1F3D2E]"
                    : "bg-[#F2F1EC] text-[#68756B]"
                }`}
              >
                {receptionists.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("PENDING")}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm transition ${
                activeTab === "PENDING"
                  ? "bg-[#E8EFE5] font-semibold text-[#1F3D2E]"
                  : "font-medium text-[#68756B] hover:bg-[#F8F6F0] hover:text-[#1F3D2E]"
              }`}
            >
              <Clock className="h-4 w-4 shrink-0" />
              <span>Pending Verification</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("INVITATIONS")}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm transition ${
                activeTab === "INVITATIONS"
                  ? "bg-[#E8EFE5] font-semibold text-[#1F3D2E]"
                  : "font-medium text-[#68756B] hover:bg-[#F8F6F0] hover:text-[#1F3D2E]"
              }`}
            >
              <Send className="h-4 w-4 shrink-0" />
              <span>Invitations</span>
            </button>
          </div>

          {activeTab === "PENDING" && (
            <StaffPendingVerificationTab
              role="RECEPTIONIST"
              onRefreshParent={() => {
                fetchReceptionists();
                setInvitationRefreshKey((k) => k + 1);
              }}
            />
          )}

          {activeTab === "INVITATIONS" && (
            <StaffInvitationsTab
              role="RECEPTIONIST"
              refreshTrigger={invitationRefreshKey}
              onOpenInviteModal={() => setIsInviteModalOpen(true)}
            />
          )}

          {activeTab === "ACTIVE" && (
            <>

          {/* =================================================
              SUCCESS / ERROR
          ================================================= */}

          {success && (
            <div className="mb-4 flex items-start justify-between gap-4 rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] px-4 py-2.5 text-sm text-[#34765E]">
              <span>{success}</span>

              <button
                type="button"
                onClick={() => setSuccess("")}
                className="rounded-lg p-0.5 text-[#34765E] transition hover:bg-[#DCECE3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-start justify-between gap-4 rounded-xl border border-[#EBD8D8] bg-[#FAEEEE] px-4 py-2.5 text-sm text-[#9A5145]">
              <span>{error}</span>

              <button
                type="button"
                onClick={() => setError("")}
                className="rounded-lg p-0.5 text-[#9A5145] transition hover:bg-[#F3DFDF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* =================================================
              STATS
          ================================================= */}

          <div className="mb-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            {/* Total */}
            <div className="rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA] p-4 shadow-xs transition hover:shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#4C6482]">
                    Total Receptionists
                  </p>

                  <p className="mt-1 text-2xl font-semibold text-[#1F3D2E]">
                    {totalReceptionists}
                  </p>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
                  <UsersIcon />
                </div>
              </div>
            </div>

            {/* Active */}
            <div className="rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-4 shadow-xs transition hover:shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#3F6C5A]">
                    Active Accounts
                  </p>

                  <p className="mt-1 text-2xl font-semibold text-[#1F3D2E]">
                    {activeReceptionists}
                  </p>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
                  <Power className="h-5 w-5" />
                </div>
              </div>
            </div>

            {/* Inactive */}
            <div className="rounded-2xl border border-[#EDD8CE] bg-[#FAEEE9] p-4 shadow-xs transition hover:shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#8B5D44]">
                    Inactive Accounts
                  </p>

                  <p className="mt-1 text-2xl font-semibold text-[#1F3D2E]">
                    {inactiveReceptionists}
                  </p>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3DFD5] text-[#A46A4C]">
                  <PowerOff className="h-5 w-5" />
                </div>
              </div>
            </div>
          </div>

          {/* =================================================
              SEARCH
          ================================================= */}

          <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#E7E1D5] bg-white px-4 py-3 shadow-xs md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-md">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A948C]" />

              <input
                type="text"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search receptionists by name, email, or phone..."
                className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] py-2 pl-10 pr-4 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#9AA39C] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
              />
            </div>

            <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#E7E1D5] bg-[#FAF8F2] px-3 py-1 text-xs text-[#6F7568]">
              Showing{" "}
              <span className="font-semibold text-[#1F3D2E]">
                {filteredReceptionists.length}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-[#1F3D2E]">
                {receptionists.length}
              </span>{" "}
              receptionists
            </div>
          </div>

          {/* =================================================
              TABLE & MOBILE LIST
          ================================================= */}

          {loading ? (
            <div className="flex items-center justify-center rounded-2xl border border-[#E7E1D5] bg-white px-6 py-14 shadow-xs">
              <div className="flex items-center gap-3 text-sm font-medium text-[#6F7568]">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#DCE5D5] border-t-[#1F3D2E]" />
                Loading receptionists...
              </div>
            </div>
          ) : filteredReceptionists.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E7E1D5] bg-white px-6 py-12 text-center shadow-xs">
              <div className="mb-3 rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-3.5 text-[#34765E]">
                <UserRound className="h-6 w-6" />
              </div>

              <h3 className="text-base font-semibold text-[#1F3D2E]">
                {search
                  ? "No receptionists found"
                  : "No receptionists yet"}
              </h3>

              <p className="mt-1 max-w-sm text-sm text-[#6F7568]">
                {search
                  ? "Try changing your search term."
                  : "Add a receptionist to manage front-desk access."}
              </p>

              {!search && (
                <button
                  type="button"
                  onClick={openAddForm}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#1F3D2E] px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-[#294C3A]"
                >
                  <Plus className="h-4 w-4" />
                  Add Receptionist
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-hidden rounded-2xl border border-[#E7E1D5] bg-white shadow-xs md:block">
                <div className="w-full">
                  <table className="w-full table-auto border-collapse">
                    <thead>
                      <tr className="border-b border-[#EAE5DA] bg-[#FAF8F2] text-left">
                        <th className="py-3 pl-4 pr-3 text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Receptionist
                        </th>

                        <th className="px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Contact
                        </th>

                        <th className="px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Role
                        </th>

                        <th className="px-3 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Account Status
                        </th>

                        <th className="py-3 pl-3 pr-4 text-right text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Actions
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#EFECE4]">
                      {filteredReceptionists.map(
                        (receptionist) => (
                          <tr
                            key={receptionist.id}
                            className="transition-colors even:bg-[#FCFBF8]/60 hover:bg-[#F3F7F1]"
                          >
                            {/* Receptionist */}
                            <td className="py-3 pl-4 pr-3">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] text-xs font-semibold text-[#34765E]">
                                  {getInitials(
                                    receptionist.fullName
                                  )}
                                </div>

                                <div className="min-w-0">
                                  <p
                                    title={receptionist.fullName}
                                    className="truncate text-sm font-semibold text-[#1F3D2E]"
                                  >
                                    {receptionist.fullName}
                                  </p>

                                  <p
                                    title={receptionist.id}
                                    className="max-w-[180px] truncate text-xs text-[#7E8880]"
                                  >
                                    ID: {receptionist.id}
                                  </p>
                                </div>
                              </div>
                            </td>

                            {/* Contact */}
                            <td className="px-3 py-3">
                              <div className="min-w-0 space-y-0.5 text-xs">
                                <div
                                  title={receptionist.email}
                                  className="flex min-w-0 items-center gap-1.5 text-[#4E5B52]"
                                >
                                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#8A948C]" />
                                  <span className="max-w-[200px] truncate xl:max-w-[260px]">
                                    {receptionist.email}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1.5 whitespace-nowrap text-[#6B766E]">
                                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#8A948C]" />
                                  <span>{receptionist.phone}</span>
                                </div>
                              </div>
                            </td>

                            {/* Role */}
                            <td className="whitespace-nowrap px-3 py-3">
                              <span className="inline-flex items-center rounded-lg border border-[#E9DCC8]/90 bg-[#F5EFE5] px-2.5 py-0.5 text-xs font-medium text-[#936B43]">
                                Receptionist
                              </span>
                            </td>

                            {/* Account Status */}
                            <td className="whitespace-nowrap px-3 py-3">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getAccountStatusClasses(
                                  receptionist
                                )}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    receptionist.enabled === false
                                      ? "bg-[#B25E53]"
                                      : "bg-[#34765E]"
                                  }`}
                                />

                                {getAccountStatus(
                                  receptionist
                                )}
                              </span>
                            </td>

                            {/* Actions */}
                            <td className="whitespace-nowrap py-3 pl-3 pr-4">
                              <div className="flex items-center justify-end gap-1">
                                {/* View */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    openView(receptionist)
                                  }
                                  title="View receptionist"
                                  className="rounded-lg p-1.5 text-[#557060] transition hover:bg-[#E8EFE5] hover:text-[#1F3D2E]"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>

                                {/* Activate / Deactivate */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAccountStatus(
                                      receptionist
                                    )
                                  }
                                  title={
                                    receptionist.enabled === false
                                      ? "Activate receptionist"
                                      : "Deactivate receptionist"
                                  }
                                  className={`rounded-lg p-1.5 transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                    receptionist.enabled === false
                                      ? "text-[#34765E] hover:bg-[#EAF3EF] hover:text-[#1F3D2E]"
                                      : "text-[#9A5145] hover:bg-[#FAEEEE] hover:text-[#863B30]"
                                  }`}
                                >
                                  {receptionist.enabled ===
                                  false ? (
                                    <Power className="h-4 w-4" />
                                  ) : (
                                    <PowerOff className="h-4 w-4" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Cards */}
              <div className="space-y-3 md:hidden">
                {filteredReceptionists.map((receptionist) => (
                  <div
                    key={receptionist.id}
                    className="rounded-2xl border border-[#E7E1D5] bg-white p-4 shadow-xs transition hover:border-[#C8DCCB]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] text-xs font-semibold text-[#34765E]">
                          {getInitials(receptionist.fullName)}
                        </div>

                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#1F3D2E]">
                            {receptionist.fullName}
                          </p>

                          <p className="truncate text-xs text-[#7E8880]">
                            ID: {receptionist.id}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getAccountStatusClasses(
                          receptionist
                        )}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            receptionist.enabled === false
                              ? "bg-[#B25E53]"
                              : "bg-[#34765E]"
                          }`}
                        />
                        {getAccountStatus(receptionist)}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs text-[#536057]">
                      <div>
                        <span className="inline-flex items-center rounded-md border border-[#E9DCC8]/90 bg-[#F5EFE5] px-2 py-0.5 text-[11px] font-medium text-[#936B43]">
                          Receptionist
                        </span>
                      </div>

                      <div className="flex min-w-0 items-center gap-2">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-[#8A948C]" />
                        <span className="truncate">{receptionist.email}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-[#8A948C]" />
                        <span>{receptionist.phone}</span>
                      </div>
                    </div>

                    <div className="mt-3 flex justify-end gap-1.5 border-t border-[#EFECE4] pt-3">
                      <button
                        type="button"
                        onClick={() => openView(receptionist)}
                        title="View receptionist"
                        className="rounded-lg p-1.5 text-[#557060] transition hover:bg-[#E8EFE5] hover:text-[#1F3D2E]"
                      >
                        <Eye className="h-4 w-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleAccountStatus(receptionist)
                        }
                        title={
                          receptionist.enabled === false
                            ? "Activate receptionist"
                            : "Deactivate receptionist"
                        }
                        className={`rounded-lg p-1.5 transition disabled:cursor-not-allowed disabled:opacity-50 ${
                          receptionist.enabled === false
                            ? "text-[#34765E] hover:bg-[#EAF3EF]"
                            : "text-[#9A5145] hover:bg-[#FAEEEE]"
                        }`}
                      >
                        {receptionist.enabled === false ? (
                          <Power className="h-4 w-4" />
                        ) : (
                          <PowerOff className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
            </>
          )}
        </main>
      </div>

      {/* =====================================================
          VIEW RECEPTIONIST MODAL
      ===================================================== */}

      {showView && selectedReceptionist && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E7E1D5] bg-white shadow-2xl">
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EEE9DF] bg-[#FAF8F2] px-6 py-4">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#1F3D2E]">
                  Receptionist Details
                </h2>

                <p className="mt-0.5 text-xs font-medium text-[#6F7568]">
                  Account and contact information
                </p>
              </div>

              <button
                type="button"
                onClick={closeView}
                className="rounded-xl p-2 text-[#69756D] transition hover:bg-[#EFECE3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6">
              <div className="mb-5 flex items-center gap-3.5 rounded-2xl border border-[#E7E1D5] bg-[#FAF9F6] p-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] text-base font-semibold text-[#34765E]">
                  {getInitials(
                    selectedReceptionist.fullName
                  )}
                </div>

                <div className="min-w-0">
                  <h3 className="truncate font-serif text-lg font-semibold text-[#1F3D2E]">
                    {selectedReceptionist.fullName}
                  </h3>

                  <span className="mt-1 inline-flex items-center rounded-md border border-[#E9DCC8]/90 bg-[#F5EFE5] px-2 py-0.5 text-[11px] font-medium text-[#936B43]">
                    Receptionist
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {/* Email */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    <Mail className="h-3.5 w-3.5" />
                    Email
                  </div>

                  <p className="break-all text-sm font-medium text-[#1F3D2E]">
                    {selectedReceptionist.email}
                  </p>
                </div>

                {/* Phone */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    <Phone className="h-3.5 w-3.5" />
                    Phone
                  </div>

                  <p className="text-sm font-medium text-[#1F3D2E]">
                    {selectedReceptionist.phone ||
                      "Not provided"}
                  </p>
                </div>

                {/* Role */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    <UserRound className="h-3.5 w-3.5" />
                    Role
                  </div>

                  <p className="text-sm font-medium text-[#1F3D2E]">
                    Receptionist
                  </p>
                </div>

                {/* Account Status */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    Account Status
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${getAccountStatusClasses(
                      selectedReceptionist
                    )}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        selectedReceptionist.enabled === false
                          ? "bg-[#B25E53]"
                          : "bg-[#34765E]"
                      }`}
                    />

                    {getAccountStatus(
                      selectedReceptionist
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-col-reverse gap-3 border-t border-[#EEE9DF] bg-[#FAF8F2] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={closeView}
                className="rounded-xl border border-[#DED9CE] bg-white px-4 py-2 text-sm font-medium text-[#4D5A52] transition hover:bg-[#F8F6F0]"
              >
                Close
              </button>

              <button
                type="button"
                onClick={() => {
                  handleAccountStatus(
                    selectedReceptionist
                  );
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  selectedReceptionist.enabled === false
                    ? "border border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E] hover:bg-[#DCECE3]"
                    : "border border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145] hover:bg-[#F4DFDF]"
                }`}
              >
                {selectedReceptionist.enabled === false ? (
                  <>
                    <Power className="h-4 w-4" />
                    Activate Account
                  </>
                ) : (
                  <>
                    <PowerOff className="h-4 w-4" />
                    Deactivate Account
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          ADD RECEPTIONIST MODAL
      ===================================================== */}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#E7E1D5] bg-white shadow-2xl">
            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EEE9DF] bg-[#FAF8F2] px-6 py-4">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#1F3D2E]">
                  Add Receptionist
                </h2>

                <p className="mt-0.5 text-sm text-[#6F7568]">
                  Create a receptionist account.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-xl p-2 text-[#69756D] transition hover:bg-[#EFECE3] disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddReceptionist}>
              <div className="space-y-4 p-6">
                {/* Full Name */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#35443A]">
                    Full Name
                  </label>

                  <input
                    type="text"
                    value={form.fullName}
                    onChange={(event) =>
                      handleFormChange(
                        "fullName",
                        event.target.value
                      )
                    }
                    placeholder="Enter full name"
                    className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#A0A8A1] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                    required
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#35443A]">
                    Email
                  </label>

                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      handleFormChange(
                        "email",
                        event.target.value
                      )
                    }
                    placeholder="Enter email address"
                    className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#A0A8A1] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                    required
                  />
                </div>

                {/* Phone */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#35443A]">
                    Phone
                  </label>

                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(event) =>
                      handleFormChange(
                        "phone",
                        event.target.value
                      )
                    }
                    placeholder="Enter phone number"
                    className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#A0A8A1] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                    required
                  />
                </div>

                {/* Password */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#35443A]">
                    Password
                  </label>

                  <input
                    type="password"
                    value={form.password}
                    onChange={(event) =>
                      handleFormChange(
                        "password",
                        event.target.value
                      )
                    }
                    placeholder="Create password"
                    className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#A0A8A1] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                    required
                  />
                </div>
              </div>

              {/* Buttons */}
              <div className="flex flex-col-reverse gap-3 border-t border-[#EEE9DF] bg-[#FAF8F2] px-6 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl border border-[#DED9CE] bg-white px-5 py-2 text-sm font-medium text-[#4D5A52] transition hover:bg-[#F8F6F0] disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#294C3A] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && (
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  )}

                  {saving
                    ? "Adding..."
                    : "Add Receptionist"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <InviteStaffModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        role="RECEPTIONIST"
        onSuccess={() => {
          fetchReceptionists();
          setInvitationRefreshKey((k) => k + 1);
        }}
      />
    </div>
  );
};

/* =========================================================
   SMALL ICON WRAPPER
========================================================= */

const UsersIcon = () => {
  return <UserRound className="h-5 w-5" />;
};

export default AdminReceptionistsPage;