import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  HeartPulse,
  Loader2,
  MapPin,
  Phone,
  Save,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import ProfileHeaderCard from "../../components/profile/ProfileHeaderCard";
import AccountSecurityCard from "../../components/profile/AccountSecurityCard";
import apiClient from "../../services/api/client";
import {
  getMyPatientProfile,
  updateMyPatientProfile,
} from "../../services/profile/profileService";
import type { PatientProfile } from "../../types/profile";

export default function PatientProfilePage() {
  const { user, updateUserSession } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [profileExists, setProfileExists] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [profile, setProfile] = useState<PatientProfile | null>(null);

  const [formData, setFormData] = useState<{
    fullName: string;
    phone: string;
    age: number | string;
    gender: string;
    address: string;
    medicalHistory: string;
  }>({
    fullName: "",
    phone: "",
    age: "",
    gender: "",
    address: "",
    medicalHistory: "",
  });

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getMyPatientProfile();
      setProfile(data);
      setProfileExists(true);
      setFormData({
        fullName: data.fullName || user?.fullName || "",
        phone: data.phone || "",
        age: data.age ?? "",
        gender: data.gender || "",
        address: data.address || "",
        medicalHistory: data.medicalHistory || "",
      });

      if (
        data.fullName &&
        user &&
        (user.fullName !== data.fullName ||
          user.profilePictureUrl !== data.profilePictureUrl)
      ) {
        updateUserSession(data.fullName, data.profilePictureUrl);
      }
    } catch (err: unknown) {
      setProfileExists(false);
      const fallback: PatientProfile = {
        id: "",
        userId: "",
        fullName: user?.fullName || "",
        email: user?.email || "",
        phone: "",
        age: undefined,
        gender: "",
        address: "",
        medicalHistory: "",
        profilePictureUrl: user?.profilePictureUrl || "",
      };
      setProfile(fallback);
      setFormData({
        fullName: fallback.fullName,
        phone: "",
        age: "",
        gender: "",
        address: "",
        medicalHistory: "",
      });
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "";
      if (msg && !msg.toLowerCase().includes("not found")) {
        setError(msg);
      }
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
      await apiClient.put("/users/me", {
        fullName: formData.fullName || profile.fullName,
        phone: formData.phone || profile.phone,
        profilePictureUrl: url,
      });

      setProfile((prev) =>
        prev ? { ...prev, profilePictureUrl: url } : null
      );
      updateUserSession(formData.fullName || profile.fullName, url);
      setSuccess("Profile picture updated successfully.");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to save profile picture.";
      setError(msg);
    }
  };

  const handleCancel = () => {
    if (profile) {
      setFormData({
        fullName: profile.fullName || "",
        phone: profile.phone || "",
        age: profile.age ?? "",
        gender: profile.gender || "",
        address: profile.address || "",
        medicalHistory: profile.medicalHistory || "",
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

    try {
      setSaving(true);
      setError(null);
      setSuccess(null);

      const parsedAge = formData.age ? Number(formData.age) : undefined;

      const payload = {
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        age: parsedAge,
        gender: formData.gender.trim() || undefined,
        address: formData.address.trim() || undefined,
        medicalHistory: formData.medicalHistory.trim() || undefined,
      };

      let updatedData: PatientProfile;

      if (!profileExists) {
        const res = await apiClient.post("/patients/me", payload);
        updatedData = res.data.data;
        setProfileExists(true);
      } else {
        updatedData = await updateMyPatientProfile(payload);
      }

      setProfile(updatedData);
      updateUserSession(updatedData.fullName, updatedData.profilePictureUrl);
      setIsEditing(false);
      setSuccess("Patient profile saved successfully.");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to save profile. Please verify your details.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const inputClasses =
    "w-full rounded-xl border border-[#D9DDCE] bg-white px-3.5 py-2.5 text-sm text-[#1F3D2E] transition focus:border-[#1F3D2E] focus:outline-none focus:ring-2 focus:ring-[#1F3D2E]/15";

  return (
    <div className="flex min-h-screen bg-[#F8F6F0]">
      <Sidebar
        role="PATIENT"
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:ml-72">
        <Topbar
          title="My Profile"
          subtitle="Manage your personal information, health details, and account security"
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
                Loading your profile...
              </p>
            </div>
          ) : profile ? (
            <div className="w-full space-y-5">
              {/* 1. Profile Header */}
              <ProfileHeaderCard
                fullName={profile.fullName || user?.fullName || "Patient"}
                email={profile.email || user?.email || ""}
                role="PATIENT"
                roleLabel="Patient"
                statusLabel="Active Account"
                statusActive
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
                        Your primary contact details and residential address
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
                          {profile.email || user?.email || "—"}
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
                          Age &amp; Gender
                        </p>
                        <p className="mt-1 font-medium capitalize text-[#1F3D2E]">
                          {profile.age ? `${profile.age} Years` : "Age not specified"}
                          {" · "}
                          {profile.gender || "Gender not specified"}
                        </p>
                      </div>

                      <div className="border-t border-[#F2EFE8] pt-4 sm:col-span-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                          Residential Address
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
                            setFormData({ ...formData, fullName: e.target.value })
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
                          Age
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={120}
                          value={formData.age}
                          onChange={(e) =>
                            setFormData({ ...formData, age: e.target.value })
                          }
                          placeholder="e.g. 32"
                          className={inputClasses}
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                          Gender
                        </label>
                        <select
                          value={formData.gender}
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

                      <div className="sm:col-span-2">
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                          Residential Address
                        </label>
                        <textarea
                          rows={2}
                          value={formData.address}
                          onChange={(e) =>
                            setFormData({ ...formData, address: e.target.value })
                          }
                          placeholder="Full residential postal address"
                          className={inputClasses}
                        />
                      </div>
                    </div>
                  )}
                </section>

                {/* 3. Health & Ayurvedic Profile (Role-Specific) */}
                <section className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEDE6] pb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F7ECE4] text-[#A46A4C]">
                        <HeartPulse size={18} />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-[#1F3D2E]">
                          Health &amp; Wellness Profile
                        </h3>
                        <p className="text-xs text-[#6B7468]">
                          Medical background and Ayurvedic Prakriti constitution
                        </p>
                      </div>
                    </div>

                    <Link
                      to="/patient/dosha-quiz"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DDCE] bg-white px-3.5 py-2 text-xs font-semibold text-[#1F3D2E] transition hover:border-[#1F3D2E] hover:bg-[#EAF0E3]"
                    >
                      <Sparkles size={14} className="text-[#A46A4C]" />
                      <span>
                        {profile.primaryDosha
                          ? "Retake Dosha Quiz"
                          : "Take Dosha Quiz"}
                      </span>
                    </Link>
                  </div>

                  {!isEditing ? (
                    <div className="grid grid-cols-1 gap-x-8 gap-y-5 text-sm sm:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                          Primary Dosha (Prakriti)
                        </p>
                        <p className="mt-1 font-semibold text-[#1F3D2E]">
                          {profile.primaryDosha || "Not assessed yet"}
                        </p>
                        {(profile.vataPercentage !== undefined ||
                          profile.pittaPercentage !== undefined ||
                          profile.kaphaPercentage !== undefined) && (
                          <p className="mt-1 text-xs text-[#6B7468]">
                            Vata {profile.vataPercentage ?? 0}% · Pitta{" "}
                            {profile.pittaPercentage ?? 0}% · Kapha{" "}
                            {profile.kaphaPercentage ?? 0}%
                          </p>
                        )}
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                          Blood Group &amp; Emergency Contact
                        </p>
                        <p className="mt-1 font-medium text-[#1F3D2E]">
                          {profile.bloodGroup || "Blood group not recorded"}
                          {profile.emergencyContact
                            ? ` · ${profile.emergencyContact}`
                            : ""}
                        </p>
                      </div>

                      <div className="border-t border-[#F2EFE8] pt-4 sm:col-span-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                          Medical History &amp; Known Allergies
                        </p>
                        <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#33443B]">
                          {profile.medicalHistory ||
                            "No previous clinical conditions or allergies reported."}
                        </p>
                      </div>

                      {profile.prakritiNotes && (
                        <div className="sm:col-span-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A806F]">
                            Prakriti Notes
                          </p>
                          <p className="mt-1 text-sm leading-relaxed text-[#4D5C4B]">
                            {profile.prakritiNotes}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                          Medical History &amp; Known Allergies
                        </label>
                        <textarea
                          rows={3}
                          value={formData.medicalHistory}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              medicalHistory: e.target.value,
                            })
                          }
                          placeholder="Mention any past surgeries, chronic ailments, medication allergies or health concerns..."
                          className={inputClasses}
                        />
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
              No patient profile record could be retrieved.
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
