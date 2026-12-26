import { useEffect, useState, useCallback } from "react";
import {
  Calendar as CalendarIcon,
  List as ListIcon,
  CheckCircle2,
  CalendarCheck,
  HeartPulse,
} from "lucide-react";
import { getMyAppointments } from "../../services/appointment/appointmentService";
import { AppointmentCalendarView } from "../../components/appointments/AppointmentCalendarView";
import { AppointmentListView } from "../../components/appointments/AppointmentListView";
import { AppointmentDetailsModal } from "../../components/appointments/AppointmentDetailsModal";
import type { Appointment } from "../../types/appointment";

export default function TherapistAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);

  const fetchTherapistAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getMyAppointments();
      setAppointments(list);
    } catch (err) {
      console.error("Failed to load therapist appointments", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTherapistAppointments();
  }, [fetchTherapistAppointments]);

  const handleSelectAppointment = (appt: Appointment) => {
    setSelectedAppointment(appt);
    setIsDetailsModalOpen(true);
  };

  const handleUpdateAppointment = (updated: Appointment) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === updated.id ? updated : a))
    );
    setSelectedAppointment(updated);
  };

  const todayStr = new Date().toISOString().split("T")[0];
  const todayCount = appointments.filter((a) => a.appointmentDate === todayStr).length;
  const confirmedCount = appointments.filter((a) => a.status === "CONFIRMED").length;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-5 py-6 sm:px-6 lg:px-8">
      {/* Title */}
      <section className="space-y-2">
        {/* <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#71834F]">
          Therapy & Clinical Schedule
        </p> */}
        <h1 className="text-2xl font-bold tracking-tight text-[#173D2D] md:text-3xl">
          Assigned Appointments & Therapy Schedules
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#6F7D6D]">
          Check your consultation assist schedules, therapy timings, and patient clinical appointments.
        </p>
      </section>

      {/* Metric Tiles */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="h-full min-w-0 rounded-2xl border border-blue-200 bg-blue-50/50 p-5 shadow-sm transition duration-200 hover:border-blue-300 hover:bg-blue-50/80 hover:shadow-md sm:p-6">
          <span className="flex items-center gap-2 text-xs font-medium text-blue-800">
            <CalendarCheck size={15} /> Scheduled Today
          </span>
          <div className="mt-3 text-3xl font-bold tracking-tight text-blue-900">
            {todayCount}
          </div>
          <p className="mt-1.5 text-xs text-blue-700">
            Appointments & sessions today
          </p>
        </div>

        <div className="h-full min-w-0 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 shadow-sm transition duration-200 hover:border-emerald-300 hover:bg-emerald-50/80 hover:shadow-md sm:p-6">
          <span className="flex items-center gap-2 text-xs font-medium text-emerald-800">
            <CheckCircle2 size={15} /> Confirmed Total
          </span>
          <div className="mt-3 text-3xl font-bold tracking-tight text-emerald-900">
            {confirmedCount}
          </div>
          <p className="mt-1.5 text-xs text-emerald-700">
            Active assigned care
          </p>
        </div>

        <div className="h-full min-w-0 rounded-2xl border border-[#DFE7DD] bg-white p-5 shadow-sm transition duration-200 hover:border-[#CCD9C9] hover:bg-[#FAFBF9] hover:shadow-md sm:p-6">
          <span className="flex items-center gap-2 text-xs font-medium text-[#7A8A78]">
            <HeartPulse size={15} /> Total Assigned
          </span>
          <div className="mt-3 text-3xl font-bold tracking-tight text-[#173D2D]">
            {appointments.length}
          </div>
          <p className="mt-1.5 text-xs text-[#71834F]">
            On your schedule
          </p>
        </div>
      </section>

      {/* View Toggle */}
      <section className="flex flex-col gap-3 border-b border-[#ECEFE6] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm font-medium text-[#4D5C4B]">
          Showing{" "}
          <span className="font-semibold text-[#1F3D2E]">
            {appointments.length}
          </span>{" "}
          appointments
        </div>

        <div className="inline-flex w-fit items-center gap-1 rounded-xl border border-[#D9DDCE] bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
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
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              viewMode === "calendar"
                ? "bg-[#1F3D2E] text-white shadow-xs"
                : "text-[#4D5C4B] hover:text-[#1F3D2E]"
            }`}
          >
            <CalendarIcon size={14} />
            <span>Calendar View</span>
          </button>
        </div>
      </section>

      {/* Content */}
      <section className="pt-1">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#1F3D2E] border-t-transparent" />
            <p className="mt-3 text-xs font-semibold text-[#7A806F]">Loading assigned appointments...</p>
          </div>
        ) : viewMode === "calendar" ? (
          <AppointmentCalendarView
            appointments={appointments}
            onSelectAppointment={handleSelectAppointment}
          />
        ) : (
          <AppointmentListView
            appointments={appointments}
            onSelectAppointment={handleSelectAppointment}
            userRole="THERAPIST"
          />
        )}
      </section>

      {/* Details Modal */}
      <AppointmentDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        appointment={selectedAppointment}
        onUpdate={handleUpdateAppointment}
        userRole="THERAPIST"
      />
    </div>
  );
}
