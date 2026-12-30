import { useEffect, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  Phone,
  Save,
  Stethoscope,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import ProfileHeaderCard from "../../components/profile/ProfileHeaderCard";
import AccountSecurityCard from "../../components/profile/AccountSecurityCard";
import {
  getMyDoctorProfile,
  updateMyDoctorProfile,
} from "../../services/profile/profileService";
import { resolveDocumentUrl } from "../../services/admin/staffInvitationService";
import type {
  DoctorProfile,
  UpdateDoctorProfileRequest,
} from "../../types/profile";

export default function DoctorProfilePage() {
  const { user, updateUserSession } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [profile, setProfile] = useState<DoctorProfile | null>(null);

  const [formData, setFormData] = useState<UpdateDoctorProfileRequest>({
    fullName: "",
    phone: "",
    specialization: "",
    qualification: "",
    experienceYears: 0,
    address: "",
    available: true,
    gender: "",
    dateOfBirth: "",
    profilePictureUrl: "",
  });

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getMyDoctorProfile();
      setProfile(data);
      setFormData({
        fullName: data.fullName || "",
        phone: data.phone || "",
        specialization: data.specialization || "",
        qualification: data.qualification || "",
        experienceYears: data.experienceYears ?? 0,
        address: data.address || "",
        available: data.available ?? true,
        gender: data.gender || "",
        dateOfBirth: data.dateOfBirth || "",
        profilePictureUrl: data.profilePictureUrl || "",
      });

      if (data.fullName) {
        updateUserSession(data.fullName, data.profilePictureUrl);
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to load clinical doctor profile.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handlePictureUploaded = async (url: string) => {
    if (!profile) return;
    try {
      const updated = await updateMyDoctorProfile({
        ...formData,
        fullName: formData.fullName || profile.fullName,
        phone: formData.phone || profile.phone,
        profilePictureUrl: url,
      });
      setProfile(updated);
      setFormData((prev) => ({ ...prev, profilePictureUrl: url }));
      updateUserSession(updated.fullName, url);
      setSuccess("Profile picture updated successfully.");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to save uploaded profile picture.";
      setError(msg);
    }
  };

  const handleCancel = () => {
    if (profile) {
      setFormData({
        fullName: profile.fullName || "",
        phone: profile.phone || "",
        specialization: profile.specialization || "",
        qualification: profile.qualification || "",
        experienceYears: profile.experienceYears ?? 0,
        address: profile.address || "",
        available: profile.available ?? true,
        gender: profile.gender || "",
        dateOfBirth: profile.dateOfBirth || "",
        profilePictureUrl: profile.profilePictureUrl || "",
      });
    }
    setIsEditing(false);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName.trim()) {
      setError("Full name is required.");
      return;
    }
    if (!formData.phone.trim()) {
      setError("Phone number is required.");
      return;
    }
    if (!formData.qualification?.trim()) {
      setError("Medical qualification is required.");
      return;
    }
    if (!formData.specialization?.trim()) {
      setError("Clinical specialization is required.");
      return;
    }

    try {
      setSaving(true);
      setError(null);
      setSuccess(null);

      const payload: UpdateDoctorProfileRequest = {
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        specialization: formData.specialization.trim(),
        qualification: formData.qualification.trim(),
        experienceYears: Number(formData.experienceYears) || 0,
        address: formData.address?.trim() || undefined,
        available: formData.available,
        gender: formData.gender?.trim() || undefined,
        dateOfBirth: formData.dateOfBirth || undefined,
        profilePictureUrl: formData.profilePictureUrl || undefined,
      };

      const updated = await updateMyDoctorProfile(payload);
      setProfile(updated);
      updateUserSession(updated.fullName, updated.profilePictureUrl);
      setIsEditing(false);
      setSuccess("Doctor profile updated successfully.");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to update profile. Please verify all fields.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const inputClasses =
    "w-full rounded-xl border border-[#D9DDCE] bg-white px-3.5 py-2.5 text-sm text-[#1F3D2E] transition focus:border-[#1F3D2E] focus:outline-none focus:ring-2 focus:ring-[#1F3D2E]/15";

  const accountStatusLabel = profile
    ? profile.enabled === false
      ? "Disabled"
      : profile.verificationStatus && profile.verificationStatus !== "APPROVED"
      ? profile.verificationStatus.replace(/_/g, " ")
      : "Active Account"
    : undefined;

  const verificationDocs = profile
    ? [
        profile.degreeCertificateUrl && {
          label: "Degree Certificate (BAMS/MD)",
          url: profile.degreeCertificateUrl,
        },
        profile.registrationCertificateUrl && {
          label: "Medical Registration Certificate",
          url: profile.registrationCertificateUrl,
        },
        profile.additionalCertificatesUrl && {
          label: "Additional Clinical Qualifications",
          url: profile.additionalCertificatesUrl,
        },
      ].filter((d): d is { label: string; url: string } => Boolean(d))
    : [];

  return (
    <div className="flex min-h-screen bg-[#F8F6F0]">
      <Sidebar
        role="DOCTOR"
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:ml-72">
        <Topbar
          title="Doctor Profile"
          subtitle="Manage your personal information, clinical credentials, and account security"
          userName={user?.fullName}
          role={user?.role}
          userEmail={user?.email}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="flex-1 p-5 sm:p-6 lg:p-8">
          {loading ? (
            <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-12 text-center shadow-xs">
              <Loader2 size={32} className="mb-3 animate-spin text-[#1F3D2E]" />
              <p className="text-sm font-medium text-[#4D5C4B]">
                Loading doctor profile...
              </p>
            </div>
          ) : profile ? (
            <div className="w-full space-y-5">
              {/* 1. Profile Header */}
              <ProfileHeaderCard
                fullName={profile.fullName}
                email={profile.email}
                role="DOCTOR"
                roleLabel="Doctor"
                statusLabel={accountStatusLabel}
                statusActive={profile.enabled !== false}
                profilePictureUrl={profile.profilePictureUrl}
                onPictureUploaded={handlePictureUploaded}
                isEditing={isEditing}
                saving={saving}
                onEditClick={() => {
                  setError(null);
                  setIsEditing(true);
                }}
                onSaveClick={handleSubmit}
                onCancelClick={handleCancel}
              />

              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#E8C5BF] bg-[#FDF1EF] px-4 py-3 text-xs font-medium text-[#9B4237] sm:text-sm">
                  <AlertCircle size={16} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="flex items-start gap-2.5 rounded-xl border border-[#CDE0D3] bg-[#EEF6F0] px-4 py-3 text-xs font-medium text-[#285E42] sm:text-sm">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* 2. Personal Information */}
                <section className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
                  <div className="mb-5 flex items-center gap-3 border-b border-[#EFEDE6] pb-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
                      <UserRound size={18} />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-[#1F3D2E]">
                        Personal Information
                      </h3>
                      <p className="text-xs text-[#6B7468]">
                        Basic identity, contact details, and address
                      </p>
                    </div>
                  </div>

                  {!isEditing ? (
                    <div className="grid grid-cols-1 gap-x-8 gap-y-5 text-sm sm:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                          Full Name
                        </p>
                        <p className="mt-1 font-semibold text-[#1F3D2E]">
                          {profile.fullName || "—"}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                          Email Address
                        </p>
                        <p className="mt-1 break-all font-medium text-[#1F3D2E]">
                          {profile.email || "—"}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                          Phone Number
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 font-medium text-[#1F3D2E]">
                          <Phone size={14} className="text-[#A46A4C]" />
                          <span>{profile.phone || "—"}</span>
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                          Gender
                        </p>
                        <p className="mt-1 font-medium capitalize text-[#1F3D2E]">
                          {profile.gender || "Not specified"}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                          Date of Birth
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 font-medium text-[#1F3D2E]">
                          <Calendar size={14} className="text-[#A46A4C]" />
                          <span>{profile.dateOfBirth || "Not specified"}</span>
                        </p>
                      </div>

                      <div className="border-t border-[#F2EFE8] pt-4 sm:col-span-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                          Clinic / Residential Address
                        </p>
                        <p className="mt-1 flex items-start gap-1.5 font-medium text-[#1F3D2E]">
                          <MapPin
                            size={15}
                            className="mt-0.5 shrink-0 text-[#A46A4C]"
                          />
                          <span>{profile.address || "Not specified"}</span>
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                          Full Name <span className="text-[#A24136]">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.fullName}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              fullName: e.target.value,
                            })
                          }
                          className={inputClasses}
                          required
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                          Phone Number <span className="text-[#A24136]">*</span>
                        </label>
                        <input
                          type="text"
                          value={formData.phone}
                          onChange={(e) =>
                            setFormData({ ...formData, phone: e.target.value })
                          }
                          className={inputClasses}
                          required
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                          Gender
                        </label>
                        <select
                          value={formData.gender || ""}
                          onChange={(e) =>
                            setFormData({ ...formData, gender: e.target.value })
                          }
                          className={inputClasses}
                        >
                          <option value="">Select Gender</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                          Date of Birth
                        </label>
                        <input
                          type="date"
                          value={formData.dateOfBirth || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              dateOfBirth: e.target.value,
                            })
                          }
                          className={inputClasses}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                          Clinic / Residential Address
                        </label>
                        <textarea
                          rows={2}
                          value={formData.address || ""}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              address: e.target.value,
                            })
                          }
                          placeholder="Clinical or residential address"
                          className={inputClasses}
                        />
                      </div>
                    </div>
                  )}
                </section>

                {/* 3. Professional & Clinical Information */}
                <section className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
                  <div className="mb-5 flex items-center gap-3 border-b border-[#EFEDE6] pb-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F7ECE4] text-[#A46A4C]">
                      <Stethoscope size={18} />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-[#1F3D2E]">
                        Professional &amp; Clinical Details
                      </h3>
                      <p className="text-xs text-[#6B7468]">
                        Specialization, medical qualifications, experience, and credentials
                      </p>
                    </div>
                  </div>

                  {!isEditing ? (
                    <div className="space-y-5 text-sm">
                      <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                            Clinical Specialization
                          </p>
                          <p className="mt-1 font-semibold text-[#1F3D2E]">
                            {profile.specialization || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                            Medical Qualification
                          </p>
                          <p className="mt-1 font-semibold text-[#1F3D2E]">
                            {profile.qualification || "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                            Clinical Experience
                          </p>
                          <p className="mt-1 font-medium text-[#1F3D2E]">
                            {profile.experienceYears ?? 0} Years
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                            Consulting Availability
                          </p>
                          <span
                            className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                              profile.available
                                ? "border-[#CFE2D5] bg-[#EAF3EE] text-[#285E42]"
                                : "border-[#E9DFC9] bg-[#FAF4E6] text-[#8F682A]"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                profile.available
                                  ? "bg-[#285E42]"
                                  : "bg-[#8F682A]"
                              }`}
                            />
                            {profile.available
                              ? "Available for Consultations"
                              : "Currently Away / On Leave"}
                          </span>
                        </div>

                        {profile.licenseNumber && (
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                              Medical Registration No.
                            </p>
                            <p className="mt-1 font-mono text-xs font-semibold text-[#1F3D2E]">
                              {profile.licenseNumber}
                            </p>
                          </div>
                        )}

                        {profile.stateCouncil && (
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                              State Medical Council
                            </p>
                            <p className="mt-1 font-medium text-[#1F3D2E]">
                              {profile.stateCouncil}
                            </p>
                          </div>
                        )}
                      </div>

                      {verificationDocs.length > 0 && (
                        <div className="border-t border-[#F2EFE8] pt-4">
                          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                            Verification Documents
                          </p>
                          <div className="flex flex-wrap gap-2.5">
                            {verificationDocs.map((doc) => (
                              <a
                                key={doc.label}
                                href={resolveDocumentUrl(doc.url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 rounded-xl border border-[#E5E2D9] bg-[#F8F6F0] px-3.5 py-2 text-xs font-medium text-[#1F3D2E] transition hover:border-[#1F3D2E] hover:bg-[#EAF0E3]"
                              >
                                <FileText size={14} className="text-[#A46A4C]" />
                                <span>{doc.label}</span>
                                <ExternalLink size={12} className="text-[#6B7468]" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                            Medical Qualification{" "}
                            <span className="text-[#A24136]">*</span>
                          </label>
                          <input
                            type="text"
                            value={formData.qualification || ""}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                qualification: e.target.value,
                              })
                            }
                            placeholder="e.g. BAMS, MD (Ayurveda)"
                            className={inputClasses}
                            required
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                            Clinical Specialization{" "}
                            <span className="text-[#A24136]">*</span>
                          </label>
                          <input
                            type="text"
                            value={formData.specialization || ""}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                specialization: e.target.value,
                              })
                            }
                            placeholder="e.g. Panchakarma & Kayachikitsa"
                            className={inputClasses}
                            required
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                            Years of Experience
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={60}
                            value={formData.experienceYears ?? 0}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                experienceYears:
                                  parseInt(e.target.value, 10) || 0,
                              })
                            }
                            className={inputClasses}
                          />
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                            Availability Status
                          </label>
                          <select
                            value={formData.available ? "true" : "false"}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                available: e.target.value === "true",
                              })
                            }
                            className={inputClasses}
                          >
                            <option value="true">
                              Available for Consultations
                            </option>
                            <option value="false">
                              Currently Away / Unavailable
                            </option>
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-end gap-2.5 border-t border-[#EFEDE6] pt-4">
                        <button
                          type="button"
                          onClick={handleCancel}
                          disabled={saving}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D9DDCE] bg-white px-4 py-2 text-xs font-medium text-[#4D5C4B] transition hover:bg-[#F8F6F0] hover:text-[#1F3D2E] disabled:opacity-50"
                        >
                          <X size={14} />
                          <span>Cancel</span>
                        </button>
                        <button
                          type="submit"
                          disabled={saving}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#1F3D2E] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#173D2D] disabled:opacity-50"
                        >
                          {saving ? (
                            <>
                              <Loader2 size={14} className="animate-spin" />
                              <span>Saving...</span>
                            </>
                          ) : (
                            <>
                              <Save size={14} />
                              <span>Save Changes</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </form>

              {/* 4. Account Security */}
              <AccountSecurityCard />
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-12 text-center text-sm text-[#6B7468]">
              No doctor profile records could be retrieved.
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
