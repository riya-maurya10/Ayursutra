import { useState } from "react";
import { Building2, SlidersHorizontal } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import ClinicSettingsForm from "../../components/settings/ClinicSettingsForm";
import UserSettingsForm from "../../components/settings/UserSettingsForm";
import AccountSecurityCard from "../../components/profile/AccountSecurityCard";

type SettingsScope = "clinic" | "preferences";

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeScope, setActiveScope] = useState<SettingsScope>("clinic");

  return (
    <div className="flex min-h-screen bg-[#F8F6F0]">
      <Sidebar
        role="ADMIN"
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:ml-72">
        <Topbar
          title="Admin Settings"
          subtitle="Manage clinic configurations, administrator preferences, and account security"
          userName={user?.fullName}
          role={user?.role}
          userEmail={user?.email}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="flex-1 p-5 sm:p-6 lg:p-8">
          <div className="w-full space-y-5">
            {/* Compact Header + Scope Switcher */}
            <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
                  CLINIC &amp; ACCOUNT
                </p>
                <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[30px]">
                  Settings
                </h1>
                <p className="mt-1 text-sm text-[#6B7468]">
                  Configure clinic operations, personal administrator preferences, and password security.
                </p>
              </div>

              <div className="inline-flex w-fit rounded-xl border border-[#DCE2D4] bg-white p-1 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setActiveScope("clinic")}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    activeScope === "clinic"
                      ? "bg-[#1F3D2E] text-white shadow-2xs"
                      : "text-[#5C665B] hover:bg-[#F3F6EF] hover:text-[#1F3D2E]"
                  }`}
                >
                  <Building2 size={15} />
                  <span>Clinic Settings</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveScope("preferences")}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    activeScope === "preferences"
                      ? "bg-[#1F3D2E] text-white shadow-2xs"
                      : "text-[#5C665B] hover:bg-[#F3F6EF] hover:text-[#1F3D2E]"
                  }`}
                >
                  <SlidersHorizontal size={15} />
                  <span>My Preferences</span>
                </button>
              </div>
            </section>

            {activeScope === "clinic" ? (
              <ClinicSettingsForm />
            ) : (
              <UserSettingsForm role="ADMIN" />
            )}

            <AccountSecurityCard />
          </div>
        </main>
      </div>
    </div>
  );
}
