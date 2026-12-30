import { useEffect, useState } from "react";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
  Video,
} from "lucide-react";
import {
  getUserSettings,
  updateUserSettings,
} from "../../services/settings/settingsService";
import type {
  UpdateUserSettingsPayload,
  UserSettings,
} from "../../types/settings";

interface UserSettingsFormProps {
  role?: string;
}

const ALL_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const DEFAULT_SETTINGS: UserSettings = {
  userId: "",
  theme: "light",
  language: "en",
  dateFormat: "DD/MM/YYYY",
  timeZone: "Asia/Kolkata",
  emailNotifications: true,
  appointmentAlerts: true,
  therapyReminders: true,
  billingAlerts: true,
  workingHoursStart: "09:00",
  workingHoursEnd: "18:00",
  workingDays: [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ],
  teleconsultationEnabled: true,
  profileVisibility: "CLINIC_WIDE",
};

export default function UserSettingsForm({ role }: UserSettingsFormProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [initialSettings, setInitialSettings] =
    useState<UserSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    async function fetchSettings() {
      try {
        setLoading(true);
        setError(null);
        const data = await getUserSettings();
        if (data) {
          setSettings(data);
          setInitialSettings(data);
        }
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data
            ?.message || "Could not load your preferences. Using defaults.";
        setError(msg);
      } finally {
        setLoading(false);
      }
    }
    fetchSettings();
  }, []);

  const normalizedRole = (role || "").toUpperCase();
  const isClinicalOrDeskRole = ["DOCTOR", "THERAPIST", "RECEPTIONIST"].includes(
    normalizedRole
  );
  const isDoctor = normalizedRole === "DOCTOR";
  const showBillingAlerts = ["PATIENT", "RECEPTIONIST", "ADMIN"].includes(
    normalizedRole
  );

  const hasChanges =
    JSON.stringify(settings) !== JSON.stringify(initialSettings);

  const handleDayToggle = (day: string) => {
    const current = settings.workingDays || [];
    const updated = current.includes(day)
      ? current.filter((d) => d !== day)
      : [...current, day];
    setSettings({ ...settings, workingDays: updated });
  };

  const handleReset = () => {
    setSettings(initialSettings);
    setError(null);
    setSuccess(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (
      isClinicalOrDeskRole &&
      settings.workingHoursStart &&
      settings.workingHoursEnd &&
      settings.workingHoursStart >= settings.workingHoursEnd
    ) {
      setError("Working hours end time must be after the start time.");
      return;
    }

    try {
      setSaving(true);

      const payload: UpdateUserSettingsPayload = {
        theme: settings.theme,
        language: settings.language,
        dateFormat: settings.dateFormat,
        timeZone: settings.timeZone,
        emailNotifications: settings.emailNotifications,
        appointmentAlerts: settings.appointmentAlerts,
        therapyReminders: settings.therapyReminders,
        billingAlerts: settings.billingAlerts,
        workingHoursStart: settings.workingHoursStart,
        workingHoursEnd: settings.workingHoursEnd,
        workingDays: settings.workingDays,
        teleconsultationEnabled: settings.teleconsultationEnabled,
        profileVisibility: settings.profileVisibility,
      };

      const updated = await updateUserSettings(payload);
      setSettings(updated);
      setInitialSettings(updated);
      setSuccess("Your preferences have been saved successfully.");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to save preferences. Please try again.";
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-12 text-center shadow-xs">
        <Loader2 size={30} className="mb-3 animate-spin text-[#1F3D2E]" />
        <p className="text-sm font-medium text-[#4D5C4B]">
          Loading your preferences...
        </p>
      </div>
    );
  }

  const inputClasses =
    "w-full rounded-xl border border-[#D9DDCE] bg-white px-3.5 py-2.5 text-sm text-[#1F3D2E] transition focus:border-[#1F3D2E] focus:outline-none focus:ring-2 focus:ring-[#1F3D2E]/15";

  const scheduleHeader = isDoctor
    ? {
        title: "Practice Schedule & Consultation Settings",
        subtitle:
          "Manage consulting hours, teleconsultation availability, and profile visibility",
      }
    : normalizedRole === "THERAPIST"
    ? {
        title: "Shift Schedule & Availability",
        subtitle: "Manage daily therapy shift hours and clinic visibility",
      }
    : {
        title: "Front Desk Schedule & Visibility",
        subtitle: "Manage desk working hours and staff visibility",
      };

  return (
    <form onSubmit={handleSave} className="space-y-5">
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

      {/* 1. Account Preferences */}
      <section className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
        <div className="mb-5 flex items-center gap-3 border-b border-[#EFEDE6] pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
            <Globe size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1F3D2E]">
              Account Preferences
            </h2>
            <p className="text-xs text-[#6B7468]">
              Language, date display format, regional time zone, and interface theme
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Language
            </label>
            <select
              value={settings.language || "en"}
              onChange={(e) =>
                setSettings({ ...settings, language: e.target.value })
              }
              className={inputClasses}
            >
              <option value="en">English (India)</option>
              <option value="hi">Hindi (हिन्दी)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Date Format
            </label>
            <select
              value={settings.dateFormat || "DD/MM/YYYY"}
              onChange={(e) =>
                setSettings({ ...settings, dateFormat: e.target.value })
              }
              className={inputClasses}
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY (e.g. 15/11/2026)</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD (e.g. 2026-11-15)</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY (e.g. 11/15/2026)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Time Zone
            </label>
            <select
              value={settings.timeZone || "Asia/Kolkata"}
              onChange={(e) =>
                setSettings({ ...settings, timeZone: e.target.value })
              }
              className={inputClasses}
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST +5:30)</option>
              <option value="UTC">UTC (+0:00)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Interface Theme
            </label>
            <select
              value={settings.theme || "light"}
              onChange={(e) =>
                setSettings({ ...settings, theme: e.target.value })
              }
              className={inputClasses}
            >
              <option value="light">Warm Cream (Light)</option>
              <option value="dark">Dark Mode</option>
            </select>
          </div>
        </div>
      </section>

      {/* 2. Notification Preferences */}
      <section className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center gap-3 border-b border-[#EFEDE6] pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F7ECE4] text-[#A46A4C]">
            <Bell size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1F3D2E]">
              Notification Preferences
            </h2>
            <p className="text-xs text-[#6B7468]">
              Control how you receive reminders and clinic updates
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#EFEDE6]">
          <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
            <div>
              <p className="text-sm font-medium text-[#1F3D2E]">
                Email Notifications
              </p>
              <p className="text-xs text-[#6B7468]">
                Receive important clinic updates and summary emails
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.emailNotifications ?? true}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  emailNotifications: e.target.checked,
                })
              }
              className="h-4 w-4 shrink-0 cursor-pointer rounded border-[#D9DDCE] accent-[#1F3D2E]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
            <div>
              <p className="text-sm font-medium text-[#1F3D2E]">
                Appointment Alerts
              </p>
              <p className="text-xs text-[#6B7468]">
                Notifications for upcoming consultations and schedule changes
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.appointmentAlerts ?? true}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  appointmentAlerts: e.target.checked,
                })
              }
              className="h-4 w-4 shrink-0 cursor-pointer rounded border-[#D9DDCE] accent-[#1F3D2E]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
            <div>
              <p className="text-sm font-medium text-[#1F3D2E]">
                Therapy Session Reminders
              </p>
              <p className="text-xs text-[#6B7468]">
                Reminders for scheduled Panchakarma therapy sessions
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.therapyReminders ?? true}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  therapyReminders: e.target.checked,
                })
              }
              className="h-4 w-4 shrink-0 cursor-pointer rounded border-[#D9DDCE] accent-[#1F3D2E]"
            />
          </label>

          {showBillingAlerts && (
            <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1">
              <div>
                <p className="text-sm font-medium text-[#1F3D2E]">
                  Billing &amp; Invoice Alerts
                </p>
                <p className="text-xs text-[#6B7468]">
                  Notifications for payment receipts, invoices, and billing status
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.billingAlerts ?? true}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    billingAlerts: e.target.checked,
                  })
                }
                className="h-4 w-4 shrink-0 cursor-pointer rounded border-[#D9DDCE] accent-[#1F3D2E]"
              />
            </label>
          )}
        </div>
      </section>

      {/* 3. Role-Specific Schedule & Practice Settings */}
      {isClinicalOrDeskRole && (
        <section className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
          <div className="mb-5 flex items-center gap-3 border-b border-[#EFEDE6] pb-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
              <Clock size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#1F3D2E]">
                {scheduleHeader.title}
              </h2>
              <p className="text-xs text-[#6B7468]">
                {scheduleHeader.subtitle}
              </p>
            </div>
          </div>

          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                  Working Hours Start
                </label>
                <input
                  type="time"
                  value={settings.workingHoursStart || "09:00"}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      workingHoursStart: e.target.value,
                    })
                  }
                  className={inputClasses}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                  Working Hours End
                </label>
                <input
                  type="time"
                  value={settings.workingHoursEnd || "18:00"}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      workingHoursEnd: e.target.value,
                    })
                  }
                  className={inputClasses}
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                Active Working Days
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_DAYS.map((day) => {
                  const active = settings.workingDays?.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => handleDayToggle(day)}
                      className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-[#1F3D2E] bg-[#1F3D2E] text-white shadow-2xs"
                          : "border-[#D9DDCE] bg-[#F8F6F0] text-[#4D5C4B] hover:border-[#B8C4B4] hover:text-[#1F3D2E]"
                      }`}
                    >
                      {day.substring(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[#EFEDE6] pt-4 sm:grid-cols-2">
              {isDoctor && (
                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#EFEDE6] bg-[#FAF9F5] px-4 py-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-medium text-[#1F3D2E]">
                      <Video size={15} className="text-[#A46A4C]" />
                      <span>Teleconsultation</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#6B7468]">
                      Enable remote video consultations
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.teleconsultationEnabled ?? true}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        teleconsultationEnabled: e.target.checked,
                      })
                    }
                    className="h-4 w-4 shrink-0 cursor-pointer rounded border-[#D9DDCE] accent-[#1F3D2E]"
                  />
                </label>
              )}

              <div className={isDoctor ? "" : "sm:col-span-2"}>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
                  <ShieldCheck size={14} className="text-[#1F3D2E]" />
                  <span>Profile Visibility</span>
                </label>
                <select
                  value={settings.profileVisibility || "CLINIC_WIDE"}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      profileVisibility: e.target.value,
                    })
                  }
                  className={inputClasses}
                >
                  <option value="CLINIC_WIDE">
                    Clinic Wide (All Staff &amp; Patients)
                  </option>
                  <option value="DOCTORS_ONLY">Clinical Staff Only</option>
                  <option value="PRIVATE">Private (Administration Only)</option>
                </select>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        {hasChanges && (
          <button
            type="button"
            onClick={handleReset}
            disabled={saving}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D9DDCE] bg-white px-4 py-2.5 text-xs font-semibold text-[#4D5C4B] transition hover:bg-[#F8F6F0] hover:text-[#1F3D2E] disabled:opacity-50"
          >
            <RotateCcw size={14} />
            <span>Cancel</span>
          </button>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1F3D2E] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#173D2D] disabled:opacity-50"
        >
          {saving ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              <span>Saving...</span>
            </>
          ) : (
            <>
              <Save size={14} />
              <span>Save Preferences</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
