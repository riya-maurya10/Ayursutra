import { useEffect, useState } from "react";
import {
  AlertCircle,
  BellRing,
  Building2,
  CheckCircle2,
  CreditCard,
  Loader2,
  Package,
  RotateCcw,
  Save,
} from "lucide-react";
import {
  getClinicSettings,
  updateClinicSettings,
} from "../../services/settings/settingsService";
import type {
  ClinicSettings,
  UpdateClinicSettingsPayload,
} from "../../types/settings";

const STANDARD_PAYMENT_METHODS = ["CASH", "UPI", "CARD", "NET_BANKING"];

const DEFAULT_CLINIC_SETTINGS: ClinicSettings = {
  clinicId: "CLINIC-MAIN",
  clinicName: "AyurSutra Ayurvedic Clinic",
  tagline: "Holistic Healing & Traditional Panchakarma Care",
  contactEmail: "contact@ayursutra.clinic",
  contactPhone: "+91 98765 43210",
  address: "Sector 62, Noida, Uttar Pradesh, India",
  website: "https://ayursutra.clinic",
  logoUrl: "",
  currency: "INR",
  taxRate: 18.0,
  invoicePrefix: "INV-",
  invoiceNumberFormat: "INV-{YEAR}-{SEQ}",
  paymentMethods: ["CASH", "UPI", "CARD", "NET_BANKING"],
  lowStockThreshold: 10,
  defaultStockUnits: ["ml", "grams", "bottles", "tablets", "packs"],
  alertOnLowStock: true,
  appointmentSlotDurationMinutes: 30,
  autoConfirmAppointments: false,
  sendSmsNotifications: false,
  sendEmailNotifications: true,
};

