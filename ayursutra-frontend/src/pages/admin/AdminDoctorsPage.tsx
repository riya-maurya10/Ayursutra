import { useEffect, useMemo, useState } from "react";
import {
    BadgeCheck,
    BriefcaseMedical,
    Clock,
    Eye,
    Mail,
    Pencil,
    Phone,
    Power,
    PowerOff,
    RefreshCw,
    Search,
    Send,
    Stethoscope,
    UserRound,
    X,
} from "lucide-react";
import apiClient from "../../services/api/client";

import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import InviteStaffModal from "../../components/admin/InviteStaffModal";
import StaffInvitationsTab from "../../components/admin/StaffInvitationsTab";
import StaffPendingVerificationTab from "../../components/admin/StaffPendingVerificationTab";

import { useAuth } from "../../context/AuthContext";

interface ApiResponse<T> {
    success: boolean;
    message: string;
    data: T;
}

interface User {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    role: string;
    enabled: boolean;
}

interface Doctor {
    id: string;
    userId?: string;
    fullName: string;
    email: string;
    phone: string;
    specialization: string;
    qualification: string;
    experienceYears: number;
    licenseNumber: string;
    available: boolean;
    enabled?: boolean;
}

interface DoctorForm {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    specialization: string;
    qualification: string;
    experienceYears: string;
    licenseNumber: string;
    available: boolean;
}

const emptyForm: DoctorForm = {
    fullName: "",
    email: "",
    phone: "",
    password: "",
    specialization: "",
    qualification: "",
    experienceYears: "0",
    licenseNumber: "",
    available: true,
};

