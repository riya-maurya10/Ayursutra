import { Outlet } from "react-router-dom";

import DashboardLayout from "./DashboardLayout";

function ReceptionistLayout() {
  return (
    <DashboardLayout
      role="RECEPTIONIST"
      title="Receptionist Workspace"
      subtitle="Manage patients, scheduling and daily operations."
    >
      <div className="min-h-[calc(100vh-5rem)] overflow-y-auto bg-[#F8F6F0] px-5 pt-4 pb-6 md:px-8 md:pt-5 md:pb-8">
        <Outlet />
      </div>
    </DashboardLayout>
  );
}

export default ReceptionistLayout;