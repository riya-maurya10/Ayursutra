import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import UserSettingsForm from "../../components/settings/UserSettingsForm";
import AccountSecurityCard from "../../components/profile/AccountSecurityCard";

export default function ReceptionistSettingsPage() {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-[#F8F6F0]">
      <Sidebar
        role="RECEPTIONIST"
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:ml-72">
        <Topbar
          title="Receptionist Settings"
          subtitle="Manage your front desk preferences, alert subscriptions, and account security"
          userName={user?.fullName}
          role={user?.role}
          userEmail={user?.email}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="flex-1 p-5 sm:p-6 lg:p-8">
          <div className="w-full space-y-5">
            <section>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#A46A4C]">
                FRONT DESK &amp; ACCOUNT
              </p>
              <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-[#1F3D2E] sm:text-[30px]">
                Settings
              </h1>
              <p className="mt-1 text-sm text-[#6B7468]">
                Manage display formats, appointment and billing alerts, desk hours, and password security.
              </p>
            </section>

            <UserSettingsForm role="RECEPTIONIST" />

            <AccountSecurityCard />
          </div>
        </main>
      </div>
    </div>
  );
}
