
import { useEffect, useState, useCallback } from "react";
import {
  Calendar as CalendarIcon,
  List as ListIcon,
  RefreshCw,
  Clock,
  CheckCircle2,
  CalendarCheck,
  UserCheck,
} from "lucide-react";

import { getMyAppointments } from "../../services/appointment/appointmentService";
import { AppointmentCalendarView } from "../../components/appointments/AppointmentCalendarView";
import { AppointmentListView } from "../../components/appointments/AppointmentListView";
import { AppointmentDetailsModal } from "../../components/appointments/AppointmentDetailsModal";
import { DoctorPageHeading } from "../../components/doctor/DoctorPageHeading";
import type { Appointment } from "../../types/appointment";

export default function DoctorAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedAppointment, setSelectedAppointment] =
    useState<Appointment | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] =
    useState<boolean>(false);

  const fetchDoctorAppointments = useCallback(async () => {
    setLoading(true);

    try {
      const list = await getMyAppointments();
      setAppointments(list);
    } catch (err) {
      console.error("Failed to load doctor appointments", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDoctorAppointments();
  }, [fetchDoctorAppointments]);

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

  const todayCount = appointments.filter(
    (a) => a.appointmentDate === todayStr
  ).length;

  const pendingCount = appointments.filter(
    (a) => a.status === "PENDING"
  ).length;

  const confirmedCount = appointments.filter(
    (a) => a.status === "CONFIRMED"
  ).length;

  const arrivedCount = appointments.filter(
    (a) =>
      a.appointmentDate === todayStr && a.arrivalRecorded
  ).length;

  return (
    <div className="w-full min-w-0 max-w-none space-y-6 px-5 py-6 sm:px-6 lg:px-8">


      {/* PAGE HEADER */}

      <section className="flex min-w-0 items-center justify-between gap-4">

        <DoctorPageHeading
          className="min-w-0"
          title="My Patient Appointments"
        />

        {/* <p className="mt-1 text-sm text-[#718078]">
          Review patient consultations and manage your appointments.
        </p> */}

        <button
          type="button"
          onClick={fetchDoctorAppointments}
          disabled={loading}
          title="Refresh appointments"
          aria-label="Refresh appointments"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E1E4DB] bg-white text-[#1F3D2E] shadow-sm transition hover:bg-[#F3F6F1] hover:shadow-md disabled:opacity-50"
        >
          <RefreshCw
            size={15}
            className={loading ? "animate-spin" : ""}
          />
        </button>

      </section>


      {/* SUMMARY CARDS */}

      <section className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

        {/* TODAY'S CONSULTATIONS */}

        <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#D3E0F2] bg-[#EEF4FC] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#B9CDE9] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-[#365F91] sm:text-sm">
                Today's Consultations
              </p>

              <div className="mt-2.5 text-[28px] font-bold leading-none tracking-tight text-[#173F32] tabular-nums sm:text-[32px]">
                {todayCount}
              </div>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#C7D9F0] bg-[#DCE8F5] text-[#2F5B94]">
              <CalendarCheck size={20} />
            </div>
          </div>

          <p className="mt-3 text-xs font-medium text-[#547196]">
            Scheduled on your calendar
          </p>
        </div>

        {/* CHECKED IN */}

        <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#B4D6C4] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-[#2E6B53] sm:text-sm">
                Checked In Today
              </p>

              <div className="mt-2.5 text-[28px] font-bold leading-none tracking-tight text-[#173F32] tabular-nums sm:text-[32px]">
                {arrivedCount}
              </div>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#C1DFCF] bg-[#DCECE3] text-[#276B50]">
              <UserCheck size={20} />
            </div>
          </div>

          <p className="mt-3 text-xs font-medium text-[#4D7A67]">
            Waiting at front clinic desk
          </p>
        </div>

        {/* PENDING REQUESTS */}

        <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#DCC7A6] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-[#A46A4C] sm:text-sm">
                Requests Pending
              </p>

              <div className="mt-2.5 text-[28px] font-bold leading-none tracking-tight text-[#173F32] tabular-nums sm:text-[32px]">
                {pendingCount}
              </div>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E2CEB0] bg-[#EDE1CF] text-[#9A5B25]">
              <Clock size={20} />
            </div>
          </div>

          <p className="mt-3 text-xs font-medium text-[#8E6F4E]">
            Requires your approval
          </p>
        </div>

        {/* CONFIRMED TOTAL */}

        <div className="flex h-full min-w-0 flex-col justify-between rounded-2xl border border-[#C9DBC2] bg-[#EDF4EA] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#AEC9A5] hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-tight text-[#1F3D2E] sm:text-sm">
                Confirmed Total
              </p>

              <div className="mt-2.5 text-[28px] font-bold leading-none tracking-tight text-[#173F32] tabular-nums sm:text-[32px]">
                {confirmedCount}
              </div>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#BED4B6] bg-[#DDEADF] text-[#173F32]">
              <CheckCircle2 size={20} />
            </div>
          </div>

          <p className="mt-3 text-xs font-medium text-[#55715A]">
            Active consultations
          </p>
        </div>

      </section>

      {/* APPOINTMENT COUNT + VIEW TOGGLE */}

      <section className="flex min-w-0 flex-col gap-3 border-b border-[#E1E4DB] pb-5 sm:flex-row sm:items-center sm:justify-between">

        <p className="text-sm font-medium text-[#4D5C4B]">
          <span className="font-semibold text-[#1F3D2E]">
            {appointments.length}
          </span>{" "}
          appointments assigned to you
        </p>

        <div className="inline-flex w-fit items-center gap-1 rounded-xl border border-[#E1E4DB] bg-white p-1 shadow-sm">

          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-pressed={viewMode === "list"}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${viewMode === "list"
              ? "bg-[#1F3D2E] text-white shadow-sm"
              : "text-[#4D5C4B] hover:bg-[#F8F6F0] hover:text-[#1F3D2E]"
              }`}
          >
            <ListIcon size={15} />
            List View
          </button>

          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            aria-pressed={viewMode === "calendar"}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${viewMode === "calendar"
              ? "bg-[#1F3D2E] text-white shadow-sm"
              : "text-[#4D5C4B] hover:bg-[#F8F6F0] hover:text-[#1F3D2E]"
              }`}
          >
            <CalendarIcon size={15} />
            Calendar View
          </button>

        </div>

      </section>

      {/* MAIN CONTENT */}

      {loading ? (

        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-[#E1E4DB] bg-white py-16 text-center shadow-sm">

          <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-[#1F3D2E] border-t-transparent" />

          <p className="mt-4 text-sm font-medium text-[#718078]">
            Loading your patient consultations...
          </p>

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
          userRole="DOCTOR"
        />

      )}

      {/* APPOINTMENT DETAILS MODAL */}

      <AppointmentDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => setIsDetailsModalOpen(false)}
        appointment={selectedAppointment}
        onUpdate={handleUpdateAppointment}
        userRole="DOCTOR"
      />

    </div>
  );
}
