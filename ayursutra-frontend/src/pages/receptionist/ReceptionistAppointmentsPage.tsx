import { useEffect, useState, useCallback } from "react";
import {
  Calendar as CalendarIcon,
  List as ListIcon,
  Plus,
  Clock,
  CheckCircle2,
  UserCheck,
  CalendarDays,
} from "lucide-react";
import {
  getAppointments,
  getAppointmentStats,
} from "../../services/appointment/appointmentService";
import { AppointmentCalendarView } from "../../components/appointments/AppointmentCalendarView";
import { AppointmentListView } from "../../components/appointments/AppointmentListView";
import { AppointmentBookingModal } from "../../components/appointments/AppointmentBookingModal";
import { AppointmentDetailsModal } from "../../components/appointments/AppointmentDetailsModal";
import type { Appointment, AppointmentStats } from "../../types/appointment";

export default function ReceptionistAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [stats, setStats] = useState<AppointmentStats | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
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

  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full">
      {/* Page Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#71834F]">
            Front Desk & Patient Reception
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-[#173D2D]">
            Patient Appointments & Check-ins
          </h1>
          <p className="text-xs text-[#6F7D6D] mt-1">
            Manage patient appointments, doctor schedules, and daily check-ins.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setPreselectedDate("");
              setIsBookingModalOpen(true);
            }}
            className="flex items-center gap-2 rounded-2xl bg-[#173D2D] px-4 py-2.5 text-xs font-semibold text-white shadow-md hover:bg-[#25523E] transition"
          >
            <Plus size={16} /> Register Appointment
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      {stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#C2D4EB] hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-xs font-medium text-[#365F91]">
                  Today's Appointments
                </span>
                <div className="mt-1.5 text-2xl font-semibold tracking-tight text-[#274973] tabular-nums">
                  {stats.todayCount}
                </div>
                <span className="mt-1 block text-[11px] text-[#4E6D94]">
                  Scheduled for today
                </span>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
                <CalendarDays size={18} />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#DEC9AA] hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-xs font-medium text-[#A46A4C]">
                  Pending Confirmations
                </span>
                <div className="mt-1.5 text-2xl font-semibold tracking-tight text-[#78532F] tabular-nums">
                  {stats.pending}
                </div>
                <span className="mt-1 block text-[11px] text-[#8E6F4E]">
                  Requires desk action
                </span>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDE1CF] text-[#A46A4C]">
                <Clock size={18} />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#BCD9CB] hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-xs font-medium text-[#34765E]">
                  Confirmed Consultations
                </span>
                <div className="mt-1.5 text-2xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                  {stats.confirmed}
                </div>
                <span className="mt-1 block text-[11px] text-[#4A7562]">
                  Ready for doctor
                </span>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
                <CheckCircle2 size={18} />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#DED6ED] bg-[#F0EDF7] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#CFC4E4] hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-xs font-medium text-[#76649A]">
                  Total Bookings
                </span>
                <div className="mt-1.5 text-2xl font-semibold tracking-tight text-[#594978] tabular-nums">
                  {stats.total}
                </div>
                <span className="mt-1 block text-[11px] text-[#76649A]">
                  Clinic wide total
                </span>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E5DFF0] text-[#76649A]">
                <UserCheck size={18} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Toggle */}
      <div className="flex items-center justify-between border-b border-[#ECEFE6] pb-3">
        <div className="text-xs font-semibold text-[#1F3D2E]">
          Total {appointments.length} appointments recorded
        </div>

        <div className="flex items-center rounded-xl border border-[#D9DDCE] bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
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
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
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

      {/* Main View */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#1F3D2E] border-t-transparent" />
          <p className="mt-3 text-xs font-semibold text-[#7A806F]">Loading front desk appointments...</p>
        </div>
      ) : viewMode === "calendar" ? (
        <AppointmentCalendarView
          appointments={appointments}
          onSelectAppointment={handleSelectAppointment}
          onBookOnDate={handleBookOnDate}
        />
      ) : (
        <AppointmentListView
          appointments={appointments}
          onSelectAppointment={handleSelectAppointment}
          userRole="RECEPTIONIST"
        />
      )}

      {/* Booking Modal */}
      <AppointmentBookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        onSuccess={handleBookingSuccess}
        userRole="RECEPTIONIST"
        preselectedDate={preselectedDate}
      />

      {/* Details Modal */}
      <AppointmentDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        appointment={selectedAppointment}
        onUpdate={handleUpdateAppointment}
        userRole="RECEPTIONIST"
      />
    </div>
  );
}
