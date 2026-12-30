import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Calendar,
  Info,
  Leaf,
  Mail,
  Phone,
  Send,
} from "lucide-react";

const PROJECT_DETAILS = [
  { label: "Project Name", value: "AyurSutra", icon: Leaf },
  { label: "Project Type", value: "Academic Major Project", icon: BookOpen },
  { label: "Institution", value: "KIET Group of Institutions", icon: Building2 },
  { label: "Academic Session", value: "2023–2027", icon: Calendar },
  { label: "Email", value: "Coming Soon", icon: Mail },
  { label: "Phone", value: "Coming Soon", icon: Phone },
];

function ContactPage() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    subject: "",
    message: "",
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
  };

  return (
    <div className="min-h-screen bg-[#F7F6F0] text-[#173D2D]">
      {/* Header */}
      <header className="border-b border-[#D9DDCE] bg-[#F7F6F0]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5 lg:px-10">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex cursor-pointer items-center gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1F3D2E] text-white">
              <Leaf size={19} />
            </div>

            <div className="text-left">
              <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#71834F]">
                AyurSutra
              </p>
              <p className="text-sm font-semibold text-[#1F3D2E]">
                Panchakarma &amp; Wellness
              </p>
            </div>
          </button>

          <Link
            to="/"
            className="flex items-center gap-2 rounded-full border border-[#C8CCBF] bg-white px-4 py-2.5 text-sm font-medium text-[#36533F] transition hover:bg-[#F0F2EA]"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-6 py-12 lg:px-10 lg:py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#71834F]">
            Contact AyurSutra
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-[#173D2D] sm:text-5xl">
            Get in Touch
          </h1>
          <p className="mt-4 text-sm leading-7 text-[#59665C] sm:text-base">
            Have questions about AyurSutra, its features, or the project?
            We&apos;d be happy to hear from you.
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          {/* Project & Contact Information */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#DCE0D3] bg-[#FFFDF8] p-6 shadow-xs">
              <h2 className="text-lg font-semibold text-[#173D2D]">
                Project &amp; Contact Details
              </h2>
              <p className="mt-1 text-xs leading-6 text-[#667168]">
                Academic project overview and upcoming communication channels
              </p>

              <div className="mt-6 space-y-5 text-sm">
                {PROJECT_DETAILS.map((item, index) => {
                  const IconComponent = item.icon;
                  const isComingSoon = item.value === "Coming Soon";
                  return (
                    <div
                      key={item.label}
                      className={`flex items-start gap-3.5 ${
                        index > 0 ? "border-t border-[#ECEFE6] pt-5" : ""
                      }`}
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF0E3] text-[#1F3D2E]">
                        <IconComponent size={18} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#71834F]">
                          {item.label}
                        </p>
                        <p
                          className={`mt-0.5 font-semibold ${
                            isComingSoon ? "text-[#667168]" : "text-[#173D2D]"
                          }`}
                        >
                          {item.value}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-[#DCE0D3] bg-[#EDEFE5] p-5 text-xs leading-6 text-[#59665C]">
              Already a registered patient?{" "}
              <Link
                to="/login"
                className="font-semibold text-[#173D2D] underline underline-offset-4 hover:text-[#71834F]"
              >
                Login to your portal
              </Link>{" "}
              to book consultations or view your therapy schedule.
            </div>
          </div>

          {/* Enquiry Form */}
          <div className="rounded-2xl border border-[#DCE0D3] bg-[#FFFDF8] p-6 shadow-xs sm:p-8">
            <h2 className="text-lg font-semibold text-[#173D2D]">
              Send an Enquiry
            </h2>
            <p className="mt-1 text-xs leading-6 text-[#667168]">
              Enquiry submission will be available soon.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#31483C]"
                  >
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="contact-name"
                    name="fullName"
                    type="text"
                    value={formData.fullName}
                    onChange={handleChange}
                    autoComplete="off"
                    placeholder="Enter your name"
                    className="w-full rounded-xl border border-[#D7D9CF] bg-white px-4 py-3 text-sm text-[#173D2D] outline-none transition placeholder:text-[#9AA198] focus:border-[#71834F] focus:ring-2 focus:ring-[#71834F]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#31483C]"
                  >
                    Your Email <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    autoComplete="off"
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#D7D9CF] bg-white px-4 py-3 text-sm text-[#173D2D] outline-none transition placeholder:text-[#9AA198] focus:border-[#71834F] focus:ring-2 focus:ring-[#71834F]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-subject"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#31483C]"
                >
                  Subject <span className="text-red-600">*</span>
                </label>
                <input
                  id="contact-subject"
                  name="subject"
                  type="text"
                  value={formData.subject}
                  onChange={handleChange}
                  autoComplete="off"
                  placeholder="Enter enquiry subject"
                  className="w-full rounded-xl border border-[#D7D9CF] bg-white px-4 py-3 text-sm text-[#173D2D] outline-none transition placeholder:text-[#9AA198] focus:border-[#71834F] focus:ring-2 focus:ring-[#71834F]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#31483C]"
                >
                  Message <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={4}
                  value={formData.message}
                  onChange={handleChange}
                  placeholder="Write your message here..."
                  className="w-full rounded-xl border border-[#D7D9CF] bg-white px-4 py-3 text-sm text-[#173D2D] outline-none transition placeholder:text-[#9AA198] focus:border-[#71834F] focus:ring-2 focus:ring-[#71834F]/15"
                />
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-[#DCE0D3] bg-[#EDEFE5] px-4 py-3 text-xs leading-5 text-[#59665C]">
                <Info size={15} className="mt-0.5 shrink-0 text-[#71834F]" />
                <span>Enquiry submission will be available soon.</span>
              </div>

              <button
                type="submit"
                disabled
                aria-disabled="true"
                className="inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-full bg-[#173D2D]/60 px-6 py-3.5 text-sm font-semibold text-white transition"
              >
                <Send size={15} />
                <span>Send Enquiry</span>
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#D9DDCE] bg-[#F1F1E9]">
        <div className="mx-auto max-w-6xl px-6 py-7 text-center">
          <p className="text-xs text-[#7A8175]">
            © {new Date().getFullYear()} AyurSutra. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default ContactPage;
