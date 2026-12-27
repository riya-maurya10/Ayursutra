import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Calendar as CalendarIcon,
  List as ListIcon,
  Plus,
  Clock,
  CheckCircle2,
  AlertCircle,
  CalendarCheck,
  Activity,
} from "lucide-react";
import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import {
  getAppointments,
  getAppointmentStats,
} from "../../services/appointment/appointmentService";
import { AppointmentCalendarView } from "../../components/appointments/AppointmentCalendarView";
import { AppointmentListView } from "../../components/appointments/AppointmentListView";
import { AppointmentBookingModal } from "../../components/appointments/AppointmentBookingModal";
import { AppointmentDetailsModal } from "../../components/appointments/AppointmentDetailsModal";
import type { Appointment, AppointmentStats } from "../../types/appointment";

type AppointmentMetricFilter =
  | "ALL"
  | "CONFIRMED"
  | "PENDING"
  | "TODAY"
  | "COMPLETED"
  | "CANCELLED_NO_SHOW";

const FILTER_LABELS: Record<AppointmentMetricFilter, string> = {
  ALL: "Total Booked",
  CONFIRMED: "Confirmed",
  PENDING: "Pending",
  TODAY: "Today",
  COMPLETED: "Completed",
  CANCELLED_NO_SHOW: "Cancelled / No-Show",
};

