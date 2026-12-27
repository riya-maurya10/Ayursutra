import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  HeartPulse,
  UserCheck,
  UserPlus,
} from "lucide-react";

import { register } from "../../services/auth/authService";
import { createPatient } from "../../services/doctor/doctorService";

function ReceptionistRegisterPatientPage() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    age: "",
    gender: "",
    address: "",
    medicalHistory: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (
    event: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      // -------------------------------------------------------
      // STEP 1: Create User account with PATIENT role
      // -------------------------------------------------------
      const user = await register({
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
      });

      // -------------------------------------------------------
      // STEP 2: Create Patient profile using returned user ID
      // -------------------------------------------------------
      await createPatient({
        userId: user.id,
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        age: Number(formData.age),
        gender: formData.gender,
        address: formData.address.trim(),
        medicalHistory: formData.medicalHistory.trim(),
      });

      setSuccess("Patient registered successfully.");

      setTimeout(() => {
        navigate("/receptionist/patients");
      }, 1000);
    } catch (err: any) {
      console.error("Patient registration failed:", err);

      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Unable to register patient. Please try again.";

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const labelClassName =
    "mb-1.5 block text-[13px] font-medium text-[#374338]";
  const inputClassName =
    "h-10 w-full rounded-xl border border-[#DCD9CD] bg-[#FCFBF7] px-3.5 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#6B8771] focus:bg-white focus:ring-2 focus:ring-[#6B8771]/20";
  const textareaClassName =
    "w-full resize-none rounded-xl border border-[#DCD9CD] bg-[#FCFBF7] px-3.5 py-2.5 text-sm leading-relaxed text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#6B8771] focus:bg-white focus:ring-2 focus:ring-[#6B8771]/20";

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
            PATIENT MANAGEMENT
          </p>

          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[28px]">
            Register New Patient
          </h1>

          <p className="mt-1 text-xs text-[#6B7468] sm:text-[13px]">
            Create the patient's account and healthcare profile.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/receptionist/patients")}
          className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl border border-[#C8DCCB] bg-white px-3.5 py-2 text-xs font-medium text-[#1F3D2E] shadow-2xs transition hover:border-[#8EAF95] hover:bg-[#EAF3EF]/60 cursor-pointer"
        >
          <ArrowLeft size={14} />
          Back to Patients
        </button>
      </div>

      {/* Success */}
      {success && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#BFE0CE] bg-[#EAF3EF] px-4 py-3 text-xs font-medium text-[#286349] shadow-2xs sm:text-sm">
          <CheckCircle2 size={16} className="shrink-0 text-[#34765E]" />
          <span>{success}</span>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-[#E6C7C1] bg-[#FDF0ED] px-4 py-3 text-xs font-medium text-[#914D43] shadow-2xs sm:text-sm">
          <AlertCircle size={16} className="shrink-0 text-[#B45346]" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Account Information */}
        <section className="rounded-2xl border border-[#D7E1D1] bg-[#FFFEFC] p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center gap-3 border-b border-[#ECEFE6] pb-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D5E1F0] bg-[#EEF3FA] text-[#365F91]">
              <UserCheck size={18} />
            </div>

            <div>
              <h2 className="text-base font-semibold tracking-tight text-[#1F3D2E]">
                Account Information
              </h2>

              <p className="mt-0.5 text-xs text-[#6B7468]">
                These details will be used for the patient's login account.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Full Name */}
            <div>
              <label
                htmlFor="fullName"
                className={labelClassName}
              >
                Full Name <span className="text-[#B45346]">*</span>
              </label>

              <input
                id="fullName"
                name="fullName"
                type="text"
                value={formData.fullName}
                onChange={handleChange}
                required
                placeholder="Enter full name"
                className={inputClassName}
              />
            </div>

            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className={labelClassName}
              >
                Email <span className="text-[#B45346]">*</span>
              </label>

              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="Enter email address"
                className={inputClassName}
              />
            </div>

            {/* Phone */}
            <div>
              <label
                htmlFor="phone"
                className={labelClassName}
              >
                Phone <span className="text-[#B45346]">*</span>
              </label>

              <input
                id="phone"
                name="phone"
                type="tel"
                value={formData.phone}
                onChange={handleChange}
                required
                placeholder="Enter phone number"
                className={inputClassName}
              />
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className={labelClassName}
              >
                Password <span className="text-[#B45346]">*</span>
              </label>

              <input
                id="password"
                name="password"
                type="password"
                value={formData.password}
                onChange={handleChange}
                required
                placeholder="Create login password"
                className={inputClassName}
              />
            </div>
          </div>
        </section>

        {/* Patient Information */}
        <section className="rounded-2xl border border-[#D7E1D1] bg-[#FFFEFC] p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center gap-3 border-b border-[#ECEFE6] pb-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E9DCC8] bg-[#F5EFE5] text-[#A46A4C]">
              <HeartPulse size={18} />
            </div>

            <div>
              <h2 className="text-base font-semibold tracking-tight text-[#1F3D2E]">
                Patient Information
              </h2>

              <p className="mt-0.5 text-xs text-[#6B7468]">
                Add the patient's basic healthcare profile information.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {/* Age */}
            <div>
              <label
                htmlFor="age"
                className={labelClassName}
              >
                Age <span className="text-[#B45346]">*</span>
              </label>

              <input
                id="age"
                name="age"
                type="number"
                min="1"
                value={formData.age}
                onChange={handleChange}
                required
                placeholder="Enter age"
                className={inputClassName}
              />
            </div>

            {/* Gender */}
            <div>
              <label
                htmlFor="gender"
                className={labelClassName}
              >
                Gender <span className="text-[#B45346]">*</span>
              </label>

              <select
                id="gender"
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                required
                className={inputClassName}
              >
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {/* Address */}
            <div className="md:col-span-2">
              <label
                htmlFor="address"
                className={labelClassName}
              >
                Address
              </label>

              <textarea
                id="address"
                name="address"
                value={formData.address}
                onChange={handleChange}
                rows={2}
                placeholder="Enter patient's address"
                className={textareaClassName}
              />
            </div>

            {/* Medical History */}
            <div className="rounded-xl border border-[#E2DFD3] bg-[#F8F6F0] p-3.5 sm:p-4 md:col-span-2">
              <label
                htmlFor="medicalHistory"
                className={labelClassName}
              >
                Medical History
              </label>

              <textarea
                id="medicalHistory"
                name="medicalHistory"
                value={formData.medicalHistory}
                onChange={handleChange}
                rows={3}
                placeholder="Enter relevant medical history, conditions, allergies, previous treatments, etc."
                className={`${textareaClassName} bg-white`}
              />
            </div>
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={() => navigate("/receptionist/patients")}
            disabled={loading}
            className="rounded-xl border border-[#D4DCCE] bg-white px-5 py-2.5 text-sm font-medium text-[#374338] shadow-2xs transition hover:border-[#B6C5B0] hover:bg-[#F5F7F2] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#294C3A] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            <UserPlus size={16} />

            {loading ? "Registering Patient..." : "Register Patient"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default ReceptionistRegisterPatientPage;