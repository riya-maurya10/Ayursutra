import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Building,
  CheckCircle,
  Clock,
  ExternalLink,
  Eye,
  FileCheck,
  FileText,
  Filter,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import { useAuth } from "../../context/AuthContext";
import {
  approveApplication,
  getAllApplications,
  rejectApplication,
  suspendStaff,
  resolveDocumentUrl,
} from "../../services/admin/staffInvitationService";
import type {
  Role,
  StaffVerificationApplicationResponse,
  VerificationStatus,
} from "../../services/admin/staffInvitationService";

export default function AdminStaffVerificationPage() {
  const { user } = useAuth();

  const [applications, setApplications] = useState<StaffVerificationApplicationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");

  // Review modal
  const [selectedApp, setSelectedApp] = useState<StaffVerificationApplicationResponse | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [showRejectBox, setShowRejectBox] = useState(false);

  const fetchApplications = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError("");
      const roleParam = roleFilter !== "ALL" ? (roleFilter as Role) : undefined;
      const statusParam = statusFilter !== "ALL" ? (statusFilter as VerificationStatus) : undefined;
      const data = await getAllApplications(roleParam, statusParam);
      setApplications(data);
    } catch (err: any) {
      if (!silent) {
        setError(err?.response?.data?.message || "Failed to load staff applications.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [roleFilter, statusFilter]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  useEffect(() => {
    const handleFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        fetchApplications(true);
      }
    };
    window.addEventListener("focus", handleFocusOrVisible);
    document.addEventListener("visibilitychange", handleFocusOrVisible);
    return () => {
      window.removeEventListener("focus", handleFocusOrVisible);
      document.removeEventListener("visibilitychange", handleFocusOrVisible);
    };
  }, [fetchApplications]);

  const filteredApplications = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return applications;

    return applications.filter((app) =>
      [
        app.fullName,
        app.email,
        app.phone,
        app.specialization,
        app.qualification,
        app.medicalRegistrationNumber,
      ]
        .filter(Boolean)
        .some((val) => val!.toLowerCase().includes(q))
    );
  }, [applications, search]);

  const counts = useMemo(() => {
    return {
      pending: applications.filter((a) => a.verificationStatus === "PENDING_VERIFICATION").length,
      approved: applications.filter((a) => a.verificationStatus === "APPROVED").length,
      rejected: applications.filter((a) => a.verificationStatus === "REJECTED").length,
      suspended: applications.filter((a) => a.verificationStatus === "SUSPENDED").length,
      total: applications.length,
    };
  }, [applications]);

  const handleApprove = async (userId: string) => {
    try {
      setActionLoading(true);
      setError("");
      const updated = await approveApplication(userId);
      setSuccess(`Application for ${updated.fullName} has been approved. Staff account is now active.`);
      if (selectedApp?.userId === userId) {
        setSelectedApp(updated);
      }
      fetchApplications();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to approve application.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (userId: string) => {
    if (!rejectReason.trim()) {
      setError("Please provide a reason for rejecting the application.");
      return;
    }
    try {
      setActionLoading(true);
      setError("");
      const updated = await rejectApplication(userId, rejectReason.trim());
      setSuccess(`Application for ${updated.fullName} was rejected.`);
      setShowRejectBox(false);
      setRejectReason("");
      if (selectedApp?.userId === userId) {
        setSelectedApp(updated);
      }
      fetchApplications();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to reject application.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSuspend = async (userId: string) => {
    try {
      setActionLoading(true);
      setError("");
      const updated = await suspendStaff(userId);
      setSuccess(`Staff account for ${updated.fullName} has been suspended.`);
      if (selectedApp?.userId === userId) {
        setSelectedApp(updated);
      }
      fetchApplications();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to suspend staff member.");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F8F6F0]">
      <Sidebar role="ADMIN" />
      <div className="flex min-w-0 flex-1 flex-col lg:ml-72">
        <Topbar
          title="Staff Verification & Onboarding"
          userName={user?.fullName || "Clinic Administrator"}
          role="ADMIN"
        />

        <main className="flex-1 p-5 md:p-8">
          <div className="mx-auto max-w-[1450px] space-y-6">
            {/* Page Header */}
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
                  Clinical Governance & Staff Verification
                </p>
                <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
                  Staff Verification Center
                </h1>
                <p className="mt-2 max-w-2xl text-sm font-normal leading-relaxed text-[#6B7468]">
                  Review medical credentials, training certificates, and approve clinic onboarding applications.
                </p>
              </div>
            </div>

            {/* Alert Messages */}
            {error && (
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#EBD8D8] bg-[#FAEEEE] px-4 py-3.5 text-sm text-[#9A5145] shadow-xs">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="h-5 w-5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setError("")}
                  className="rounded-lg p-1 text-[#9A5145] transition hover:bg-[#F3DFDF]"
                  aria-label="Dismiss error"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {success && (
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] px-4 py-3.5 text-sm text-[#34765E] shadow-xs">
                <div className="flex items-center gap-2.5">
                  <CheckCircle className="h-5 w-5 flex-shrink-0 text-[#34765E]" />
                  <span>{success}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSuccess("")}
                  className="rounded-lg p-1 text-[#34765E] transition hover:bg-[#DCECE3]"
                  aria-label="Dismiss success"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Summary Stat Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <button
                type="button"
                onClick={() => setStatusFilter("PENDING_VERIFICATION")}
                className={`group flex flex-col justify-between rounded-2xl border p-5 text-left shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                  statusFilter === "PENDING_VERIFICATION"
                    ? "border-[#A46A4C] bg-[#FBF1E8] ring-2 ring-[#A46A4C]/25"
                    : "border-[#EEDCCB] bg-[#FBF1E8] hover:border-[#D9B69A]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#A46A4C]">
                      Pending Review
                    </span>
                    <div className="mt-2 text-3xl font-semibold tracking-tight text-[#1F3D2E]">
                      {counts.pending}
                    </div>
                  </div>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3E1D1] text-[#A46A4C] transition group-hover:scale-105">
                    <Clock className="h-5 w-5" />
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#7D6654]">Awaiting credentials check</p>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter("APPROVED")}
                className={`group flex flex-col justify-between rounded-2xl border p-5 text-left shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                  statusFilter === "APPROVED"
                    ? "border-[#34765E] bg-[#EAF3EF] ring-2 ring-[#34765E]/25"
                    : "border-[#CFE4D9] bg-[#EAF3EF] hover:border-[#9ECBB4]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#34765E]">
                      Approved Staff
                    </span>
                    <div className="mt-2 text-3xl font-semibold tracking-tight text-[#1F3D2E]">
                      {counts.approved}
                    </div>
                  </div>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E] transition group-hover:scale-105">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#547366]">Active verified workspace access</p>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter("REJECTED")}
                className={`group flex flex-col justify-between rounded-2xl border p-5 text-left shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                  statusFilter === "REJECTED"
                    ? "border-[#9A5145] bg-[#FAEEEE] ring-2 ring-[#9A5145]/25"
                    : "border-[#EBD8D8] bg-[#FAEEEE] hover:border-[#D9B1B1]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#9A5145]">
                      Rejected
                    </span>
                    <div className="mt-2 text-3xl font-semibold tracking-tight text-[#1F3D2E]">
                      {counts.rejected}
                    </div>
                  </div>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3DFDF] text-[#9A5145] transition group-hover:scale-105">
                    <UserX className="h-5 w-5" />
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#7D5852]">Ineligible or rejected profiles</p>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className={`group flex flex-col justify-between rounded-2xl border p-5 text-left shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-sm ${
                  statusFilter === "ALL"
                    ? "border-[#365F91] bg-[#EEF3FA] ring-2 ring-[#365F91]/25"
                    : "border-[#D5E1F0] bg-[#EEF3FA] hover:border-[#ABC3E0]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#365F91]">
                      All Applications
                    </span>
                    <div className="mt-2 text-3xl font-semibold tracking-tight text-[#1F3D2E]">
                      {counts.total}
                    </div>
                  </div>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91] transition group-hover:scale-105">
                    <Filter className="h-5 w-5" />
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#546B87]">Total applications submitted</p>
              </button>
            </div>

            {/* Filter & Search Controls */}
            <div className="flex flex-col gap-3 rounded-2xl border border-[#E7E1D5] bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A948C]" />
                <input
                  type="text"
                  placeholder="Search by name, email, license..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] pl-10 pr-4 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#9AA39C] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Role Filter */}
                <div className="flex items-center gap-2">
                  <label htmlFor="verification-role-filter" className="text-xs font-semibold text-[#6F7568]">
                    Role:
                  </label>
                  <select
                    id="verification-role-filter"
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="h-10 rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 text-xs font-medium text-[#1F3D2E] outline-none transition focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                  >
                    <option value="ALL">All Roles</option>
                    <option value="DOCTOR">Doctors</option>
                    <option value="THERAPIST">Therapists</option>
                    <option value="RECEPTIONIST">Receptionists</option>
                  </select>
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-2">
                  <label htmlFor="verification-status-filter" className="text-xs font-semibold text-[#6F7568]">
                    Status:
                  </label>
                  <select
                    id="verification-status-filter"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-10 rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 text-xs font-medium text-[#1F3D2E] outline-none transition focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="PENDING_VERIFICATION">Pending Verification</option>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Rejected</option>
                    <option value="SUSPENDED">Suspended</option>
                  </select>
                </div>

                <div className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E7E1D5] bg-[#FAF8F2] px-3.5 text-xs text-[#6F7568]">
                  Showing
                  <span className="font-semibold text-[#1F3D2E]">{filteredApplications.length}</span>
                  of
                  <span className="font-semibold text-[#1F3D2E]">{applications.length}</span>
                </div>
              </div>
            </div>

            {/* Applications Table */}
            <div className="overflow-hidden rounded-2xl border border-[#E7E1D5] bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-xs text-[#374338]">
                  <thead className="border-b border-[#E7E1D5] bg-[#F7F6F0] text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68756B]">
                    <tr>
                      <th className="px-5 py-3.5">Applicant</th>
                      <th className="px-5 py-3.5">Role</th>
                      <th className="px-5 py-3.5">Credentials & Specialization</th>
                      <th className="px-5 py-3.5">Documents</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Submission Date</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEBE0]">
                    {loading ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-16 text-center">
                          <div className="mx-auto flex max-w-xs flex-col items-center">
                            <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#1F3D2E] border-t-transparent" />
                            <p className="mt-3 text-sm font-medium text-[#1F3D2E]">
                              Loading applications...
                            </p>
                            <p className="mt-1 text-xs text-[#6F7568]">
                              Fetching submitted clinical credentials and verification records.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : filteredApplications.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-6 py-16 text-center">
                          <div className="mx-auto flex max-w-sm flex-col items-center">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E7E1D5] bg-[#F7F6F0] text-[#7D8C72]">
                              <ShieldCheck className="h-6 w-6" />
                            </div>
                            <p className="mt-3 text-sm font-semibold text-[#1F3D2E]">
                              No staff applications found
                            </p>
                            <p className="mt-1 text-xs text-[#6F7568]">
                              No staff applications found matching your criteria.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredApplications.map((app) => {
                        const docsCount = Object.keys(app.uploadedDocuments || {}).length;
                        return (
                          <tr
                            key={app.userId}
                            className="transition-colors duration-150 hover:bg-[#FAF8F2]"
                          >
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4E2D6] bg-[#E8EFE5] text-sm font-semibold text-[#1F3D2E]">
                                  {app.fullName ? app.fullName.charAt(0).toUpperCase() : "S"}
                                </div>
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-semibold text-[#1F3D2E]">
                                    {app.fullName}
                                  </div>
                                  <div className="truncate text-[11px] text-[#6F7568]">{app.email}</div>
                                  {app.phone && (
                                    <div className="text-[11px] text-[#8A948C]">{app.phone}</div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${
                                  app.role === "DOCTOR"
                                    ? "border-[#D5E1F0] bg-[#EEF3FA] text-[#365F91]"
                                    : app.role === "THERAPIST"
                                    ? "border-[#DED6ED] bg-[#F0EDF7] text-[#76649A]"
                                    : "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
                                }`}
                              >
                                {app.role === "DOCTOR" && <Stethoscope className="h-3 w-3" />}
                                {app.role === "THERAPIST" && <UserCheck className="h-3 w-3" />}
                                {app.role === "RECEPTIONIST" && <Building className="h-3 w-3" />}
                                {app.role}
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              {app.role === "DOCTOR" && (
                                <>
                                  <div className="font-semibold text-[#1F3D2E]">
                                    {app.qualification || "—"}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[#6F7568]">
                                    {app.specialization} • Reg #{app.medicalRegistrationNumber}
                                  </div>
                                </>
                              )}
                              {app.role === "THERAPIST" && (
                                <>
                                  <div className="font-semibold text-[#1F3D2E]">
                                    {app.qualification || "Therapist"}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[#6F7568]">
                                    {app.therapySkills && app.therapySkills.length > 0
                                      ? app.therapySkills.slice(0, 3).join(", ") + (app.therapySkills.length > 3 ? "..." : "")
                                      : "General Panchakarma"}
                                  </div>
                                </>
                              )}
                              {app.role === "RECEPTIONIST" && (
                                <div className="text-xs text-[#6F7568]">
                                  {app.address || "Front Desk Staff"}
                                </div>
                              )}
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                                  docsCount > 0
                                    ? "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
                                    : "border-[#E7E1D5] bg-[#F7F6F0] text-[#8A948C]"
                                }`}
                              >
                                <FileText className="h-3.5 w-3.5" />
                                {docsCount} {docsCount === 1 ? "document" : "documents"}
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold tracking-wide ${
                                  app.verificationStatus === "APPROVED"
                                    ? "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
                                    : app.verificationStatus === "PENDING_VERIFICATION"
                                    ? "border-[#EEDCCB] bg-[#FBF1E8] text-[#A46A4C]"
                                    : app.verificationStatus === "REJECTED"
                                    ? "border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145]"
                                    : "border-[#E7E1D5] bg-[#F3F4F0] text-[#68756B]"
                                }`}
                              >
                                {app.verificationStatus === "APPROVED" && <CheckCircle className="h-3 w-3" />}
                                {app.verificationStatus === "PENDING_VERIFICATION" && <Clock className="h-3 w-3" />}
                                {app.verificationStatus === "REJECTED" && <ShieldAlert className="h-3 w-3" />}
                                {app.verificationStatus}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-[11px] font-medium text-[#6F7568]">
                              {app.registeredAt
                                ? new Date(app.registeredAt).toLocaleDateString("en-US", {
                                    year: "numeric",
                                    month: "short",
                                    day: "numeric",
                                  })
                                : "—"}
                            </td>
                            <td className="px-5 py-4 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedApp(app);
                                  setShowRejectBox(false);
                                  setRejectReason("");
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8DCCB] bg-[#FAF8F2] px-3.5 py-1.5 text-xs font-medium text-[#1F3D2E] transition duration-150 hover:border-[#1F3D2E] hover:bg-[#1F3D2E] hover:text-white"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Review
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Review Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#173F32]/45 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E7E1D5] bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E7E1D5] bg-[#F8F6F0] px-6 py-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#C8DCCB] bg-[#E8EFE5] text-lg font-semibold text-[#1F3D2E]">
                  {selectedApp.fullName ? selectedApp.fullName.charAt(0).toUpperCase() : "S"}
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7D8C72]">
                    Applicant Verification Dossier
                  </p>
                  <h3 className="mt-0.5 font-serif text-xl font-semibold text-[#1F3D2E]">
                    {selectedApp.fullName}
                  </h3>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                        selectedApp.role === "DOCTOR"
                          ? "border-[#D5E1F0] bg-[#EEF3FA] text-[#365F91]"
                          : selectedApp.role === "THERAPIST"
                          ? "border-[#DED6ED] bg-[#F0EDF7] text-[#76649A]"
                          : "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
                      }`}
                    >
                      {selectedApp.role}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                        selectedApp.verificationStatus === "APPROVED"
                          ? "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
                          : selectedApp.verificationStatus === "PENDING_VERIFICATION"
                          ? "border-[#EEDCCB] bg-[#FBF1E8] text-[#A46A4C]"
                          : selectedApp.verificationStatus === "REJECTED"
                          ? "border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145]"
                          : "border-[#E7E1D5] bg-[#F3F4F0] text-[#68756B]"
                      }`}
                    >
                      {selectedApp.verificationStatus}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="rounded-xl border border-transparent p-1.5 text-[#6F7568] transition hover:border-[#DCD7C9] hover:bg-white hover:text-[#1F3D2E]"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="space-y-5 overflow-y-auto p-6 text-xs text-[#374338]">
              {/* Personal Information Section */}
              <div className="rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] p-4 sm:p-5">
                <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7D8C72]">
                  Personal Information
                </h4>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#8A948C]">
                      Email
                    </span>
                    <p className="mt-1 break-all text-sm font-medium text-[#1F3D2E]">
                      {selectedApp.email}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#8A948C]">
                      Phone
                    </span>
                    <p className="mt-1 text-sm font-medium text-[#1F3D2E]">
                      {selectedApp.phone || "—"}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#8A948C]">
                      Address
                    </span>
                    <p className="mt-1 text-sm font-medium text-[#1F3D2E]">
                      {selectedApp.address || "—"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Role-Specific Professional Credentials */}
              {selectedApp.role === "DOCTOR" && (
                <div className="space-y-3.5 rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA]/65 p-4 sm:p-5">
                  <h4 className="flex items-center gap-2 text-xs font-semibold text-[#365F91]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#DCE8F5] text-[#365F91]">
                      <Stethoscope className="h-4 w-4" />
                    </span>
                    Doctor Professional Credentials
                  </h4>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#6A7E99]">
                        Qualification
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                        {selectedApp.qualification || "—"}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#6A7E99]">
                        Specialization
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                        {selectedApp.specialization || "—"}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#6A7E99]">
                        License / Reg. Number
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                        {selectedApp.medicalRegistrationNumber || "—"}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#6A7E99]">
                        State Medical Council
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                        {selectedApp.stateCouncil || "—"}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#6A7E99]">
                        Experience
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                        {selectedApp.experienceYears ?? 0} years
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {selectedApp.role === "THERAPIST" && (
                <div className="space-y-3.5 rounded-2xl border border-[#DED6ED] bg-[#F0EDF7]/65 p-4 sm:p-5">
                  <h4 className="flex items-center gap-2 text-xs font-semibold text-[#76649A]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E5DFF0] text-[#76649A]">
                      <UserCheck className="h-4 w-4" />
                    </span>
                    Therapist Qualifications & Skills
                  </h4>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#7E7296]">
                        Qualification
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                        {selectedApp.qualification || "—"}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#7E7296]">
                        Therapist Type
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                        {selectedApp.therapistType || "General"}
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#7E7296]">
                        Experience
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                        {selectedApp.experienceYears ?? 0} years
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#7E7296]">
                        Certifications
                      </span>
                      <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                        {selectedApp.trainingCertifications || "—"}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#7E7296]">
                        Therapy Skills
                      </span>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {selectedApp.therapySkills && selectedApp.therapySkills.length > 0 ? (
                          selectedApp.therapySkills.map((sk, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center rounded-full border border-[#DED6ED] bg-white px-2.5 py-1 text-[11px] font-medium text-[#76649A] shadow-2xs"
                            >
                              {sk}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs italic text-[#8A948C]">None specified</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Uploaded Documents */}
              <div className="rounded-2xl border border-[#E7E1D5] bg-white p-4 sm:p-5">
                <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#1F3D2E]">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF3EF] text-[#34765E]">
                    <FileCheck className="h-4 w-4" />
                  </span>
                  Uploaded Verification Documents
                </h4>
                {selectedApp.uploadedDocuments && Object.keys(selectedApp.uploadedDocuments).length > 0 ? (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {Object.entries(selectedApp.uploadedDocuments).map(([docTitle, docUrl]) => (
                      <div
                        key={docTitle}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E7E1D5] bg-[#FCFBF8] p-3 transition hover:border-[#C8DCCB] hover:bg-[#FAF8F2]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2EFE8] text-[#A46A4C]">
                            <FileText className="h-4 w-4" />
                          </span>
                          <span className="truncate text-xs font-medium text-[#1F3D2E]">
                            {docTitle}
                          </span>
                        </div>
                        <a
                          href={resolveDocumentUrl(docUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1F3D2E] px-3 py-1.5 text-[11px] font-medium text-white transition hover:bg-[#173F32]"
                        >
                          <ExternalLink className="h-3 w-3" />
                          View
                        </a>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-[#DCD7C9] bg-[#FCFBF8] px-4 py-3 text-xs italic text-[#8A948C]">
                    No verification documents attached.
                  </p>
                )}
              </div>

              {/* Rejection notice if already rejected */}
              {selectedApp.verificationStatus === "REJECTED" && selectedApp.rejectionReason && (
                <div className="rounded-2xl border border-[#EBD8D8] bg-[#FAEEEE] p-4 text-xs text-[#9A5145]">
                  <strong className="font-semibold">Rejection Reason:</strong> {selectedApp.rejectionReason}
                </div>
              )}

              {/* Reject Reason Input Area */}
              {showRejectBox && (
                <div className="space-y-3 rounded-2xl border border-[#EBD8D8] bg-[#FAEEEE]/80 p-4 sm:p-5">
                  <label className="block text-xs font-semibold text-[#9A5145]">
                    Reason for Rejection <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Provide specific feedback or reason (e.g. Incomplete license documentation or credentials mismatch)..."
                    className="w-full rounded-xl border border-[#E3BEBE] bg-white p-3 text-xs text-[#1F3D2E] outline-none transition placeholder:text-[#9AA39C] focus:border-[#9A5145] focus:ring-2 focus:ring-[#9A5145]/20"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRejectBox(false)}
                      className="rounded-xl border border-[#DCD7C9] bg-white px-3.5 py-1.5 text-xs font-medium text-[#6F7568] transition hover:bg-[#F7F6F0]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleReject(selectedApp.userId)}
                      className="rounded-xl bg-[#9A5145] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#824137] disabled:opacity-60"
                    >
                      Confirm Rejection
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Decision Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E1D5] bg-[#F8F6F0] px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="rounded-xl border border-[#DCD7C9] bg-white px-4 py-2 text-xs font-medium text-[#40534C] transition hover:bg-[#F2EFE8]"
              >
                Close
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                {selectedApp.verificationStatus === "APPROVED" ? (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() => handleSuspend(selectedApp.userId)}
                    className="rounded-xl bg-[#A46A4C] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#8E593E] disabled:opacity-60"
                  >
                    Suspend Staff
                  </button>
                ) : (
                  <>
                    {!showRejectBox && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => setShowRejectBox(true)}
                        className="rounded-xl border border-[#EBD8D8] bg-[#FAEEEE] px-4 py-2 text-xs font-semibold text-[#9A5145] transition hover:bg-[#F3DFDF] disabled:opacity-60"
                      >
                        Reject Application
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleApprove(selectedApp.userId)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F3D2E] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#173F32] disabled:opacity-60"
                    >
                      <CheckCircle className="h-4 w-4" />
                      Approve & Grant Workspace Access
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