const getTodayLocalDateStr = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export default function AdminAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [stats, setStats] = useState<AppointmentStats | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [selectedFilter, setSelectedFilter] = useState<AppointmentMetricFilter>("ALL");
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState<boolean>(false);
  const [preselectedDate, setPreselectedDate] = useState<string>("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, statsData] = await Promise.all([
        getAppointments(),
        getAppointmentStats(),
      ]);
      setAppointments(list);
      setStats(statsData);
    } catch (err) {
      console.error("Failed to load appointments", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSelectAppointment = (appt: Appointment) => {
    setSelectedAppointment(appt);
    setIsDetailsModalOpen(true);
  };

  const handleUpdateAppointment = (updated: Appointment) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === updated.id ? updated : a))
    );
    setSelectedAppointment(updated);
    getAppointmentStats().then(setStats).catch(() => {});
  };

  const handleBookingSuccess = (newAppt: Appointment) => {
    setAppointments((prev) => [newAppt, ...prev]);
    getAppointmentStats().then(setStats).catch(() => {});
  };

  const handleBookOnDate = (dateStr: string) => {
    setPreselectedDate(dateStr);
    setIsBookingModalOpen(true);
  };

  const handleSelectMetricFilter = (filter: AppointmentMetricFilter) => {
    if (filter === "ALL") {
      setSelectedFilter("ALL");
      return;
    }
    setSelectedFilter((prev) => (prev === filter ? "ALL" : filter));
  };

  const filteredAppointments = useMemo(() => {
    if (selectedFilter === "ALL") {
      return appointments;
    }
    if (selectedFilter === "CONFIRMED") {
      return appointments.filter((appt) => appt.status === "CONFIRMED");
    }
    if (selectedFilter === "PENDING") {
      return appointments.filter((appt) => appt.status === "PENDING");
    }
    if (selectedFilter === "TODAY") {
      const todayStr = getTodayLocalDateStr();
      return appointments.filter(
        (appt) => appt.appointmentDate?.slice(0, 10) === todayStr
      );
    }
    if (selectedFilter === "COMPLETED") {
      return appointments.filter((appt) => appt.status === "COMPLETED");
    }
    return appointments.filter(
      (appt) => appt.status === "CANCELLED" || appt.status === "NO_SHOW"
    );
  }, [appointments, selectedFilter]);

  return (
    <div className="flex min-h-screen bg-[#F8F6F0]">
      <Sidebar role="ADMIN" />

      <div className="flex min-w-0 flex-1 flex-col lg:ml-72">
        <Topbar title="Clinic Appointments & Consultations" />

        <main className="flex-1 p-5 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
                Clinical Practice Management
              </p>
              <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
                Appointments & Consultations
              </h1>
              <p className="mt-2 text-sm font-normal leading-relaxed text-[#6B7468]">
                Oversee doctor schedules, manage patient consultations, and track clinical availability.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPreselectedDate("");
                  setIsBookingModalOpen(true);
                }}
                className="flex items-center gap-2 rounded-2xl bg-[#1F3D2E] px-4 py-2.5 text-xs font-semibold text-white shadow-md hover:bg-[#173F32] transition cursor-pointer"
              >
                <Plus size={16} /> Book Appointment
              </button>
            </div>
          </div>

          {/* Metric Tiles */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
              <button
                type="button"
                onClick={() => handleSelectMetricFilter("ALL")}
                aria-pressed={selectedFilter === "ALL"}
                className={`flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-sm ${
                  selectedFilter === "ALL"
                    ? "border-[#1F3D2E] bg-white ring-2 ring-[#1F3D2E]/20"
                    : "border-[#DFE7DD] bg-white hover:border-[#B6C5B2]"
                }`}
              >
                <span className="text-[11px] font-medium text-[#7A8A78]">Total Booked</span>
                <div className="mt-1 text-xl font-bold text-[#1F3D2E]">{stats.total}</div>
                <span className="text-[10px] text-[#71834F]">All consultations</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectMetricFilter("CONFIRMED")}
                aria-pressed={selectedFilter === "CONFIRMED"}
                className={`flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-sm ${
                  selectedFilter === "CONFIRMED"
                    ? "border-[#1F3D2E] bg-[#EAF3EF] ring-2 ring-[#1F3D2E]/25"
                    : "border-emerald-200 bg-emerald-50/50 hover:border-emerald-300"
                }`}
              >
                <span className="text-[11px] font-medium text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 size={12} /> Confirmed
                </span>
                <div className="mt-1 text-xl font-bold text-emerald-900">{stats.confirmed}</div>
                <span className="text-[10px] text-emerald-700">Scheduled to visit</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectMetricFilter("PENDING")}
                aria-pressed={selectedFilter === "PENDING"}
                className={`flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-sm ${
                  selectedFilter === "PENDING"
                    ? "border-[#A46A4C] bg-[#FBF1E8] ring-2 ring-[#A46A4C]/30"
                    : "border-amber-200 bg-amber-50/50 hover:border-amber-300"
                }`}
              >
                <span className="text-[11px] font-medium text-[#A46A4C] flex items-center gap-1">
                  <Clock size={12} /> Pending
                </span>
                <div className="mt-1 text-xl font-bold text-[#7C4C34]">{stats.pending}</div>
                <span className="text-[10px] text-[#A46A4C]">Awaiting confirmation</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectMetricFilter("TODAY")}
                aria-pressed={selectedFilter === "TODAY"}
                className={`flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-sm ${
                  selectedFilter === "TODAY"
                    ? "border-blue-500 bg-blue-100/70 ring-2 ring-blue-500/25"
                    : "border-blue-200 bg-blue-50/50 hover:border-blue-300"
                }`}
              >
                <span className="text-[11px] font-medium text-blue-800 flex items-center gap-1">
                  <CalendarCheck size={12} /> Today
                </span>
                <div className="mt-1 text-xl font-bold text-blue-900">{stats.todayCount}</div>
                <span className="text-[10px] text-blue-700">Today's appointments</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectMetricFilter("COMPLETED")}
                aria-pressed={selectedFilter === "COMPLETED"}
                className={`flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-sm ${
                  selectedFilter === "COMPLETED"
                    ? "border-[#173F32] bg-[#1F3D2E]/10 ring-2 ring-[#173F32]/25"
                    : "border-[#1F3D2E]/20 bg-[#1F3D2E]/5 hover:border-[#1F3D2E]/40"
                }`}
              >
                <span className="text-[11px] font-medium text-[#1F3D2E] flex items-center gap-1">
                  <Activity size={12} /> Completed
                </span>
                <div className="mt-1 text-xl font-bold text-[#173F32]">{stats.completed}</div>
                <span className="text-[10px] text-[#173F32]/80">Care provided</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectMetricFilter("CANCELLED_NO_SHOW")}
                aria-pressed={selectedFilter === "CANCELLED_NO_SHOW"}
                className={`flex flex-col justify-between text-left rounded-2xl border p-4 shadow-xs transition duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-sm ${
                  selectedFilter === "CANCELLED_NO_SHOW"
                    ? "border-red-500 bg-red-100/70 ring-2 ring-red-500/25"
                    : "border-red-200 bg-red-50/50 hover:border-red-300"
                }`}
              >
                <span className="text-[11px] font-medium text-red-800 flex items-center gap-1">
                  <AlertCircle size={12} /> Cancelled / No-Show
                </span>
                <div className="mt-1 text-xl font-bold text-red-900">
                  {stats.cancelled + stats.noShow}
                </div>
                <span className="text-[10px] text-red-700">Non-attendances</span>
              </button>
            </div>
          )}

          {/* View Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEFE6] pb-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1F3D2E]">
              <span>
                Showing {filteredAppointments.length} appointment
                {filteredAppointments.length === 1 ? "" : "s"}
              </span>
              <span className="inline-flex items-center rounded-full border border-[#D9DDCE] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#173F32]">
                Filter: {FILTER_LABELS[selectedFilter]}
              </span>
            </div>

            <div className="flex items-center rounded-xl border border-[#D9DDCE] bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  viewMode === "list"
                    ? "bg-[#1F3D2E] text-white shadow-xs"
                    : "text-[#4D5C4B] hover:text-[#1F3D2E]"
                }`}
              >
                <ListIcon size={14} />
                <span>List View</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendar")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  viewMode === "calendar"
                    ? "bg-[#1F3D2E] text-white shadow-xs"
                    : "text-[#4D5C4B] hover:text-[#1F3D2E]"
                }`}
              >
                <CalendarIcon size={14} />
                <span>Calendar View</span>
              </button>
            </div>
          </div>

          {/* Main Appointment View */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#1F3D2E] border-t-transparent" />
              <p className="mt-3 text-xs font-semibold text-[#7A806F]">Loading clinic appointments...</p>
            </div>
          ) : viewMode === "calendar" ? (
            <AppointmentCalendarView
              appointments={filteredAppointments}
              onSelectAppointment={handleSelectAppointment}
              onBookOnDate={handleBookOnDate}
            />
          ) : (
            <AppointmentListView
              appointments={filteredAppointments}
              onSelectAppointment={handleSelectAppointment}
              userRole="ADMIN"
            />
          )}
        </main>
      </div>

      {/* Booking Modal */}
      <AppointmentBookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        onSuccess={handleBookingSuccess}
        userRole="ADMIN"
        preselectedDate={preselectedDate}
      />

      {/* Details & Action Modal */}
      <AppointmentDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        appointment={selectedAppointment}
        onUpdate={handleUpdateAppointment}
        userRole="ADMIN"
      />
    </div>
  );
}