export default function ClinicSettingsForm() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [settings, setSettings] = useState<ClinicSettings>(
    DEFAULT_CLINIC_SETTINGS
  );
  const [initialSettings, setInitialSettings] = useState<ClinicSettings>(
    DEFAULT_CLINIC_SETTINGS
  );

  useEffect(() => {
    async function loadSettings() {
      try {
        setLoading(true);
        setError(null);
        const data = await getClinicSettings("CLINIC-MAIN");
        if (data) {
          setSettings(data);
          setInitialSettings(data);
        }
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { message?: string } } })?.response?.data
            ?.message || "Could not load clinic settings.";
        setError(msg);
      } finally {
        setLoading(false);
      }
    }
    loadSettings();
  }, []);

  const hasChanges =
    JSON.stringify(settings) !== JSON.stringify(initialSettings);

  const handlePaymentToggle = (method: string) => {
    const current = settings.paymentMethods || [];
    const updated = current.includes(method)
      ? current.filter((m) => m !== method)
      : [...current, method];
    setSettings({ ...settings, paymentMethods: updated });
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

    if (!settings.clinicName?.trim()) {
      setError("Clinic name is required.");
      return;
    }

    try {
      setSaving(true);

      const payload: UpdateClinicSettingsPayload = {
        clinicName: settings.clinicName.trim(),
        tagline: settings.tagline,
        contactEmail: settings.contactEmail,
        contactPhone: settings.contactPhone,
        address: settings.address,
        website: settings.website,
        logoUrl: settings.logoUrl,
        currency: settings.currency,
        taxRate: Number(settings.taxRate),
        invoicePrefix: settings.invoicePrefix,
        invoiceNumberFormat: settings.invoiceNumberFormat,
        paymentMethods: settings.paymentMethods,
        lowStockThreshold: Number(settings.lowStockThreshold),
        defaultStockUnits: settings.defaultStockUnits,
        alertOnLowStock: settings.alertOnLowStock,
        appointmentSlotDurationMinutes: Number(
          settings.appointmentSlotDurationMinutes
        ),
        autoConfirmAppointments: settings.autoConfirmAppointments,
        sendSmsNotifications: settings.sendSmsNotifications,
        sendEmailNotifications: settings.sendEmailNotifications,
      };

      const updated = await updateClinicSettings(payload, "CLINIC-MAIN");
      setSettings(updated);
      setInitialSettings(updated);
      setSuccess("Clinic configurations updated successfully.");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Failed to update clinic configurations.";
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
          Loading clinic settings...
        </p>
      </div>
    );
  }

  const inputClasses =
    "w-full rounded-xl border border-[#D9DDCE] bg-white px-3.5 py-2.5 text-sm text-[#1F3D2E] transition focus:border-[#1F3D2E] focus:outline-none focus:ring-2 focus:ring-[#1F3D2E]/15";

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

      {/* 1. Clinic Information */}
      <section className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
        <div className="mb-5 flex items-center gap-3 border-b border-[#EFEDE6] pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
            <Building2 size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1F3D2E]">
              Clinic Identity &amp; Contact
            </h2>
            <p className="text-xs text-[#6B7468]">
              General clinic details used on patient invoices and reports
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Clinic Name <span className="text-[#A24136]">*</span>
            </label>
            <input
              type="text"
              value={settings.clinicName || ""}
              onChange={(e) =>
                setSettings({ ...settings, clinicName: e.target.value })
              }
              className={inputClasses}
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Tagline / Subheading
            </label>
            <input
              type="text"
              value={settings.tagline || ""}
              onChange={(e) =>
                setSettings({ ...settings, tagline: e.target.value })
              }
              className={inputClasses}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Official Contact Email
            </label>
            <input
              type="email"
              value={settings.contactEmail || ""}
              onChange={(e) =>
                setSettings({ ...settings, contactEmail: e.target.value })
              }
              className={inputClasses}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Official Contact Phone
            </label>
            <input
              type="text"
              value={settings.contactPhone || ""}
              onChange={(e) =>
                setSettings({ ...settings, contactPhone: e.target.value })
              }
              className={inputClasses}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Official Website
            </label>
            <input
              type="url"
              value={settings.website || ""}
              onChange={(e) =>
                setSettings({ ...settings, website: e.target.value })
              }
              className={inputClasses}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Physical Clinic Address
            </label>
            <input
              type="text"
              value={settings.address || ""}
              onChange={(e) =>
                setSettings({ ...settings, address: e.target.value })
              }
              className={inputClasses}
            />
          </div>
        </div>
      </section>

      {/* 2. Billing & Invoices */}
      <section className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
        <div className="mb-5 flex items-center gap-3 border-b border-[#EFEDE6] pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F7ECE4] text-[#A46A4C]">
            <CreditCard size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1F3D2E]">
              Billing &amp; Invoicing
            </h2>
            <p className="text-xs text-[#6B7468]">
              Currency, tax rate, invoice prefix, and accepted payment modes
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Currency Code
            </label>
            <input
              type="text"
              value={settings.currency || "INR"}
              onChange={(e) =>
                setSettings({ ...settings, currency: e.target.value })
              }
              className={inputClasses}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              GST / Tax Rate (%)
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={settings.taxRate ?? 18}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  taxRate: parseFloat(e.target.value) || 0,
                })
              }
              className={inputClasses}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Invoice Prefix
            </label>
            <input
              type="text"
              value={settings.invoicePrefix || "INV-"}
              onChange={(e) =>
                setSettings({ ...settings, invoicePrefix: e.target.value })
              }
              className={inputClasses}
            />
          </div>
        </div>

        <div className="mt-5 border-t border-[#EFEDE6] pt-4">
          <label className="mb-2.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
            Accepted Payment Methods
          </label>
          <div className="flex flex-wrap gap-2">
            {STANDARD_PAYMENT_METHODS.map((method) => {
              const active = settings.paymentMethods?.includes(method);
              return (
                <button
                  key={method}
                  type="button"
                  onClick={() => handlePaymentToggle(method)}
                  className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? "border-[#1F3D2E] bg-[#1F3D2E] text-white shadow-2xs"
                      : "border-[#D9DDCE] bg-[#F8F6F0] text-[#4D5C4B] hover:border-[#B8C4B4] hover:text-[#1F3D2E]"
                  }`}
                >
                  {method.replace(/_/g, " ")}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Inventory & Scheduling Operations */}
      <section className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
        <div className="mb-5 flex items-center gap-3 border-b border-[#EFEDE6] pb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
            <Package size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#1F3D2E]">
              Inventory &amp; Scheduling Operations
            </h2>
            <p className="text-xs text-[#6B7468]">
              Stock alert thresholds, appointment slots, and system notifications
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Low Stock Warning Threshold
            </label>
            <input
              type="number"
              min="1"
              value={settings.lowStockThreshold ?? 10}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  lowStockThreshold: parseInt(e.target.value, 10) || 10,
                })
              }
              className={inputClasses}
            />
            <p className="mt-1 text-xs text-[#6B7468]">
              Triggers alerts when stock drops below this quantity.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#4D5C4B]">
              Default Appointment Slot (Minutes)
            </label>
            <select
              value={settings.appointmentSlotDurationMinutes ?? 30}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  appointmentSlotDurationMinutes:
                    parseInt(e.target.value, 10) || 30,
                })
              }
              className={inputClasses}
            >
              <option value="15">15 Minutes</option>
              <option value="30">30 Minutes</option>
              <option value="45">45 Minutes</option>
              <option value="60">60 Minutes (1 Hour)</option>
              <option value="90">90 Minutes (Panchakarma Procedure)</option>
            </select>
          </div>
        </div>

        <div className="mt-5 divide-y divide-[#EFEDE6] border-t border-[#EFEDE6] pt-2">
          <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
            <div>
              <p className="text-sm font-medium text-[#1F3D2E]">
                Inventory Low-Stock Alerts
              </p>
              <p className="text-xs text-[#6B7468]">
                Send alerts when herbal oils or medicines reach threshold
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.alertOnLowStock ?? true}
              onChange={(e) =>
                setSettings({ ...settings, alertOnLowStock: e.target.checked })
              }
              className="h-4 w-4 shrink-0 cursor-pointer rounded border-[#D9DDCE] accent-[#1F3D2E]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
            <div>
              <p className="text-sm font-medium text-[#1F3D2E]">
                Auto-confirm Appointments
              </p>
              <p className="text-xs text-[#6B7468]">
                Automatically approve booking requests without manual desk review
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoConfirmAppointments ?? false}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  autoConfirmAppointments: e.target.checked,
                })
              }
              className="h-4 w-4 shrink-0 cursor-pointer rounded border-[#D9DDCE] accent-[#1F3D2E]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5 pb-1">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-medium text-[#1F3D2E]">
                <BellRing size={14} className="text-[#A46A4C]" />
                <span>System Email Notifications</span>
              </div>
              <p className="text-xs text-[#6B7468]">
                Enable automated email dispatch for clinic events
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.sendEmailNotifications ?? true}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  sendEmailNotifications: e.target.checked,
                })
              }
              className="h-4 w-4 shrink-0 cursor-pointer rounded border-[#D9DDCE] accent-[#1F3D2E]"
            />
          </label>
        </div>
      </section>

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
              <span>Save Clinic Settings</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
