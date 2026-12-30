import { useState } from "react";
import { KeyRound, Lock } from "lucide-react";
import ChangePasswordModal from "./ChangePasswordModal";

interface AccountSecurityCardProps {
  subtitle?: string;
}

export default function AccountSecurityCard({
  subtitle = "Update your password to keep your AyurSutra account secure.",
}: AccountSecurityCardProps) {
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

  return (
    <>
      <section className="rounded-2xl border border-[#E5E2D9] bg-[#FFFDF9] p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
              <Lock size={18} />
            </div>

            <div>
              <h3 className="text-base font-semibold text-[#1F3D2E]">
                Account Security
              </h3>
              <p className="mt-0.5 text-xs text-[#6B7468] sm:text-sm">
                {subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsPasswordModalOpen(true)}
            className="inline-flex w-fit shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-[#D9DDCE] bg-white px-4 py-2.5 text-xs font-semibold text-[#1F3D2E] shadow-2xs transition hover:border-[#1F3D2E] hover:bg-[#EAF0E3]"
          >
            <KeyRound size={15} />
            <span>Change Password</span>
          </button>
        </div>
      </section>

      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />
    </>
  );
}
