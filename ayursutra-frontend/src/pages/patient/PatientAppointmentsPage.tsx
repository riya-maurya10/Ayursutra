import { useEffect, useState, useCallback } from "react";
import {
  Calendar as CalendarIcon,
  List as ListIcon,
  Plus,
  CheckCircle2,
  CalendarCheck,
  Sparkles,
} from "lucide-react";
import { getMyAppointments } from "../../services/appointment/appointmentService";
import { AppointmentCalendarView } from "../../components/appointments/AppointmentCalendarView";
import { AppointmentListView } from "../../components/appointments/AppointmentListView";
import { AppointmentBookingModal } from "../../components/appointments/AppointmentBookingModal";
import { AppointmentDetailsModal } from "../../components/appointments/AppointmentDetailsModal";
import type { Appointment } from "../../types/appointment";

export default function PatientAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState<boolean>(false);
  const [preselectedDate, setPreselectedDate] = useState<string>("");

  const fetchPatientAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const list = await getMyAppointments();
      setAppointments(list);
    } catch (err) {
      console.error("Failed to load patient appointments", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPatientAppointments();
  }, [fetchPatientAppointments]);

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

  const handleBookingSuccess = (newAppt: Appointment) => {
    setAppointments((prev) => [newAppt, ...prev]);
  };

  const handleBookOnDate = (dateStr: string) => {
    setPreselectedDate(dateStr);
    setIsBookingModalOpen(true);
  };

  const todayStr = new Date().toISOString().split("T")[0];
  const upcomingCount = appointments.filter(
    (a) => a.appointmentDate >= todayStr && a.status !== "CANCELLED"
  ).length;
  const confirmedCount = appointments.filter((a) => a.status === "CONFIRMED").length;
  const completedCount = appointments.filter((a) => a.status === "COMPLETED").length;

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1440px] space-y-5 bg-[#F8F6F0] px-5 py-6 sm:px-7 lg:px-10 lg:py-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#A46A4C]">
            MY CARE
          </p>

          <h1 className="mt-1.5 font-serif text-[26px] font-semibold leading-[1.2] tracking-tight text-[#1F3D2E] sm:text-[31px]">
            My Doctor Appointments
          </h1>

          <p className="mt-1.5 text-sm leading-relaxed text-[#6B7468]">
            Manage your consultations and stay connected with your doctor.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setPreselectedDate("");
            setIsBookingModalOpen(true);
          }}
          className="inline-flex h-10 w-fit shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#294C3A] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#6B8771] focus:ring-offset-2 sm:text-sm cursor-pointer"
        >
          <Plus size={16} />
          Book Appointment
        </button>
      </section>

      {/* SUMMARY CARDS */}

      <section className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* UPCOMING VISITS */}

        <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#D3E0F2] bg-[#EEF4FC] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#B9CDE9] hover:shadow-md sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-[#365F91]">
                Upcoming Visits
              </p>

              <div className="mt-2 text-[28px] font-bold leading-none tracking-tight text-[#173F32] tabular-nums sm:text-[31px]">
                {upcomingCount}
              </div>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#C7D9F0] bg-[#DCE8F5] text-[#2F5B94]">
              <CalendarCheck size={19} />
            </div>
          </div>

          <p className="mt-3 text-xs font-medium text-[#547196]">
            Scheduled consultations ahead
          </p>
        </div>

        {/* CONFIRMED */}

        <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#B4D6C4] hover:shadow-md sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-[#2E6B53]">
                Confirmed
              </p>

              <div className="mt-2 text-[28px] font-bold leading-none tracking-tight text-[#173F32] tabular-nums sm:text-[31px]">
                {confirmedCount}
              </div>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#C1DFCF] bg-[#DCECE3] text-[#276B50]">
              <CheckCircle2 size={19} />
            </div>
          </div>

          <p className="mt-3 text-xs font-medium text-[#4D7A67]">
            Doctor confirmed your time
          </p>
        </div>

        {/* COMPLETED */}

        <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#DED6ED] bg-[#F0EDF7] p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#CFC4E4] hover:shadow-md sm:col-span-2 sm:p-5 lg:col-span-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-[#76649A]">
                Completed Consultations
              </p>

              <div className="mt-2 text-[28px] font-bold leading-none tracking-tight text-[#173F32] tabular-nums sm:text-[31px]">
                {completedCount}
              </div>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D3C7E8] bg-[#E5DFF0] text-[#76649A]">
              <Sparkles size={19} />
            </div>
          </div>

          <p className="mt-3 text-xs font-medium text-[#6E6089]">
            Your past care sessions
          </p>
        </div>
      </section>

      <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#DCE2D4] bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs font-medium text-[#6B7468] sm:text-sm">
          <span className="inline-flex items-center rounded-lg border border-[#E4E8DE] bg-[#F8F6F0] px-2.5 py-1 font-semibold text-[#1F3D2E] tabular-nums">
            {appointments.length}
          </span>
          <span>appointments in your history</span>
        </div>

        <div className="inline-flex w-fit items-center gap-1 rounded-xl border border-[#DCE2D4] bg-[#F8F6F0] p-1">
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-pressed={viewMode === "list"}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              viewMode === "list"
                ? "bg-[#1F3D2E] text-white shadow-xs"
                : "text-[#4D5C4B] hover:bg-white hover:text-[#1F3D2E]"
            }`}
          >
            <ListIcon size={15} />
            List View
          </button>
          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            aria-pressed={viewMode === "calendar"}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              viewMode === "calendar"
                ? "bg-[#1F3D2E] text-white shadow-xs"
                : "text-[#4D5C4B] hover:bg-white hover:text-[#1F3D2E]"
            }`}
          >
            <CalendarIcon size={15} />
            Calendar View
          </button>
        </div>
      </section>

      <div className="min-w-0">
        {loading ? (
          <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-[#DCE2D4] bg-white py-14 text-center shadow-sm">
            <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#DCE5D5] border-t-[#1F3D2E]" />
            <p className="mt-4 text-sm font-medium text-[#1F3D2E]">
              Loading your appointments...
            </p>
            <p className="mt-1 text-xs text-[#766F63]">
              Checking your consultation schedule
            </p>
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
            userRole="PATIENT"
          />
        )}
      </div>

      <AppointmentBookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        onSuccess={handleBookingSuccess}
        userRole="PATIENT"
        preselectedDate={preselectedDate}
      />

      <AppointmentDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        appointment={selectedAppointment}
        onUpdate={handleUpdateAppointment}
        userRole="PATIENT"
      />
    </div>
  );
}
