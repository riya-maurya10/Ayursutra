import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  Users,
  UserRound,
  Phone,
  Mail,
  Eye,
  Pencil,
  Power,
  PowerOff,
  X,
  BriefcaseBusiness,
  GraduationCap,
  Clock,
  Send,
} from "lucide-react";
import apiClient from "../../services/api/client";
import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import InviteStaffModal from "../../components/admin/InviteStaffModal";
import StaffInvitationsTab from "../../components/admin/StaffInvitationsTab";
import StaffPendingVerificationTab from "../../components/admin/StaffPendingVerificationTab";

interface Therapist {
  id: string;
  userId?: string;
  fullName: string;
  email: string;
  phone: string;
  specialization: string;
  qualification: string;
  experienceYears: number;
  therapistType: string;
  available: boolean;
  enabled?: boolean;
}

interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  enabled: boolean;
}

interface TherapistForm {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  specialization: string;
  qualification: string;
  experienceYears: string;
  therapistType: string;
  available: boolean;
}

const emptyForm: TherapistForm = {
  fullName: "",
  email: "",
  password: "",
  phone: "",
  specialization: "",
  qualification: "",
  experienceYears: "",
  therapistType: "",
  available: true,
};

const getInitials = (name: string) => {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
};

export default function AdminTherapistsPage() {
  const [therapists, setTherapists] = useState<Therapist[]>([]);
  const [activeTab, setActiveTab] = useState<"ACTIVE" | "PENDING" | "INVITATIONS">("ACTIVE");
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [invitationRefreshKey, setInvitationRefreshKey] = useState(0);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");

  const [selectedTherapist, setSelectedTherapist] =
    useState<Therapist | null>(null);

  const [showForm, setShowForm] = useState(false);

  const [editingTherapist, setEditingTherapist] =
    useState<Therapist | null>(null);

  const [form, setForm] =
    useState<TherapistForm>(emptyForm);

  const [saving, setSaving] = useState(false);

  const [statusUpdatingId, setStatusUpdatingId] =
    useState<string | null>(null);

  // =========================================================
  // LOAD THERAPISTS
  // =========================================================

  const loadTherapists = async () => {
    try {
      setLoading(true);
      setError("");

      const [therapistsResponse, usersResponse] =
        await Promise.all([
          apiClient.get("/therapists"),
          apiClient.get("/users"),
        ]);

      const therapistList: Therapist[] =
        Array.isArray(therapistsResponse.data)
          ? therapistsResponse.data
          : therapistsResponse.data?.data ?? [];

      const userList: User[] =
        Array.isArray(usersResponse.data)
          ? usersResponse.data
          : usersResponse.data?.data ?? [];

      const therapistsWithStatus =
        therapistList.map((therapist) => {
          const linkedUser =
            userList.find(
              (user) => user.id === therapist.userId
            ) ??
            userList.find(
              (user) =>
                user.email?.toLowerCase() ===
                  therapist.email?.toLowerCase() &&
                user.role === "THERAPIST"
            );

          return {
            ...therapist,
            enabled: linkedUser?.enabled ?? true,
          };
        });

      setTherapists(therapistsWithStatus);
    } catch (err: any) {
      console.error(
        "Failed to load therapists:",
        err
      );

      setError(
        err?.response?.data?.message ||
          "Failed to load therapists. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTherapists();
  }, []);

  // =========================================================
  // SEARCH
  // =========================================================

  const filteredTherapists = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return therapists;
    }

    return therapists.filter((therapist) => {
      return (
        therapist.fullName
          ?.toLowerCase()
          .includes(query) ||
        therapist.email
          ?.toLowerCase()
          .includes(query) ||
        therapist.phone
          ?.toLowerCase()
          .includes(query) ||
        therapist.specialization
          ?.toLowerCase()
          .includes(query) ||
        therapist.qualification
          ?.toLowerCase()
          .includes(query) ||
        therapist.therapistType
          ?.toLowerCase()
          .includes(query)
      );
    });
  }, [therapists, search]);

  // =========================================================
  // ADD FORM
  // =========================================================

  const openAddForm = () => {
    setEditingTherapist(null);
    setForm(emptyForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // =========================================================
  // EDIT FORM
  // =========================================================

  const openEditForm = (therapist: Therapist) => {
    setEditingTherapist(therapist);

    setForm({
      fullName: therapist.fullName || "",
      email: therapist.email || "",
      password: "",
      phone: therapist.phone || "",
      specialization:
        therapist.specialization || "",
      qualification:
        therapist.qualification || "",
      experienceYears:
        therapist.experienceYears !== undefined
          ? String(therapist.experienceYears)
          : "",
      therapistType:
        therapist.therapistType || "",
      available: therapist.available ?? true,
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // =========================================================
  // CLOSE FORM
  // =========================================================

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingTherapist(null);
    setForm(emptyForm);
  };

  // =========================================================
  // FORM CHANGE
  // =========================================================

  const handleFormChange = (
    field: keyof TherapistForm,
    value: string | boolean
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // =========================================================
  // SUBMIT
  // =========================================================

  const handleSubmit = async (
    event: React.FormEvent
  ) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.fullName.trim()) {
      setError("Full name is required.");
      return;
    }

    if (!form.email.trim()) {
      setError("Email is required.");
      return;
    }

    if (!form.phone.trim()) {
      setError("Phone number is required.");
      return;
    }

    if (!form.specialization.trim()) {
      setError("Specialization is required.");
      return;
    }

    if (!form.qualification.trim()) {
      setError("Qualification is required.");
      return;
    }

    if (!form.experienceYears.trim()) {
      setError("Experience is required.");
      return;
    }

    const experienceYears = Number(
      form.experienceYears
    );

    if (
      Number.isNaN(experienceYears) ||
      experienceYears < 0
    ) {
      setError(
        "Please enter a valid experience in years."
      );
      return;
    }

    if (!form.therapistType.trim()) {
      setError("Therapist type is required.");
      return;
    }

    if (
      !editingTherapist &&
      form.password.length < 6
    ) {
      setError(
        "Password must be at least 6 characters."
      );
      return;
    }

    try {
      setSaving(true);

      // =====================================================
      // EDIT EXISTING THERAPIST
      // =====================================================

      if (editingTherapist) {
        const response = await apiClient.put(
          `/therapists/${editingTherapist.id}`,
          {
            userId: editingTherapist.userId,
            fullName: form.fullName.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            specialization:
              form.specialization.trim(),
            qualification:
              form.qualification.trim(),
            experienceYears,
            therapistType:
              form.therapistType.trim(),
            available: form.available,
          }
        );

        const updatedTherapist: Therapist =
          response.data?.data ?? response.data;

        const therapistWithStatus = {
          ...updatedTherapist,
          enabled: editingTherapist.enabled,
        };

        setTherapists((previous) =>
          previous.map((therapist) =>
            therapist.id === editingTherapist.id
              ? therapistWithStatus
              : therapist
          )
        );

        setSelectedTherapist((previous) =>
          previous?.id === editingTherapist.id
            ? therapistWithStatus
            : previous
        );

        setSuccess(
          `${form.fullName.trim()} has been updated successfully.`
        );
      }

      // =====================================================
      // CREATE NEW THERAPIST
      // =====================================================

      else {
        // First create USER account
        const userResponse =
          await apiClient.post(
            "/users/register",
            {
              fullName:
                form.fullName.trim(),
              email:
                form.email.trim(),
              password:
                form.password,
              phone:
                form.phone.trim(),
              role: "THERAPIST",
            }
          );

        const createdUser: User =
          userResponse.data?.data ??
          userResponse.data;

        // Then create THERAPIST profile
        const therapistResponse =
          await apiClient.post(
            "/therapists",
            {
              userId: createdUser.id,
              fullName:
                form.fullName.trim(),
              email:
                form.email.trim(),
              phone:
                form.phone.trim(),
              specialization:
                form.specialization.trim(),
              qualification:
                form.qualification.trim(),
              experienceYears,
              therapistType:
                form.therapistType.trim(),
              available:
                form.available,
            }
          );

        const createdTherapist: Therapist =
          therapistResponse.data?.data ??
          therapistResponse.data;

        setTherapists((previous) => [
          {
            ...createdTherapist,
            enabled: true,
          },
          ...previous,
        ]);

        setSuccess(
          `${form.fullName.trim()} has been added successfully.`
        );
      }

      setShowForm(false);
      setEditingTherapist(null);
      setForm(emptyForm);
    } catch (err: any) {
      console.error(
        "Failed to save therapist:",
        err
      );

      setError(
        err?.response?.data?.message ||
          "Failed to save therapist. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  // =========================================================
  // ACTIVATE / DEACTIVATE ACCOUNT
  // =========================================================

  const handleAccountStatus = async (
    therapist: Therapist
  ) => {
    if (!therapist.userId) {
      setError(
        "This therapist is not linked to a user account, so the account status cannot be changed."
      );
      return;
    }

    const isCurrentlyEnabled =
      therapist.enabled !== false;

    const action = isCurrentlyEnabled
      ? "deactivate"
      : "activate";

    const actionText = isCurrentlyEnabled
      ? "deactivate"
      : "activate";

    const confirmed = window.confirm(
      `Are you sure you want to ${actionText} ${therapist.fullName}'s account?`
    );

    if (!confirmed) return;

    try {
      setStatusUpdatingId(therapist.id);
      setError("");
      setSuccess("");

      await apiClient.put(
        `/users/${therapist.userId}/${action}`
      );

      const newEnabledStatus =
        !isCurrentlyEnabled;

      setTherapists((previous) =>
        previous.map((item) =>
          item.id === therapist.id
            ? {
                ...item,
                enabled: newEnabledStatus,
              }
            : item
        )
      );

      setSelectedTherapist((previous) =>
        previous?.id === therapist.id
          ? {
              ...previous,
              enabled: newEnabledStatus,
            }
          : previous
      );

      setSuccess(
        `${therapist.fullName}'s account has been ${
          newEnabledStatus
            ? "activated"
            : "deactivated"
        } successfully.`
      );
    } catch (err: any) {
      console.error(
        "Failed to update therapist account:",
        err
      );

      setError(
        err?.response?.data?.message ||
          `Failed to ${actionText} the account. Please try again.`
      );
    } finally {
      setStatusUpdatingId(null);
    }
  };

  // =========================================================
  // STATUS HELPERS
  // =========================================================

  const getAccountStatus = (
    therapist: Therapist
  ) => {
    return therapist.enabled === false
      ? "Inactive"
      : "Active";
  };

  const getAccountStatusClasses = (
    therapist: Therapist
  ) => {
    return therapist.enabled === false
      ? "border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145]"
      : "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]";
  };

  const getAvailabilityClasses = (
    therapist: Therapist
  ) => {
    return therapist.available
      ? "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
      : "border-[#E3E5DF] bg-[#F3F4F0] text-[#6E7770]";
  };

  // =========================================================
  // LOADING
  // =========================================================

  if (loading) {
    return (
      <div className="flex min-h-screen bg-[#F8F6F0]">
        <Sidebar role="ADMIN" />

        <div className="flex min-w-0 flex-1 flex-col lg:ml-72">
          <Topbar title="Therapists" />

          <main className="flex flex-1 items-center justify-center p-6">
            <div className="rounded-2xl border border-[#E7E1D5] bg-white px-6 py-4 text-sm font-medium text-[#6F7568] shadow-xs">
              Loading therapists...
            </div>
          </main>
        </div>
      </div>
    );
  }

  // =========================================================
  // MAIN UI
  // =========================================================

  return (
    <div className="flex min-h-screen bg-[#F8F6F0]">
      <Sidebar role="ADMIN" />

      <div className="flex min-w-0 flex-1 flex-col lg:ml-72">
        <Topbar title="Therapists" />

        <main className="flex-1 p-4 md:p-6">

          {/* =================================================
              HEADER
          ================================================= */}

          <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
                Therapy Staff
              </p>

              <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
                Therapists
              </h1>

              <p className="mt-2 text-sm font-normal leading-relaxed text-[#6B7468]">
                Manage therapist profiles and account status
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsInviteModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-[#294C3A]"
            >
              <Send className="h-4 w-4" />
              Invite Therapist
            </button>
          </div>

          {/* =================================================
              ALERTS
          ================================================= */}

          {error && (
            <div className="mb-4 flex items-start justify-between gap-4 rounded-xl border border-[#EBD8D8] bg-[#FAEEEE] px-4 py-2.5 text-sm text-[#9A5145]">
              <span>{error}</span>

              <button
                type="button"
                onClick={() => setError("")}
                className="rounded-lg p-0.5 transition hover:bg-[#F3DFDF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {success && (
            <div className="mb-4 flex items-start justify-between gap-4 rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] px-4 py-2.5 text-sm text-[#34765E]">
              <span>{success}</span>

              <button
                type="button"
                onClick={() => setSuccess("")}
                className="rounded-lg p-0.5 transition hover:bg-[#DCECE3]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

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
              <Users className="h-4 w-4 shrink-0" />
              <span>Active Therapists</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  activeTab === "ACTIVE"
                    ? "bg-[#1F3D2E]/10 text-[#1F3D2E]"
                    : "bg-[#F2F1EC] text-[#68756B]"
                }`}
              >
                {therapists.length}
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
              role="THERAPIST"
              onRefreshParent={() => {
                loadTherapists();
                setInvitationRefreshKey((k) => k + 1);
              }}
            />
          )}

          {activeTab === "INVITATIONS" && (
            <StaffInvitationsTab
              role="THERAPIST"
              refreshTrigger={invitationRefreshKey}
              onOpenInviteModal={() => setIsInviteModalOpen(true)}
            />
          )}

          {activeTab === "ACTIVE" && (
            <>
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
                placeholder="Search therapists by name, email, phone, or specialization..."
                className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] py-2 pl-10 pr-4 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#9AA39C] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
              />
            </div>

            <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#E7E1D5] bg-[#FAF8F2] px-3 py-1 text-xs text-[#6F7568]">
              Showing{" "}
              <span className="font-semibold text-[#1F3D2E]">
                {filteredTherapists.length}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-[#1F3D2E]">
                {therapists.length}
              </span>{" "}
              therapists
            </div>
          </div>

          {/* =================================================
              STATS
          ================================================= */}

          <div className="mb-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">

            {/* Total */}
            <div className="rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA] p-4 shadow-xs transition hover:shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#4C6482]">
                    Total Therapists
                  </p>

                  <p className="mt-1 text-2xl font-semibold text-[#1F3D2E]">
                    {therapists.length}
                  </p>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
                  <Users className="h-5 w-5" />
                </div>
              </div>
            </div>

            {/* Active Accounts */}
            <div className="rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-4 shadow-xs transition hover:shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#3F6C5A]">
                    Active Accounts
                  </p>

                  <p className="mt-1 text-2xl font-semibold text-[#1F3D2E]">
                    {
                      therapists.filter(
                        (therapist) =>
                          therapist.enabled !== false
                      ).length
                    }
                  </p>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
                  <Power className="h-5 w-5" />
                </div>
              </div>
            </div>

            {/* Inactive Accounts */}
            <div className="rounded-2xl border border-[#EDD8CE] bg-[#FAEEE9] p-4 shadow-xs transition hover:shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#8B5D44]">
                    Inactive Accounts
                  </p>

                  <p className="mt-1 text-2xl font-semibold text-[#1F3D2E]">
                    {
                      therapists.filter(
                        (therapist) =>
                          therapist.enabled === false
                      ).length
                    }
                  </p>
                </div>

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3DFD5] text-[#A46A4C]">
                  <PowerOff className="h-5 w-5" />
                </div>
              </div>
            </div>

          </div>

          {/* =================================================
              TABLE & MOBILE LIST
          ================================================= */}

          {filteredTherapists.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E7E1D5] bg-white px-6 py-12 text-center shadow-xs">

              <div className="mb-3 rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-3.5 text-[#34765E]">
                <UserRound className="h-6 w-6" />
              </div>

              <h3 className="text-base font-semibold text-[#1F3D2E]">
                {search
                  ? "No therapists found"
                  : "No therapists yet"}
              </h3>

              <p className="mt-1 max-w-md text-sm text-[#6F7568]">
                {search
                  ? "Try changing your search."
                  : "Add your first therapist to get started."}
              </p>

              {!search && (
                <button
                  type="button"
                  onClick={openAddForm}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#1F3D2E] px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-[#294C3A]"
                >
                  <Plus className="h-4 w-4" />
                  Add Therapist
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
                        <th className="py-3 pl-4 pr-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Therapist
                        </th>

                        <th className="px-2.5 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Contact
                        </th>

                        <th className="px-2.5 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Specialization
                        </th>

                        <th className="px-2.5 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Experience
                        </th>

                        <th className="px-2.5 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Availability
                        </th>

                        <th className="px-2.5 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Account Status
                        </th>

                        <th className="py-3 pl-2.5 pr-4 text-right text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                          Actions
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#EFECE4]">
                      {filteredTherapists.map(
                        (therapist) => {
                          const isUpdating =
                            statusUpdatingId ===
                            therapist.id;

                          return (
                            <tr
                              key={therapist.id}
                              className="transition-colors even:bg-[#FCFBF8]/60 hover:bg-[#F3F7F1]"
                            >
                              {/* Therapist */}
                              <td className="py-3 pl-4 pr-2.5">
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] text-xs font-semibold text-[#34765E]">
                                    {getInitials(
                                      therapist.fullName
                                    )}
                                  </div>

                                  <div className="min-w-0">
                                    <p
                                      title={therapist.fullName}
                                      className="truncate text-sm font-semibold text-[#1F3D2E]"
                                    >
                                      {therapist.fullName}
                                    </p>

                                    <p
                                      title={therapist.therapistType}
                                      className="truncate text-xs text-[#7E8880]"
                                    >
                                      {therapist.therapistType}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              {/* Contact */}
                              <td className="px-2.5 py-3">
                                <div className="min-w-0 space-y-0.5 text-xs">
                                  <div
                                    title={therapist.email}
                                    className="flex min-w-0 items-center gap-1.5 text-[#4E5B52]"
                                  >
                                    <Mail className="h-3.5 w-3.5 shrink-0 text-[#8A948C]" />
                                    <span className="max-w-[170px] truncate xl:max-w-[220px]">
                                      {therapist.email}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1.5 whitespace-nowrap text-[#6B766E]">
                                    <Phone className="h-3.5 w-3.5 shrink-0 text-[#8A948C]" />
                                    <span>{therapist.phone}</span>
                                  </div>
                                </div>
                              </td>

                              {/* Specialization */}
                              <td className="px-2.5 py-3">
                                <span
                                  title={therapist.specialization}
                                  className="inline-block max-w-[165px] truncate rounded-lg border border-[#E9DCC8]/90 bg-[#F5EFE5] px-2.5 py-0.5 text-xs font-medium text-[#936B43]"
                                >
                                  {therapist.specialization}
                                </span>

                                <p
                                  title={therapist.qualification}
                                  className="mt-1 max-w-[165px] truncate text-xs text-[#7E8880]"
                                >
                                  {therapist.qualification}
                                </p>
                              </td>

                              {/* Experience */}
                              <td className="whitespace-nowrap px-2.5 py-3 text-xs font-medium text-[#4F5D54]">
                                {therapist.experienceYears}{" "}
                                {therapist.experienceYears === 1
                                  ? "year"
                                  : "years"}
                              </td>

                              {/* Availability */}
                              <td className="whitespace-nowrap px-2.5 py-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getAvailabilityClasses(
                                    therapist
                                  )}`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      therapist.available
                                        ? "bg-[#34765E]"
                                        : "bg-[#8D968E]"
                                    }`}
                                  />

                                  {therapist.available
                                    ? "Available"
                                    : "Unavailable"}
                                </span>
                              </td>

                              {/* Account Status */}
                              <td className="whitespace-nowrap px-2.5 py-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${getAccountStatusClasses(
                                    therapist
                                  )}`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      therapist.enabled === false
                                        ? "bg-[#B25E53]"
                                        : "bg-[#34765E]"
                                    }`}
                                  />

                                  {getAccountStatus(
                                    therapist
                                  )}
                                </span>
                              </td>

                              {/* Actions */}
                              <td className="whitespace-nowrap py-3 pl-2.5 pr-4">
                                <div className="flex items-center justify-end gap-1">
                                  {/* View */}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedTherapist(
                                        therapist
                                      )
                                    }
                                    title="View therapist"
                                    className="rounded-lg p-1.5 text-[#557060] transition hover:bg-[#E8EFE5] hover:text-[#1F3D2E]"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </button>

                                  {/* Edit */}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openEditForm(
                                        therapist
                                      )
                                    }
                                    title="Edit therapist"
                                    className="rounded-lg p-1.5 text-[#557060] transition hover:bg-[#E8EFE5] hover:text-[#1F3D2E]"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </button>

                                  {/* Activate / Deactivate */}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAccountStatus(
                                        therapist
                                      )
                                    }
                                    disabled={isUpdating}
                                    title={
                                      therapist.enabled === false
                                        ? "Activate account"
                                        : "Deactivate account"
                                    }
                                    className={`rounded-lg p-1.5 transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                      therapist.enabled === false
                                        ? "text-[#34765E] hover:bg-[#EAF3EF] hover:text-[#1F3D2E]"
                                        : "text-[#9A5145] hover:bg-[#FAEEEE] hover:text-[#863B30]"
                                    }`}
                                  >
                                    {isUpdating ? (
                                      <span className="px-0.5 text-xs">
                                        ...
                                      </span>
                                    ) : therapist.enabled ===
                                      false ? (
                                      <Power className="h-4 w-4" />
                                    ) : (
                                      <PowerOff className="h-4 w-4" />
                                    )}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Cards */}
              <div className="space-y-3 md:hidden">
                {filteredTherapists.map((therapist) => {
                  const isUpdating =
                    statusUpdatingId === therapist.id;

                  return (
                    <div
                      key={therapist.id}
                      className="rounded-2xl border border-[#E7E1D5] bg-white p-4 shadow-xs transition hover:border-[#C8DCCB]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] text-xs font-semibold text-[#34765E]">
                            {getInitials(therapist.fullName)}
                          </div>

                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#1F3D2E]">
                              {therapist.fullName}
                            </p>

                            <p className="truncate text-xs text-[#7E8880]">
                              {therapist.therapistType}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getAccountStatusClasses(
                            therapist
                          )}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              therapist.enabled === false
                                ? "bg-[#B25E53]"
                                : "bg-[#34765E]"
                            }`}
                          />
                          {getAccountStatus(therapist)}
                        </span>
                      </div>

                      <div className="mt-3 space-y-1.5 text-xs text-[#536057]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-block max-w-full truncate rounded-md border border-[#E9DCC8]/90 bg-[#F5EFE5] px-2 py-0.5 text-[11px] font-medium text-[#936B43]">
                            {therapist.specialization}
                          </span>
                          <span className="text-[#7E8880]">
                            {therapist.qualification}
                          </span>
                        </div>

                        <div className="flex min-w-0 items-center gap-2">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-[#8A948C]" />
                          <span className="truncate">{therapist.email}</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <Phone className="h-3.5 w-3.5 shrink-0 text-[#8A948C]" />
                          <span>{therapist.phone}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <div className="flex items-center gap-1.5">
                            <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0 text-[#A46A4C]" />
                            <span>
                              {therapist.experienceYears}{" "}
                              {therapist.experienceYears === 1
                                ? "year"
                                : "years"}{" "}
                              experience
                            </span>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getAvailabilityClasses(
                              therapist
                            )}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                therapist.available
                                  ? "bg-[#34765E]"
                                  : "bg-[#8D968E]"
                              }`}
                            />
                            {therapist.available
                              ? "Available"
                              : "Unavailable"}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex justify-end gap-1.5 border-t border-[#EFECE4] pt-3">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedTherapist(therapist)
                          }
                          title="View therapist"
                          className="rounded-lg p-1.5 text-[#557060] transition hover:bg-[#E8EFE5] hover:text-[#1F3D2E]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditForm(therapist)}
                          title="Edit therapist"
                          className="rounded-lg p-1.5 text-[#557060] transition hover:bg-[#E8EFE5] hover:text-[#1F3D2E]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleAccountStatus(therapist)
                          }
                          disabled={isUpdating}
                          title={
                            therapist.enabled === false
                              ? "Activate account"
                              : "Deactivate account"
                          }
                          className={`rounded-lg p-1.5 transition disabled:cursor-not-allowed disabled:opacity-50 ${
                            therapist.enabled === false
                              ? "text-[#34765E] hover:bg-[#EAF3EF]"
                              : "text-[#9A5145] hover:bg-[#FAEEEE]"
                          }`}
                        >
                          {isUpdating ? (
                            <span className="px-0.5 text-xs">
                              ...
                            </span>
                          ) : therapist.enabled === false ? (
                            <Power className="h-4 w-4" />
                          ) : (
                            <PowerOff className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

            </>
          )}

        </main>
      </div>

      {/* =====================================================
          VIEW THERAPIST MODAL
      ===================================================== */}

      {selectedTherapist && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">

          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E7E1D5] bg-white shadow-2xl">

            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EEE9DF] bg-[#FAF8F2] px-6 py-4">

              <div className="flex items-center gap-3">

                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] text-sm font-semibold text-[#34765E]">
                  {getInitials(
                    selectedTherapist.fullName
                  )}
                </div>

                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#1F3D2E]">
                    {selectedTherapist.fullName}
                  </h2>

                  <p className="text-xs font-medium text-[#6F7568]">
                    Therapist Details
                  </p>
                </div>

              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedTherapist(null)
                }
                className="rounded-xl p-2 text-[#69756D] transition hover:bg-[#EFECE3]"
              >
                <X className="h-5 w-5" />
              </button>

            </div>

            {/* Body */}
            <div className="space-y-4 p-5 sm:p-6">

              <div className="grid gap-3.5 sm:grid-cols-2">

                {/* Email */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    <Mail className="h-3.5 w-3.5" />
                    Email
                  </div>

                  <p className="break-all text-sm font-medium text-[#1F3D2E]">
                    {selectedTherapist.email ||
                      "—"}
                  </p>
                </div>

                {/* Phone */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    <Phone className="h-3.5 w-3.5" />
                    Phone
                  </div>

                  <p className="text-sm font-medium text-[#1F3D2E]">
                    {selectedTherapist.phone ||
                      "—"}
                  </p>
                </div>

                {/* Specialization */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    <BriefcaseBusiness className="h-3.5 w-3.5" />
                    Specialization
                  </div>

                  <p className="text-sm font-medium text-[#1F3D2E]">
                    {selectedTherapist.specialization ||
                      "—"}
                  </p>
                </div>

                {/* Qualification */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    <GraduationCap className="h-3.5 w-3.5" />
                    Qualification
                  </div>

                  <p className="text-sm font-medium text-[#1F3D2E]">
                    {selectedTherapist.qualification ||
                      "—"}
                  </p>
                </div>

                {/* Experience */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    Experience
                  </div>

                  <p className="text-sm font-medium text-[#1F3D2E]">
                    {selectedTherapist.experienceYears}{" "}
                    {selectedTherapist.experienceYears ===
                    1
                      ? "year"
                      : "years"}
                  </p>
                </div>

                {/* Therapist Type */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    Therapist Type
                  </div>

                  <p className="text-sm font-medium text-[#1F3D2E]">
                    {selectedTherapist.therapistType ||
                      "—"}
                  </p>
                </div>

                {/* Availability */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    Availability
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${getAvailabilityClasses(
                      selectedTherapist
                    )}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        selectedTherapist.available
                          ? "bg-[#34765E]"
                          : "bg-[#8D968E]"
                      }`}
                    />

                    {selectedTherapist.available
                      ? "Available"
                      : "Unavailable"}
                  </span>
                </div>

                {/* Account Status */}
                <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#7B8068]">
                    Account Status
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${getAccountStatusClasses(
                      selectedTherapist
                    )}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        selectedTherapist.enabled === false
                          ? "bg-[#B25E53]"
                          : "bg-[#34765E]"
                      }`}
                    />

                    {getAccountStatus(
                      selectedTherapist
                    )}
                  </span>
                </div>

              </div>

            </div>

            {/* Footer */}
            <div className="flex flex-col-reverse gap-3 border-t border-[#EEE9DF] bg-[#FAF8F2] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">

              <button
                type="button"
                onClick={() =>
                  setSelectedTherapist(null)
                }
                className="rounded-xl border border-[#DED9CE] bg-white px-4 py-2 text-sm font-medium text-[#4D5A52] transition hover:bg-[#F8F6F0]"
              >
                Close
              </button>

              <div className="flex flex-col gap-2 sm:flex-row">

                <button
                  type="button"
                  onClick={() => {
                    openEditForm(
                      selectedTherapist
                    );
                    setSelectedTherapist(null);
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DED9CE] bg-white px-4 py-2 text-sm font-medium text-[#1F3D2E] transition hover:bg-[#F4F6F1]"
                >
                  <Pencil className="h-4 w-4" />
                  Edit Therapist
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleAccountStatus(
                      selectedTherapist
                    )
                  }
                  disabled={
                    statusUpdatingId ===
                    selectedTherapist.id
                  }
                  className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    selectedTherapist.enabled === false
                      ? "border border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E] hover:bg-[#DCECE3]"
                      : "border border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145] hover:bg-[#F4DFDF]"
                  }`}
                >
                  {statusUpdatingId ===
                  selectedTherapist.id ? (
                    "Updating..."
                  ) : selectedTherapist.enabled ===
                    false ? (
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

        </div>
      )}

      {/* =====================================================
          ADD / EDIT THERAPIST MODAL
      ===================================================== */}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">

          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E7E1D5] bg-white shadow-2xl">

            {/* Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EEE9DF] bg-[#FAF8F2] px-6 py-4">

              <div>
                <h2 className="font-serif text-2xl font-medium text-[#1F3D2E]">
                  {editingTherapist
                    ? "Edit Therapist"
                    : "Add Therapist"}
                </h2>

                <p className="mt-0.5 text-sm text-[#6F7568]">
                  {editingTherapist
                    ? "Update therapist information"
                    : "Create a new therapist account"}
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
            <form onSubmit={handleSubmit}>

              <div className="space-y-6 p-6">

                {/* Account Information */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF3EF] text-[#34765E]">
                      <UserRound className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-[#1F3D2E]">
                      Account Information
                    </h3>
                  </div>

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
                    />
                  </div>

                  {/* Email + Phone */}
                  <div className="grid gap-4 sm:grid-cols-2">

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
                        placeholder="therapist@example.com"
                        className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#A0A8A1] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                      />
                    </div>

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
                      />
                    </div>

                  </div>

                  {/* Password */}
                  {!editingTherapist && (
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
                        placeholder="Minimum 6 characters"
                        className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#A0A8A1] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                      />
                    </div>
                  )}
                </div>

                {/* Professional Information */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF3FA] text-[#365F91]">
                      <BriefcaseBusiness className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-[#1F3D2E]">
                      Professional Information
                    </h3>
                  </div>

                  {/* Specialization + Qualification */}
                  <div className="grid gap-4 sm:grid-cols-2">

                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-[#35443A]">
                        Specialization
                      </label>

                      <input
                        type="text"
                        value={form.specialization}
                        onChange={(event) =>
                          handleFormChange(
                            "specialization",
                            event.target.value
                          )
                        }
                        placeholder="e.g. Panchakarma"
                        className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#A0A8A1] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-[#35443A]">
                        Qualification
                      </label>

                      <input
                        type="text"
                        value={form.qualification}
                        onChange={(event) =>
                          handleFormChange(
                            "qualification",
                            event.target.value
                          )
                        }
                        placeholder="Enter qualification"
                        className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#A0A8A1] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                      />
                    </div>

                  </div>

                  {/* Experience + Therapist Type */}
                  <div className="grid gap-4 sm:grid-cols-2">

                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-[#35443A]">
                        Experience (Years)
                      </label>

                      <input
                        type="number"
                        min="0"
                        value={form.experienceYears}
                        onChange={(event) =>
                          handleFormChange(
                            "experienceYears",
                            event.target.value
                          )
                        }
                        placeholder="Enter years"
                        className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#A0A8A1] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-[#35443A]">
                        Therapist Type
                      </label>

                      <input
                        type="text"
                        value={form.therapistType}
                        onChange={(event) =>
                          handleFormChange(
                            "therapistType",
                            event.target.value
                          )
                        }
                        placeholder="Enter therapist type"
                        className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#A0A8A1] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                      />
                    </div>

                  </div>

                  {/* Availability */}
                  <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF8F2] px-4 py-3">

                    <label className="flex cursor-pointer items-center justify-between gap-4">

                      <div>
                        <p className="text-sm font-medium text-[#1F3D2E]">
                          Available for Therapy Sessions
                        </p>

                        <p className="mt-0.5 text-xs text-[#6F7568]">
                          Controls whether this therapist is currently available.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleFormChange(
                            "available",
                            !form.available
                          )
                        }
                        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                          form.available
                            ? "bg-[#1F3D2E]"
                            : "bg-[#D6D3C8]"
                        }`}
                        aria-label="Toggle availability"
                      >
                        <span
                          className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-xs transition ${
                            form.available
                              ? "left-6"
                              : "left-1"
                          }`}
                        />
                      </button>

                    </label>

                  </div>
                </div>

              </div>

              {/* Footer */}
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
                    <span className="text-xs">
                      Saving...
                    </span>
                  )}

                  {!saving &&
                    (editingTherapist
                      ? "Update Therapist"
                      : "Add Therapist")}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

      <InviteStaffModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        role="THERAPIST"
        onSuccess={() => {
          loadTherapists();
          setInvitationRefreshKey((k) => k + 1);
        }}
      />

    </div>
  );
}