export default function AdminDoctorsPage() {
    const { user } = useAuth();

    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [invitationRefreshKey, setInvitationRefreshKey] = useState(0);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [statusUpdating, setStatusUpdating] = useState<string | null>(null);

    const [search, setSearch] = useState("");

    const [showForm, setShowForm] = useState(false);
    const [showView, setShowView] = useState(false);

    const [activeTab, setActiveTab] = useState<"ACTIVE" | "PENDING" | "INVITATIONS">("ACTIVE");
    const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);

    const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
    const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);

    const [form, setForm] = useState<DoctorForm>(emptyForm);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    /* -----------------------------------------
       Fetch Doctors + Users
    ----------------------------------------- */

    const fetchDoctors = async () => {
        try {
            setLoading(true);
            setError("");

            const [doctorResponse, userResponse] = await Promise.all([
                apiClient.get<ApiResponse<Doctor[]>>("/doctors"),
                apiClient.get<ApiResponse<User[]>>("/users"),
            ]);

            const doctorList = doctorResponse.data.data || [];
            const userList = userResponse.data.data || [];

            /*
             * Join doctor profile with User account.
             * User.enabled = login/account status.
             */
            const doctorListWithStatus = doctorList.map((doctor) => {
                const linkedUser = userList.find(
                    (item) => item.id === doctor.userId
                );

                return {
                    ...doctor,
                    enabled: linkedUser?.enabled ?? true,
                };
            });

            setDoctors(doctorListWithStatus);
            setUsers(userList);
        } catch (err: any) {
            setError(
                err?.response?.data?.message ||
                "Failed to load doctors. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDoctors();
    }, []);

    /* -----------------------------------------
       Search
    ----------------------------------------- */

    const filteredDoctors = useMemo(() => {
        const query = search.trim().toLowerCase();

        if (!query) return doctors;

        return doctors.filter((doctor) =>
            [
                doctor.fullName,
                doctor.email,
                doctor.phone,
                doctor.specialization,
                doctor.qualification,
                doctor.licenseNumber,
            ]
                .filter(Boolean)
                .some((value) =>
                    value.toLowerCase().includes(query)
                )
        );
    }, [doctors, search]);

    /* -----------------------------------------
       Form
    ----------------------------------------- */

    const handleChange = (
        field: keyof DoctorForm,
        value: string | boolean
    ) => {
        setForm((prev) => ({
            ...prev,
            [field]: value,
        }));
    };

    const openEditForm = (doctor: Doctor) => {
        setEditingDoctor(doctor);

        setForm({
            fullName: doctor.fullName || "",
            email: doctor.email || "",
            phone: doctor.phone || "",
            password: "",
            specialization: doctor.specialization || "",
            qualification: doctor.qualification || "",
            experienceYears: String(doctor.experienceYears ?? 0),
            licenseNumber: doctor.licenseNumber || "",
            available: doctor.available ?? true,
        });

        setError("");
        setSuccess("");
        setShowForm(true);
    };

    const closeForm = () => {
        if (saving) return;

        setShowForm(false);
        setEditingDoctor(null);
        setForm(emptyForm);
        setError("");
    };

    /* -----------------------------------------
       Validation
    ----------------------------------------- */

    const validateForm = () => {
        if (!form.fullName.trim()) {
            return "Full name is required.";
        }

        if (!form.email.trim()) {
            return "Email is required.";
        }

        if (!form.phone.trim()) {
            return "Phone number is required.";
        }

        if (!editingDoctor && !form.password.trim()) {
            return "Password is required when creating a doctor account.";
        }

        if (!form.specialization.trim()) {
            return "Specialization is required.";
        }

        if (!form.qualification.trim()) {
            return "Qualification is required.";
        }

        if (!form.licenseNumber.trim()) {
            return "License number is required.";
        }

        const experience = Number(form.experienceYears);

        if (Number.isNaN(experience) || experience < 0) {
            return "Experience years must be 0 or greater.";
        }

        return "";
    };

    /* -----------------------------------------
       Add / Edit Doctor
    ----------------------------------------- */

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();

        const validationError = validateForm();

        if (validationError) {
            setError(validationError);
            return;
        }

        try {
            setSaving(true);
            setError("");
            setSuccess("");

            const experienceYears = Number(form.experienceYears);

            /* ---------------------------------
               EDIT DOCTOR
            --------------------------------- */

            if (editingDoctor) {
                const userId = editingDoctor.userId;

                if (!userId) {
                    throw new Error(
                        "Doctor user ID is missing. This doctor cannot be updated."
                    );
                }

                const response = await apiClient.put<ApiResponse<Doctor>>(
                    `/doctors/${editingDoctor.id}`,
                    {
                        userId,
                        fullName: form.fullName.trim(),
                        email: form.email.trim(),
                        phone: form.phone.trim(),
                        specialization: form.specialization.trim(),
                        qualification: form.qualification.trim(),
                        experienceYears,
                        licenseNumber: form.licenseNumber.trim(),
                        available: form.available,
                    }
                );

                const updatedDoctor = response.data.data;

                const linkedUser = users.find(
                    (item) => item.id === userId
                );

                setDoctors((prev) =>
                    prev.map((doctor) =>
                        doctor.id === editingDoctor.id
                            ? {
                                ...updatedDoctor,
                                enabled:
                                    linkedUser?.enabled ??
                                    doctor.enabled ??
                                    true,
                            }
                            : doctor
                    )
                );

                setSuccess("Doctor updated successfully.");

                setTimeout(() => {
                    setShowForm(false);
                    setEditingDoctor(null);
                    setSuccess("");
                }, 700);

            } else {

                /* ---------------------------------
                   STEP 1: CREATE USER ACCOUNT
                --------------------------------- */

                const userResponse = await apiClient.post<ApiResponse<User>>(
                    "/users/register",
                    {
                        fullName: form.fullName.trim(),
                        email: form.email.trim(),
                        phone: form.phone.trim(),
                        password: form.password,
                        role: "DOCTOR",
                    }
                );

                const createdUser = userResponse.data.data;

                if (!createdUser?.id) {
                    throw new Error(
                        "Doctor account was created, but user ID was not returned."
                    );
                }

                /* ---------------------------------
                   STEP 2: CREATE DOCTOR PROFILE
                --------------------------------- */

                const doctorResponse =
                    await apiClient.post<ApiResponse<Doctor>>(
                        "/doctors",
                        {
                            userId: createdUser.id,
                            fullName: createdUser.fullName,
                            email: createdUser.email,
                            phone: createdUser.phone,
                            specialization: form.specialization.trim(),
                            qualification: form.qualification.trim(),
                            experienceYears,
                            licenseNumber: form.licenseNumber.trim(),
                            available: form.available,
                        }
                    );

                const createdDoctor = doctorResponse.data.data;

                setDoctors((prev) => [
                    {
                        ...createdDoctor,
                        enabled: true,
                    },
                    ...prev,
                ]);

                setUsers((prev) => [
                    createdUser,
                    ...prev,
                ]);

                setSuccess(
                    "Doctor account and profile created successfully."
                );

                setTimeout(() => {
                    setShowForm(false);
                    setForm(emptyForm);
                    setSuccess("");
                }, 900);
            }

        } catch (err: any) {
            setError(
                err?.response?.data?.message ||
                err?.message ||
                "Something went wrong. Please try again."
            );
        } finally {
            setSaving(false);
        }
    };

    /* -----------------------------------------
       Activate / Deactivate
    ----------------------------------------- */

    const handleAccountStatus = async (doctor: Doctor) => {
        const userId = doctor.userId;

        if (!userId) {
            setError(
                "Doctor user ID is missing. Account status cannot be changed."
            );
            return;
        }

        const currentlyEnabled = doctor.enabled !== false;

        const action = currentlyEnabled
            ? "deactivate"
            : "activate";

        const confirmed = window.confirm(
            currentlyEnabled
                ? `Are you sure you want to deactivate Dr. ${doctor.fullName}'s account? The doctor will no longer be able to log in.`
                : `Are you sure you want to activate Dr. ${doctor.fullName}'s account?`
        );

        if (!confirmed) return;

        try {
            setStatusUpdating(doctor.id);
            setError("");
            setSuccess("");

            const response = await apiClient.put<ApiResponse<User>>(
                `/users/${userId}/${action}`
            );

            const updatedUser = response.data.data;

            setUsers((prev) =>
                prev.map((item) =>
                    item.id === userId
                        ? {
                            ...item,
                            enabled: updatedUser.enabled,
                        }
                        : item
                )
            );

            setDoctors((prev) =>
                prev.map((item) =>
                    item.id === doctor.id
                        ? {
                            ...item,
                            enabled: updatedUser.enabled,
                        }
                        : item
                )
            );

            if (selectedDoctor?.id === doctor.id) {
                setSelectedDoctor((prev) =>
                    prev
                        ? {
                            ...prev,
                            enabled: updatedUser.enabled,
                        }
                        : prev
                );
            }

            setSuccess(
                updatedUser.enabled
                    ? "Doctor account activated successfully."
                    : "Doctor account deactivated successfully."
            );

            setTimeout(() => {
                setSuccess("");
            }, 2500);

        } catch (err: any) {
            setError(
                err?.response?.data?.message ||
                `Failed to ${action} doctor account. Please try again.`
            );
        } finally {
            setStatusUpdating(null);
        }
    };

    /* -----------------------------------------
       View
    ----------------------------------------- */

    const openView = (doctor: Doctor) => {
        setSelectedDoctor(doctor);
        setShowView(true);
    };

    const closeView = () => {
        setShowView(false);
        setSelectedDoctor(null);
    };

    return (
        <div className="flex min-h-screen bg-[#F8F6F0]">

            <Sidebar
                role={user?.role ?? ""}
                isOpen={false}
                onClose={() => { }}
            />

            <div className="flex min-w-0 flex-1 flex-col lg:ml-72">

                <Topbar
                    title="Doctors"
                    userName={user?.fullName}
                    role={user?.role}
                    userEmail={user?.email}
                    onMenuClick={() => { }}
                />

                <main className="flex-1 p-4 md:p-6">

                    {/* Header */}

                    <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">

                        <div>
                            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
                                Medical Staff
                            </p>

                            <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
                                Doctors
                            </h1>

                            <p className="mt-2 text-sm font-normal leading-relaxed text-[#6B7468]">
                                Manage doctor accounts and professional profiles.
                            </p>
                        </div>

                        <div className="flex items-center gap-3">

                            <button
                                type="button"
                                onClick={() => setIsInviteModalOpen(true)}
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-[#294C3A]"
                            >
                                <Send size={15} />
                                Invite Doctor
                            </button>

                        </div>
                    </div>

                    {/* Alerts */}

                    {error && (
                        <div className="mb-4 flex items-center justify-between rounded-xl border border-[#EBD8D8] bg-[#FAEEEE] px-4 py-2.5 text-sm text-[#9A5145]">
                            <span>{error}</span>

                            <button
                                type="button"
                                onClick={() => setError("")}
                                className="ml-4 rounded-lg p-1 transition hover:bg-[#F3DFDF]"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    )}

                    {success && (
                        <div className="mb-4 rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] px-4 py-2.5 text-sm text-[#34765E]">
                            {success}
                        </div>
                    )}

                    {/* Navigation Tabs */}
                    <div className="mb-4 inline-flex flex-wrap items-center gap-1 rounded-2xl border border-[#E7E1D5] bg-white p-1 shadow-xs">
                        <button
                            type="button"
                            onClick={() => setActiveTab("ACTIVE")}
                            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm transition ${
                                activeTab === "ACTIVE"
                                    ? "bg-[#E8EFE5] font-semibold text-[#1F3D2E]"
                                    : "font-medium text-[#68756B] hover:bg-[#F8F6F0] hover:text-[#1F3D2E]"
                            }`}
                        >
                            <Stethoscope size={15} />
                            <span>Active Doctors</span>
                            <span
                                className={`rounded-full px-2 py-0.5 text-xs ${
                                    activeTab === "ACTIVE"
                                        ? "bg-[#1F3D2E]/10 text-[#1F3D2E]"
                                        : "bg-[#F2F1EC] text-[#68756B]"
                                }`}
                            >
                                {doctors.length}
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
                            <Clock size={15} />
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
                            <Send size={15} />
                            <span>Invitations</span>
                        </button>
                    </div>

                    {activeTab === "PENDING" && (
                        <StaffPendingVerificationTab
                            role="DOCTOR"
                            onRefreshParent={() => {
                                fetchDoctors();
                                setInvitationRefreshKey((k) => k + 1);
                            }}
                        />
                    )}

                    {activeTab === "INVITATIONS" && (
                        <StaffInvitationsTab
                            role="DOCTOR"
                            refreshTrigger={invitationRefreshKey}
                            onOpenInviteModal={() => setIsInviteModalOpen(true)}
                        />
                    )}

                    {activeTab === "ACTIVE" && (
                        <>
                    {/* Search */}

                    <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-[#E7E1D5] bg-white px-4 py-3 shadow-xs md:flex-row md:items-center md:justify-between">

                        <div className="relative w-full md:max-w-md">

                            <Search
                                size={16}
                                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A948C]"
                            />

                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search doctors by name, email, phone, or specialization..."
                                className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] py-2 pl-10 pr-4 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#9AA39C] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
                            />

                        </div>

                        <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#E7E1D5] bg-[#FAF8F2] px-3 py-1 text-xs text-[#6F7568]">
                            Showing{" "}
                            <span className="font-semibold text-[#1F3D2E]">
                                {filteredDoctors.length}
                            </span>{" "}
                            of{" "}
                            <span className="font-semibold text-[#1F3D2E]">
                                {doctors.length}
                            </span>{" "}
                            doctors
                        </div>

                    </div>

                    {/* Desktop Table */}

                    <div className="hidden overflow-hidden rounded-2xl border border-[#E7E1D5] bg-white shadow-xs md:block">

                        <div className="w-full">

                            <table className="w-full table-auto border-collapse">

                                <thead className="border-b border-[#EAE5DA] bg-[#FAF8F2]">

                                    <tr>

                                        <th className="py-3 pl-4 pr-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                                            Doctor
                                        </th>

                                        <th className="px-2.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                                            Contact
                                        </th>

                                        <th className="px-2.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                                            Specialization
                                        </th>

                                        <th className="px-2.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                                            Experience
                                        </th>

                                        <th className="px-2.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                                            Availability
                                        </th>

                                        <th className="px-2.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                                            Verification
                                        </th>

                                        <th className="px-2.5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                                            Account
                                        </th>

                                        <th className="py-3 pl-2.5 pr-4 text-right text-[11px] font-semibold uppercase tracking-wider text-[#7B8068]">
                                            Actions
                                        </th>

                                    </tr>

                                </thead>

                                <tbody className="divide-y divide-[#EFECE4]">

                                    {loading ? (

                                        <tr>
                                            <td
                                                colSpan={8}
                                                className="px-6 py-10 text-center text-sm text-[#7A847D]"
                                            >
                                                Loading doctors...
                                            </td>
                                        </tr>

                                    ) : filteredDoctors.length === 0 ? (

                                        <tr>

                                            <td
                                                colSpan={8}
                                                className="px-6 py-10 text-center"
                                            >

                                                <Stethoscope
                                                    size={30}
                                                    className="mx-auto mb-2.5 text-[#AAB3AA]"
                                                />

                                                <p className="text-sm font-medium text-[#48564D]">
                                                    No doctors found
                                                </p>

                                                <p className="mt-1 text-xs text-[#89938B]">
                                                    Try changing your search or invite a new doctor.
                                                </p>

                                            </td>

                                        </tr>

                                    ) : (

                                        filteredDoctors.map((doctor) => (

                                            <tr
                                                key={doctor.id}
                                                className="transition-colors even:bg-[#FCFBF8]/60 hover:bg-[#F3F7F1]"
                                            >

                                                {/* Doctor */}

                                                <td className="py-3 pl-4 pr-2.5">

                                                    <div className="flex min-w-0 items-center gap-2.5">

                                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]">
                                                            <Stethoscope size={16} />
                                                        </div>

                                                        <div className="min-w-0">

                                                            <p className="truncate text-sm font-semibold text-[#1F3D2E]">
                                                                Dr. {doctor.fullName}
                                                            </p>

                                                            <p
                                                                title={doctor.qualification}
                                                                className="truncate text-xs text-[#7E8880]"
                                                            >
                                                                {doctor.qualification}
                                                            </p>

                                                        </div>

                                                    </div>

                                                </td>

                                                {/* Contact */}

                                                <td className="px-2.5 py-3">

                                                    <div className="min-w-0 space-y-0.5 text-xs">

                                                        <div
                                                            title={doctor.email}
                                                            className="flex min-w-0 items-center gap-1.5 text-[#4E5B52]"
                                                        >
                                                            <Mail size={13} className="shrink-0 text-[#8A948C]" />
                                                            <span className="max-w-[165px] truncate xl:max-w-[210px]">
                                                                {doctor.email}
                                                            </span>
                                                        </div>

                                                        <div className="flex items-center gap-1.5 whitespace-nowrap text-[#6B766E]">
                                                            <Phone size={13} className="shrink-0 text-[#8A948C]" />
                                                            <span>{doctor.phone}</span>
                                                        </div>

                                                    </div>

                                                </td>

                                                {/* Specialization */}

                                                <td className="px-2.5 py-3">

                                                    <span
                                                        title={doctor.specialization}
                                                        className="inline-block max-w-[140px] truncate rounded-lg border border-[#E9DCC8]/90 bg-[#F5EFE5] px-2.5 py-1 text-xs font-medium text-[#936B43]"
                                                    >
                                                        {doctor.specialization}
                                                    </span>

                                                </td>

                                                {/* Experience */}

                                                <td className="whitespace-nowrap px-2.5 py-3 text-xs font-medium text-[#4F5D54]">

                                                    {doctor.experienceYears}{" "}
                                                    {doctor.experienceYears === 1
                                                        ? "year"
                                                        : "years"}

                                                </td>

                                                {/* Availability */}

                                                <td className="whitespace-nowrap px-2.5 py-3">

                                                    {doctor.available ? (

                                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFE4D9] bg-[#EAF3EF] px-2.5 py-1 text-[11px] font-semibold text-[#34765E]">

                                                            <span className="h-1.5 w-1.5 rounded-full bg-[#34765E]" />

                                                            Available

                                                        </span>

                                                    ) : (

                                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E5DF] bg-[#F3F4F0] px-2.5 py-1 text-[11px] font-semibold text-[#6E7770]">

                                                            <span className="h-1.5 w-1.5 rounded-full bg-[#8D968E]" />

                                                            Unavailable

                                                        </span>

                                                    )}

                                                </td>

                                                {/* Verification Status */}

                                                <td className="whitespace-nowrap px-2.5 py-3">
                                                    <span className="inline-flex items-center gap-1 rounded-full border border-[#D5E1F0] bg-[#EEF3FA] px-2.5 py-1 text-[11px] font-semibold text-[#365F91]">
                                                        <BadgeCheck size={13} className="text-[#365F91]" />
                                                        Approved
                                                    </span>
                                                </td>

                                                {/* Account Status */}

                                                <td className="whitespace-nowrap px-2.5 py-3">

                                                    {doctor.enabled !== false ? (

                                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#CFE4D9] bg-[#EAF3EF] px-2.5 py-1 text-[11px] font-semibold text-[#34765E]">

                                                            <span className="h-1.5 w-1.5 rounded-full bg-[#34765E]" />

                                                            Active

                                                        </span>

                                                    ) : (

                                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EBD8D8] bg-[#FAEEEE] px-2.5 py-1 text-[11px] font-semibold text-[#9A5145]">

                                                            <span className="h-1.5 w-1.5 rounded-full bg-[#B25E53]" />

                                                            Inactive

                                                        </span>

                                                    )}

                                                </td>

                                                {/* Actions */}

                                                <td className="whitespace-nowrap py-3 pl-2.5 pr-4">

                                                    <div className="flex items-center justify-end gap-1">

                                                        <button
                                                            type="button"
                                                            onClick={() => openView(doctor)}
                                                            title="View"
                                                            className="rounded-lg p-1.5 text-[#557060] transition hover:bg-[#E8EFE5] hover:text-[#1F3D2E]"
                                                        >
                                                            <Eye size={16} />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => openEditForm(doctor)}
                                                            title="Edit"
                                                            className="rounded-lg p-1.5 text-[#557060] transition hover:bg-[#E8EFE5] hover:text-[#1F3D2E]"
                                                        >
                                                            <Pencil size={16} />
                                                        </button>

                                                        {doctor.enabled !== false ? (

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleAccountStatus(doctor)
                                                                }
                                                                disabled={
                                                                    statusUpdating === doctor.id
                                                                }
                                                                title="Deactivate"
                                                                className="rounded-lg p-1.5 text-[#9A5145] transition hover:bg-[#FAEEEE] hover:text-[#863B30] disabled:opacity-50"
                                                            >
                                                                {statusUpdating === doctor.id ? (
                                                                    <RefreshCw
                                                                        size={16}
                                                                        className="animate-spin"
                                                                    />
                                                                ) : (
                                                                    <PowerOff size={16} />
                                                                )}
                                                            </button>

                                                        ) : (

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleAccountStatus(doctor)
                                                                }
                                                                disabled={
                                                                    statusUpdating === doctor.id
                                                                }
                                                                title="Activate"
                                                                className="rounded-lg p-1.5 text-[#34765E] transition hover:bg-[#EAF3EF] hover:text-[#1F3D2E] disabled:opacity-50"
                                                            >
                                                                {statusUpdating === doctor.id ? (
                                                                    <RefreshCw
                                                                        size={16}
                                                                        className="animate-spin"
                                                                    />
                                                                ) : (
                                                                    <Power size={16} />
                                                                )}
                                                            </button>

                                                        )}

                                                    </div>

                                                </td>

                                            </tr>

                                        ))

                                    )}

                                </tbody>

                            </table>

                        </div>

                    </div>

                    {/* Mobile Cards */}

                    <div className="space-y-3 md:hidden">

                        {loading ? (

                            <div className="rounded-2xl border border-[#E7E1D5] bg-white p-6 text-center text-sm text-[#7A847D] shadow-xs">
                                Loading doctors...
                            </div>

                        ) : filteredDoctors.length === 0 ? (

                            <div className="rounded-2xl border border-[#E7E1D5] bg-white p-6 text-center shadow-xs">

                                <Stethoscope
                                    size={30}
                                    className="mx-auto mb-2.5 text-[#AAB3AA]"
                                />

                                <p className="text-sm font-medium text-[#48564D]">
                                    No doctors found
                                </p>

                            </div>

                        ) : (

                            filteredDoctors.map((doctor) => (

                                <div
                                    key={doctor.id}
                                    className="rounded-2xl border border-[#E7E1D5] bg-white p-4 shadow-xs transition hover:border-[#C8DCCB]"
                                >

                                    <div className="flex items-start justify-between gap-3">

                                        <div className="flex min-w-0 items-center gap-3">

                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]">
                                                <Stethoscope size={18} />
                                            </div>

                                            <div className="min-w-0">

                                                <p className="truncate font-semibold text-[#1F3D2E]">
                                                    Dr. {doctor.fullName}
                                                </p>

                                                <span className="mt-1 inline-block max-w-full truncate rounded-md border border-[#E9DCC8]/90 bg-[#F5EFE5] px-2 py-0.5 text-[11px] font-medium text-[#936B43]">
                                                    {doctor.specialization}
                                                </span>

                                            </div>

                                        </div>

                                        {doctor.enabled !== false ? (

                                            <span className="shrink-0 rounded-full border border-[#CFE4D9] bg-[#EAF3EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#34765E]">
                                                Active
                                            </span>

                                        ) : (

                                            <span className="shrink-0 rounded-full border border-[#EBD8D8] bg-[#FAEEEE] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A5145]">
                                                Inactive
                                            </span>

                                        )}

                                    </div>

                                    <div className="mt-3 space-y-1.5 text-xs text-[#536057]">

                                        <div className="flex min-w-0 items-center gap-2">
                                            <Mail size={13} className="shrink-0 text-[#8A948C]" />
                                            <span className="truncate">{doctor.email}</span>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <Phone size={13} className="shrink-0 text-[#8A948C]" />
                                            <span>{doctor.phone}</span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3 pt-1">
                                            <div className="flex items-center gap-1.5">
                                                <BriefcaseMedical size={13} className="shrink-0 text-[#936B43]" />
                                                <span>
                                                    {doctor.experienceYears}{" "}
                                                    {doctor.experienceYears === 1
                                                        ? "year"
                                                        : "years"}{" "}
                                                    experience
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <BadgeCheck size={13} className="shrink-0 text-[#365F91]" />
                                                <span>
                                                    {doctor.available
                                                        ? "Available"
                                                        : "Unavailable"}
                                                </span>
                                            </div>
                                        </div>

                                    </div>

                                    <div className="mt-3 flex justify-end gap-1.5 border-t border-[#EFECE4] pt-3">

                                        <button
                                            type="button"
                                            onClick={() => openView(doctor)}
                                            title="View"
                                            className="rounded-lg p-1.5 text-[#557060] transition hover:bg-[#E8EFE5] hover:text-[#1F3D2E]"
                                        >
                                            <Eye size={16} />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => openEditForm(doctor)}
                                            title="Edit"
                                            className="rounded-lg p-1.5 text-[#557060] transition hover:bg-[#E8EFE5] hover:text-[#1F3D2E]"
                                        >
                                            <Pencil size={16} />
                                        </button>

                                        {doctor.enabled !== false ? (

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleAccountStatus(doctor)
                                                }
                                                disabled={
                                                    statusUpdating === doctor.id
                                                }
                                                title="Deactivate"
                                                className="rounded-lg p-1.5 text-[#9A5145] transition hover:bg-[#FAEEEE] disabled:opacity-50"
                                            >
                                                {statusUpdating === doctor.id ? (
                                                    <RefreshCw
                                                        size={16}
                                                        className="animate-spin"
                                                    />
                                                ) : (
                                                    <PowerOff size={16} />
                                                )}
                                            </button>

                                        ) : (

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleAccountStatus(doctor)
                                                }
                                                disabled={
                                                    statusUpdating === doctor.id
                                                }
                                                title="Activate"
                                                className="rounded-lg p-1.5 text-[#34765E] transition hover:bg-[#EAF3EF] disabled:opacity-50"
                                            >
                                                {statusUpdating === doctor.id ? (
                                                    <RefreshCw
                                                        size={16}
                                                        className="animate-spin"
                                                    />
                                                ) : (
                                                    <Power size={16} />
                                                )}
                                            </button>

                                        )}

                                    </div>

                                </div>

                            ))

                        )}

                    </div>

                    </>
                    )}

                </main>

            </div>

            {/* -----------------------------------------
                ADD / EDIT MODAL
            ----------------------------------------- */}

            {showForm && (

                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">

                    <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-[#E7E1D5] bg-white shadow-2xl">

                        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EEE9DF] bg-[#FAF8F2] px-6 py-4">

                            <div>

                                <h2 className="font-serif text-2xl font-medium text-[#1F3D2E]">
                                    {editingDoctor
                                        ? "Edit Doctor"
                                        : "Add Doctor"}
                                </h2>

                                <p className="mt-0.5 text-sm text-[#6F7568]">
                                    {editingDoctor
                                        ? "Update the doctor's professional information."
                                        : "Create a doctor login account and professional profile."}
                                </p>

                            </div>

                            <button
                                type="button"
                                onClick={closeForm}
                                disabled={saving}
                                className="rounded-xl p-2 text-[#69756D] transition hover:bg-[#EFECE3]"
                            >
                                <X size={20} />
                            </button>

                        </div>

                        <form
                            onSubmit={handleSubmit}
                            className="p-6"
                        >

                            {error && (
                                <div className="mb-5 rounded-xl border border-[#EBD8D8] bg-[#FAEEEE] px-4 py-2.5 text-sm text-[#9A5145]">
                                    {error}
                                </div>
                            )}

                            {success && (
                                <div className="mb-5 rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] px-4 py-2.5 text-sm text-[#34765E]">
                                    {success}
                                </div>
                            )}

                            {/* Account */}

                            <div className="mb-6">

                                <div className="mb-3.5 flex items-center gap-2">

                                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF3EF] text-[#34765E]">
                                        <UserRound size={15} />
                                    </div>

                                    <h3 className="text-sm font-semibold uppercase tracking-wide text-[#1F3D2E]">
                                        Account Information
                                    </h3>

                                </div>

                                <div className="grid gap-4 md:grid-cols-2">

                                    <FormInput
                                        label="Full Name"
                                        value={form.fullName}
                                        onChange={(value) =>
                                            handleChange("fullName", value)
                                        }
                                        placeholder="Enter doctor's full name"
                                        required
                                    />

                                    <FormInput
                                        label="Email"
                                        type="email"
                                        value={form.email}
                                        onChange={(value) =>
                                            handleChange("email", value)
                                        }
                                        placeholder="doctor@example.com"
                                        required
                                    />

                                    <FormInput
                                        label="Phone"
                                        value={form.phone}
                                        onChange={(value) =>
                                            handleChange("phone", value)
                                        }
                                        placeholder="Enter phone number"
                                        required
                                    />

                                    {!editingDoctor && (

                                        <FormInput
                                            label="Initial Password"
                                            type="password"
                                            value={form.password}
                                            onChange={(value) =>
                                                handleChange("password", value)
                                            }
                                            placeholder="Create login password"
                                            required
                                        />

                                    )}

                                </div>

                            </div>

                            {/* Professional */}

                            <div className="mb-6">

                                <div className="mb-3.5 flex items-center gap-2">

                                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF3FA] text-[#365F91]">
                                        <BadgeCheck size={15} />
                                    </div>

                                    <h3 className="text-sm font-semibold uppercase tracking-wide text-[#1F3D2E]">
                                        Professional Information
                                    </h3>

                                </div>

                                <div className="grid gap-4 md:grid-cols-2">

                                    <FormInput
                                        label="Specialization"
                                        value={form.specialization}
                                        onChange={(value) =>
                                            handleChange(
                                                "specialization",
                                                value
                                            )
                                        }
                                        placeholder="e.g. Panchakarma"
                                        required
                                    />

                                    <FormInput
                                        label="Qualification"
                                        value={form.qualification}
                                        onChange={(value) =>
                                            handleChange(
                                                "qualification",
                                                value
                                            )
                                        }
                                        placeholder="e.g. BAMS, MD"
                                        required
                                    />

                                    <FormInput
                                        label="Experience Years"
                                        type="number"
                                        min="0"
                                        value={form.experienceYears}
                                        onChange={(value) =>
                                            handleChange(
                                                "experienceYears",
                                                value
                                            )
                                        }
                                        placeholder="0"
                                        required
                                    />

                                    <FormInput
                                        label="License Number"
                                        value={form.licenseNumber}
                                        onChange={(value) =>
                                            handleChange(
                                                "licenseNumber",
                                                value
                                            )
                                        }
                                        placeholder="Enter medical license number"
                                        required
                                    />

                                </div>

                                <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border border-[#E7E1D5] bg-[#FAF8F2] px-4 py-3">

                                    <input
                                        type="checkbox"
                                        checked={form.available}
                                        onChange={(e) =>
                                            handleChange(
                                                "available",
                                                e.target.checked
                                            )
                                        }
                                        className="h-4 w-4 accent-[#1F3D2E]"
                                    />

                                    <div>

                                        <p className="text-sm font-medium text-[#1F3D2E]">
                                            Doctor is available
                                        </p>

                                        <p className="text-xs text-[#6F7568]">
                                            Mark whether the doctor is currently available for appointments.
                                        </p>

                                    </div>

                                </label>

                            </div>

                            {/* Buttons */}

                            <div className="flex flex-col-reverse gap-3 border-t border-[#EEE9DF] pt-4 sm:flex-row sm:justify-end">

                                <button
                                    type="button"
                                    onClick={closeForm}
                                    disabled={saving}
                                    className="rounded-xl border border-[#DED9CE] bg-white px-5 py-2 text-sm font-medium text-[#4D5A52] transition hover:bg-[#F8F6F0] disabled:opacity-60"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#294C3A] disabled:cursor-not-allowed disabled:opacity-60"
                                >

                                    {saving && (
                                        <RefreshCw
                                            size={16}
                                            className="animate-spin"
                                        />
                                    )}

                                    {saving
                                        ? "Saving..."
                                        : editingDoctor
                                            ? "Update Doctor"
                                            : "Create Doctor"}

                                </button>

                            </div>

                        </form>

                    </div>

                </div>

            )}

            {/* -----------------------------------------
                VIEW MODAL
            ----------------------------------------- */}

            {showView && selectedDoctor && (

                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">

                    <div className="w-full max-w-2xl overflow-hidden rounded-3xl border border-[#E7E1D5] bg-white shadow-2xl">

                        <div className="flex items-center justify-between border-b border-[#EEE9DF] bg-[#FAF8F2] px-6 py-4">

                            <div className="flex items-center gap-3">

                                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]">
                                    <Stethoscope size={20} />
                                </div>

                                <div>

                                    <h2 className="font-serif text-2xl font-medium text-[#1F3D2E]">
                                        Dr. {selectedDoctor.fullName}
                                    </h2>

                                    <p className="text-xs font-medium text-[#6F7568]">
                                        Doctor Profile
                                    </p>

                                </div>

                            </div>

                            <button
                                type="button"
                                onClick={closeView}
                                className="rounded-xl p-2 text-[#69756D] transition hover:bg-[#EFECE3]"
                            >
                                <X size={20} />
                            </button>

                        </div>

                        <div className="grid gap-4 p-6 md:grid-cols-2">

                            <DetailItem
                                label="Email"
                                value={selectedDoctor.email}
                                icon={<Mail size={16} />}
                            />

                            <DetailItem
                                label="Phone"
                                value={selectedDoctor.phone}
                                icon={<Phone size={16} />}
                            />

                            <DetailItem
                                label="Specialization"
                                value={selectedDoctor.specialization}
                                icon={<BriefcaseMedical size={16} />}
                            />

                            <DetailItem
                                label="Qualification"
                                value={selectedDoctor.qualification}
                                icon={<BadgeCheck size={16} />}
                            />

                            <DetailItem
                                label="Experience"
                                value={`${selectedDoctor.experienceYears} ${
                                    selectedDoctor.experienceYears === 1
                                        ? "year"
                                        : "years"
                                }`}
                                icon={<BriefcaseMedical size={16} />}
                            />

                            <DetailItem
                                label="License Number"
                                value={selectedDoctor.licenseNumber}
                                icon={<BadgeCheck size={16} />}
                            />

                            <DetailItem
                                label="Availability"
                                value={
                                    selectedDoctor.available
                                        ? "Currently Available"
                                        : "Currently Unavailable"
                                }
                                icon={<BadgeCheck size={16} />}
                            />

                            <DetailItem
                                label="Account Status"
                                value={
                                    selectedDoctor.enabled !== false
                                        ? "Active"
                                        : "Inactive"
                                }
                                icon={
                                    selectedDoctor.enabled !== false
                                        ? <Power size={16} />
                                        : <PowerOff size={16} />
                                }
                            />

                            <DetailItem
                                label="Doctor ID"
                                value={selectedDoctor.id}
                                icon={<UserRound size={16} />}
                            />

                        </div>

                        <div className="flex items-center justify-between border-t border-[#EEE9DF] bg-[#FAF8F2] px-6 py-4">

                            <button
                                type="button"
                                onClick={() =>
                                    handleAccountStatus(selectedDoctor)
                                }
                                disabled={
                                    statusUpdating === selectedDoctor.id
                                }
                                className={
                                    selectedDoctor.enabled !== false
                                        ? "inline-flex items-center gap-2 rounded-xl border border-[#EBD8D8] bg-[#FAEEEE] px-4 py-2 text-sm font-medium text-[#9A5145] transition hover:bg-[#F4DFDF] disabled:opacity-50"
                                        : "inline-flex items-center gap-2 rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] px-4 py-2 text-sm font-medium text-[#34765E] transition hover:bg-[#DCECE3] disabled:opacity-50"
                                }
                            >

                                {statusUpdating === selectedDoctor.id ? (
                                    <RefreshCw
                                        size={15}
                                        className="animate-spin"
                                    />
                                ) : selectedDoctor.enabled !== false ? (
                                    <PowerOff size={15} />
                                ) : (
                                    <Power size={15} />
                                )}

                                {selectedDoctor.enabled !== false
                                    ? "Deactivate Account"
                                    : "Activate Account"}

                            </button>

                            <button
                                type="button"
                                onClick={closeView}
                                className="rounded-xl bg-[#1F3D2E] px-5 py-2 text-sm font-medium text-white transition hover:bg-[#294C3A]"
                            >
                                Close
                            </button>

                        </div>

                    </div>

                </div>

            )}

            <InviteStaffModal
                isOpen={isInviteModalOpen}
                onClose={() => setIsInviteModalOpen(false)}
                role="DOCTOR"
                onSuccess={() => {
                    fetchDoctors();
                    setInvitationRefreshKey((k) => k + 1);
                }}
            />

        </div>
    );
}

/* -----------------------------------------
   Form Input
----------------------------------------- */

interface FormInputProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    type?: string;
    min?: string;
    required?: boolean;
}

function FormInput({
    label,
    value,
    onChange,
    placeholder,
    type = "text",
    min,
    required,
}: FormInputProps) {
    return (
        <div>

            <label className="mb-1.5 block text-sm font-medium text-[#35443A]">
                {label}

                {required && (
                    <span className="ml-1 text-red-500">*</span>
                )}
            </label>

            <input
                type={type}
                min={min}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                required={required}
                className="w-full rounded-xl border border-[#DED9CE] bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#A0A8A1] focus:border-[#8EAF95] focus:ring-2 focus:ring-[#8EAF95]/20"
            />

        </div>
    );
}

/* -----------------------------------------
   Detail Item
----------------------------------------- */

interface DetailItemProps {
    label: string;
    value: string;
    icon: React.ReactNode;
}

function DetailItem({
    label,
    value,
    icon,
}: DetailItemProps) {
    return (
        <div className="rounded-xl border border-[#E7E1D5] bg-[#FAF9F6] p-3.5">

            <div className="mb-1.5 flex items-center gap-2 text-[#7B8068]">
                {icon}

                <span className="text-[11px] font-semibold uppercase tracking-wide">
                    {label}
                </span>
            </div>

            <p className="break-words text-sm font-medium text-[#1F3D2E]">
                {value}
            </p>

        </div>
    );
}