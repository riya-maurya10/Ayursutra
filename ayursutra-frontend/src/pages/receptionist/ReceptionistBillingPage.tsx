import { useEffect, useState, useMemo } from "react";
import {
  CreditCard,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  FileText,
  Printer,
  X,
} from "lucide-react";
import apiClient from "../../services/api/client";

interface BillingRecord {
  id: string;
  invoiceNumber: string;
  patientId: string;
  patientName: string;
  patientPhone?: string;
  packageName: string;
  planId?: string;
  totalAmount: number;
  discountAmount: number;
  taxAmount: number;
  finalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  paymentStatus: "PAID" | "PARTIALLY_PAID" | "PENDING";
  paymentMethod?: string;
  transactionRef?: string;
  invoiceDate?: string;
  notes?: string;
}

const PRESET_PACKAGES = [
  { name: "7-Day Rejuvenation Panchakarma", amount: 18500 },
  { name: "14-Day Chronic Joint & Spine Detox", amount: 34000 },
  { name: "21-Day Classical Shodhana Panchakarma", amount: 52000 },
  { name: "Single Shirodhara & Abhyanga Session", amount: 4500 },
  { name: "Ayurvedic Diet & Doctor Consultation Package", amount: 2500 },
];

export default function ReceptionistBillingPage() {
  const [bills, setBills] = useState<BillingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedBill, setSelectedBill] = useState<BillingRecord | null>(null);

  // Payment recording form
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState("UPI");
  const [payTxnRef, setPayTxnRef] = useState("");

  // Create Bill Form
  const [form, setForm] = useState({
    patientName: "",
    patientPhone: "",
    packageName: PRESET_PACKAGES[0].name,
    totalAmount: PRESET_PACKAGES[0].amount,
    discountAmount: 1000,
    paidAmount: 5000,
    paymentMethod: "UPI",
    notes: "Panchakarma admission package",
  });

  const fetchBills = async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const res = await apiClient.get("/billing");
      setBills(res.data?.data || []);
    } catch (err) {
      console.error("Failed to load billing records", err);
      setErrorMessage("Unable to load billing records. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBills();
  }, []);

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      const matchSearch =
        b.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        b.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        b.packageName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchStatus = statusFilter === "ALL" || b.paymentStatus === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [bills, searchTerm, statusFilter]);

  const totalRevenue = useMemo(() => {
    return bills.reduce((acc, b) => acc + (b.paidAmount || 0), 0);
  }, [bills]);

  const totalReceivables = useMemo(() => {
    return bills.reduce((acc, b) => acc + (b.balanceAmount || 0), 0);
  }, [bills]);

  const handleSelectPackage = (name: string) => {
    const pkg = PRESET_PACKAGES.find((p) => p.name === name);
    if (pkg) {
      setForm((prev) => ({
        ...prev,
        packageName: pkg.name,
        totalAmount: pkg.amount,
      }));
    }
  };

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    try {
      await apiClient.post("/billing", {
        ...form,
        patientId: "PAT-" + Math.floor(1000 + Math.random() * 9000),
        taxAmount: Math.round(form.totalAmount * 0.05),
      });
      setShowCreateModal(false);
      fetchBills();
    } catch (err: any) {
      console.error("Failed to generate bill", err);
      setErrorMessage(err?.response?.data?.message || "Failed to generate package invoice.");
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBill) return;
    setErrorMessage("");
    try {
      await apiClient.patch(`/billing/${selectedBill.id}/payment`, {
        paymentAmount: payAmount,
        paymentMethod: payMethod,
        transactionRef: payTxnRef,
      });
      setShowPaymentModal(false);
      fetchBills();
    } catch (err: any) {
      console.error("Failed to record payment", err);
      setErrorMessage(err?.response?.data?.message || "Failed to record payment.");
    }
  };

  const printReceipt = (bill: BillingRecord) => {
    const w = window.open("", "_blank", "width=650,height=750");
    if (!w) return;
    w.document.write(`
      <html>
        <head>
          <title>Receipt - ${bill.invoiceNumber}</title>
          <style>
            body { font-family: sans-serif; padding: 24px; color: #173d2d; }
            .header { border-bottom: 2px solid #24533f; padding-bottom: 12px; margin-bottom: 16px; }
            .title { font-size: 20px; font-weight: bold; }
            .meta { font-size: 12px; color: #556e5f; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 13px; }
            th, td { border: 1px solid #d8e2d4; padding: 8px 12px; text-align: left; }
            th { background: #f0f4ee; }
            .total { text-align: right; font-weight: bold; font-size: 15px; margin-top: 10px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="title">AyurSutra Wellness Hospital</div>
            <div class="meta">Panchakarma Treatment Receipt • ${bill.invoiceNumber}</div>
            <div class="meta">Date: ${bill.invoiceDate || new Date().toISOString().split("T")[0]}</div>
          </div>
          <p><strong>Patient Name:</strong> ${bill.patientName} (${bill.patientPhone || "—"})</p>
          <p><strong>Package:</strong> ${bill.packageName}</p>
          <table>
            <tr><th>Description</th><th>Amount (₹)</th></tr>
            <tr><td>Package Base Cost</td><td>₹${bill.totalAmount.toLocaleString()}</td></tr>
            <tr><td>Package Discount</td><td>- ₹${bill.discountAmount.toLocaleString()}</td></tr>
            <tr><td>Taxes (GST 5%)</td><td>₹${bill.taxAmount.toLocaleString()}</td></tr>
            <tr><td><strong>Total Payable</strong></td><td><strong>₹${bill.finalAmount.toLocaleString()}</strong></td></tr>
            <tr><td>Amount Received</td><td>₹${bill.paidAmount.toLocaleString()}</td></tr>
            <tr><td><strong>Balance Remaining</strong></td><td><strong>₹${bill.balanceAmount.toLocaleString()}</strong></td></tr>
          </table>
          <p><strong>Payment Status:</strong> ${bill.paymentStatus} via ${bill.paymentMethod || "UPI"}</p>
          <script>window.onload = function() { window.print(); };</script>
        </body>
      </html>
    `);
    w.document.close();
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4">
      {/* HEADER */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="mb-0.5 text-[10.5px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
            Accounts & Package Billing
          </p>
          <h1 className="font-serif text-2xl leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[26px]">
            Billing & Patient Invoices
          </h1>
          <p className="mt-0.5 text-[13px] font-normal leading-snug text-[#6B7468]">
            Manage Panchakarma packages, track advance tokens, and issue GST receipts.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex w-fit shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#1F3D2E] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition duration-150 hover:bg-[#173F32] cursor-pointer"
        >
          <Plus size={15} /> Create New Package Bill
        </button>
      </div>

      {/* ERROR BANNER */}
      {errorMessage && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-[#EBD8D8] bg-[#FAEEEE] px-3.5 py-2.5 text-xs font-medium text-[#9A5145]">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage("")}
            className="rounded-lg p-1 transition hover:bg-[#F3DFDF]"
            aria-label="Dismiss error"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* METRICS TILES */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col justify-between rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-3.5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2.5">
            <div>
              <span className="text-xs font-medium text-[#34765E]">
                Total Collected Revenue
              </span>
              <div className="mt-1 text-2xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                ₹{totalRevenue.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
              <CreditCard size={17} />
            </div>
          </div>
          <span className="mt-1.5 text-[11px] font-medium text-[#547366]">
            Received across all packages
          </span>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#EBD8D8] bg-[#FAEEEE] p-3.5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2.5">
            <div>
              <span className="text-xs font-medium text-[#9A5145]">
                Pending Receivables
              </span>
              <div className="mt-1 text-2xl font-semibold tracking-tight text-[#9A5145] tabular-nums">
                ₹{totalReceivables.toLocaleString("en-IN")}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3DFDF] text-[#9A5145]">
              <Clock size={17} />
            </div>
          </div>
          <span className="mt-1.5 text-[11px] font-medium text-[#8D5B52]">
            Due from active treatments
          </span>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA] p-3.5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2.5">
            <div>
              <span className="text-xs font-medium text-[#365F91]">
                Total Invoices Issued
              </span>
              <div className="mt-1 text-2xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                {bills.length}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
              <FileText size={17} />
            </div>
          </div>
          <span className="mt-1.5 text-[11px] font-medium text-[#546B87]">
            Verified billing accounts
          </span>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#DED6ED] bg-[#F0EDF7] p-3.5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-2.5">
            <div>
              <span className="text-xs font-medium text-[#76649A]">
                Settled Ratio
              </span>
              <div className="mt-1 text-2xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                {bills.length > 0
                  ? Math.round((bills.filter((b) => b.paymentStatus === "PAID").length / bills.length) * 100)
                  : 100}
                %
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E5DFF0] text-[#76649A]">
              <CheckCircle2 size={17} />
            </div>
          </div>
          <span className="mt-1.5 text-[11px] font-medium text-[#6B5D88]">
            Fully paid invoices
          </span>
        </div>
      </div>

      {/* TABLE CONTAINER */}
      <div className="overflow-hidden rounded-2xl border border-[#E7E1D5] bg-white shadow-xs">
        <div className="border-b border-[#E7E1D5] bg-[#FAF8F2] p-3.5">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:w-80">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6B8771]" />
              <input
                type="text"
                placeholder="Search invoice number, patient..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-[38px] w-full rounded-xl border border-[#D4E2D6] bg-white pl-9 pr-3.5 text-[13px] text-[#1F3D2E] shadow-2xs outline-none transition placeholder:text-[#8A948C] hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:ring-2 focus:ring-[#8EAF95]/25"
              />
            </div>

            <div className="flex w-full flex-wrap gap-1.5 lg:w-auto lg:justify-end">
              {[
                { value: "ALL", label: "All" },
                { value: "PAID", label: "Paid" },
                { value: "PARTIALLY_PAID", label: "Partially Paid" },
                { value: "PENDING", label: "Pending" },
              ].map((st) => (
                <button
                  key={st.value}
                  onClick={() => setStatusFilter(st.value)}
                  className={`inline-flex h-[38px] items-center rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
                    statusFilter === st.value
                      ? "border-[#1F3D2E] bg-[#1F3D2E] text-white shadow-xs"
                      : "border-[#D4E2D6] bg-[#EAF0E3]/80 text-[#315C46] hover:border-[#B8CEBC] hover:bg-[#EAF0E3]"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[920px] w-full text-left">
            <thead>
              <tr className="border-b border-[#E7E1D5] bg-[#EAF0E3]/65">
                <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Invoice #
                </th>
                <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Patient
                </th>
                <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Package Treatment
                </th>
                <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Total (₹)
                </th>
                <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Paid (₹)
                </th>
                <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Balance (₹)
                </th>
                <th className="px-4 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Status
                </th>
                <th className="px-4 py-2.5 text-right text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEBE0]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center">
                    <div className="mx-auto flex flex-col items-center">
                      <div className="mb-2.5 h-7 w-7 animate-spin rounded-full border-2 border-[#1F3D2E] border-t-transparent" />
                      <p className="text-[13px] font-medium text-[#1F3D2E]">
                        Loading billing records...
                      </p>
                      <p className="mt-0.5 text-xs text-[#6B7468]">
                        Retrieving package invoices, payments, and outstanding balances.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center">
                      <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4E2D6] bg-[#EAF0E3] text-[#1F3D2E]">
                        <CreditCard size={19} />
                      </div>
                      <p className="font-serif text-base font-semibold text-[#1F3D2E]">
                        No billing records found
                      </p>
                      <p className="mt-0.5 text-xs text-[#6B7468]">
                        Try adjusting your search query or payment status filter.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredBills.map((bill) => (
                  <tr key={bill.id} className="transition-colors hover:bg-[#FAF8F2]">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span className="inline-block rounded-md border border-[#E7E1D5] bg-[#FAF8F2] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1F3D2E]">
                        {bill.invoiceNumber}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <p className="text-[13px] font-semibold text-[#1F3D2E]">
                        {bill.patientName}
                      </p>
                      <span className="block text-[11px] font-normal text-[#6B7468]">
                        {bill.patientPhone || "—"}
                      </span>
                    </td>
                    <td className="max-w-[220px] px-4 py-2.5">
                      <p className="truncate text-[13px] font-medium text-[#4C5C4E]">
                        {bill.packageName}
                      </p>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-[13px] font-semibold text-[#1F3D2E] tabular-nums">
                      ₹{bill.finalAmount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-[13px] font-semibold text-[#34765E] tabular-nums">
                      ₹{bill.paidAmount.toLocaleString("en-IN")}
                    </td>
                    <td
                      className={`px-4 py-2.5 whitespace-nowrap text-[13px] font-semibold tabular-nums ${
                        bill.balanceAmount > 0 ? "text-[#9A5145]" : "text-[#6B8771]"
                      }`}
                    >
                      ₹{bill.balanceAmount.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                          bill.paymentStatus === "PAID"
                            ? "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
                            : bill.paymentStatus === "PARTIALLY_PAID"
                            ? "border-[#E5C896] bg-[#FDF6E9] text-[#A66B43]"
                            : "border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145]"
                        }`}
                      >
                        {bill.paymentStatus === "PAID" && <CheckCircle2 size={11} />}
                        {bill.paymentStatus === "PARTIALLY_PAID" && <Clock size={11} />}
                        {bill.paymentStatus.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {bill.balanceAmount > 0 && (
                          <button
                            onClick={() => {
                              setSelectedBill(bill);
                              setPayAmount(bill.balanceAmount);
                              setShowPaymentModal(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#C8DCCB] bg-[#EAF0E3]/80 px-2 py-1 text-[11px] font-semibold text-[#1F3D2E] transition hover:border-[#1F3D2E] hover:bg-[#1F3D2E] hover:text-white cursor-pointer"
                          >
                            <CreditCard size={12} /> Pay
                          </button>
                        )}
                        <button
                          onClick={() => printReceipt(bill)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DED9CE] bg-[#FAF8F2] px-2 py-1 text-[11px] font-semibold text-[#4C5C4E] transition hover:border-[#C8DCCB] hover:bg-white hover:text-[#1F3D2E] cursor-pointer"
                        >
                          <Printer size={12} /> Receipt
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE PACKAGE BILL MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F3D2E]/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#E7E1D5] bg-[#F8F6F0] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#E7E1D5] bg-[#F3EFE5] px-5 py-3.5">
              <div>
                <p className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-[#A46A4C]">
                  Package Billing
                </p>
                <h3 className="mt-0.5 font-serif text-lg font-semibold text-[#1F3D2E]">
                  Create Panchakarma Package Bill
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D4E2D6] bg-white text-[#6B7468] transition hover:bg-[#EAF0E3] hover:text-[#1F3D2E] cursor-pointer"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateBill} className="space-y-3.5 p-5">
              <div className="space-y-3 rounded-2xl border border-[#E7E1D5] bg-white p-3.5 shadow-2xs">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#6B8771]">
                  Patient Details
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#1F3D2E]">
                      Patient Full Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Smt. Meenakshi Sundaram"
                      value={form.patientName}
                      onChange={(e) => setForm({ ...form, patientName: e.target.value })}
                      className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3 py-2 text-[13px] text-[#1F3D2E] outline-none transition placeholder:text-[#8A948C] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#1F3D2E]">
                      Patient Phone
                    </label>
                    <input
                      type="text"
                      placeholder="+91 98765 43210"
                      value={form.patientPhone}
                      onChange={(e) => setForm({ ...form, patientPhone: e.target.value })}
                      className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3 py-2 text-[13px] text-[#1F3D2E] outline-none transition placeholder:text-[#8A948C] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-[#E7E1D5] bg-white p-3.5 shadow-2xs">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#6B8771]">
                  Package & Pricing
                </p>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F3D2E]">
                    Panchakarma Package Type
                  </label>
                  <select
                    value={form.packageName}
                    onChange={(e) => handleSelectPackage(e.target.value)}
                    className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3 py-2 text-[13px] font-medium text-[#1F3D2E] outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  >
                    {PRESET_PACKAGES.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name} (₹{p.amount.toLocaleString("en-IN")})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#1F3D2E]">
                      Base Amount (₹)
                    </label>
                    <input
                      type="number"
                      value={form.totalAmount}
                      onChange={(e) => setForm({ ...form, totalAmount: parseFloat(e.target.value) || 0 })}
                      className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3 py-2 text-[13px] font-medium text-[#1F3D2E] tabular-nums outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#1F3D2E]">
                      Discount (₹)
                    </label>
                    <input
                      type="number"
                      value={form.discountAmount}
                      onChange={(e) => setForm({ ...form, discountAmount: parseFloat(e.target.value) || 0 })}
                      className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3 py-2 text-[13px] font-medium text-[#1F3D2E] tabular-nums outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#34765E]">
                      Advance Paid (₹)
                    </label>
                    <input
                      type="number"
                      value={form.paidAmount}
                      onChange={(e) => setForm({ ...form, paidAmount: parseFloat(e.target.value) || 0 })}
                      className="w-full rounded-xl border border-[#CFE4D9] bg-[#EAF3EF]/70 px-3 py-2 text-[13px] font-bold text-[#34765E] tabular-nums outline-none transition focus:border-[#34765E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-[#E7E1D5] bg-white p-3.5 shadow-2xs">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#6B8771]">
                  Payment & Admission Notes
                </p>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F3D2E]">
                    Payment Method
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                    className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3 py-2 text-[13px] text-[#1F3D2E] outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  >
                    <option value="UPI">UPI / Google Pay / PhonePe</option>
                    <option value="CARD">Credit / Debit Card</option>
                    <option value="CASH">Cash at Reception Desk</option>
                    <option value="NET_BANKING">Net Banking / NEFT</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F3D2E]">
                    Admission Notes
                  </label>
                  <input
                    type="text"
                    placeholder="Notes on treatment days, oil charges included..."
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3 py-2 text-[13px] text-[#1F3D2E] outline-none transition placeholder:text-[#8A948C] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#1F3D2E] py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#173F32] cursor-pointer"
              >
                Generate Package Invoice
              </button>
            </form>
          </div>
        </div>
      )}

      {/* RECORD PAYMENT MODAL */}
      {showPaymentModal && selectedBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F3D2E]/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#E7E1D5] bg-[#F8F6F0] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#E7E1D5] bg-[#F3EFE5] px-5 py-3.5">
              <div>
                <p className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-[#A46A4C]">
                  Payment Collection
                </p>
                <h3 className="mt-0.5 font-serif text-lg font-semibold text-[#1F3D2E]">
                  Record Package Payment
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D4E2D6] bg-white text-[#6B7468] transition hover:bg-[#EAF0E3] hover:text-[#1F3D2E] cursor-pointer"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-3.5 p-5">
              <div className="rounded-2xl border border-[#E5C896] bg-[#FDF6E9] p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A66B43]">
                  Pending Balance Summary
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                  {selectedBill.patientName}
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#8A4F0F]">
                  Remaining Due:{" "}
                  <span className="text-sm font-bold text-[#9A5145] tabular-nums">
                    ₹{selectedBill.balanceAmount.toLocaleString("en-IN")}
                  </span>
                </p>
              </div>

              <div className="space-y-3 rounded-2xl border border-[#E7E1D5] bg-white p-3.5 shadow-2xs">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F3D2E]">
                    Payment Amount (₹)
                  </label>
                  <input
                    type="number"
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3.5 py-2.5 text-center text-base font-bold text-[#1F3D2E] tabular-nums outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F3D2E]">
                    Payment Mode
                  </label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3 py-2 text-[13px] text-[#1F3D2E] outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  >
                    <option value="UPI">UPI / QR Code</option>
                    <option value="CARD">Card POS</option>
                    <option value="CASH">Cash Received</option>
                    <option value="NET_BANKING">Net Banking Transfer</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#1F3D2E]">
                    Transaction Ref # (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. UPI-99882244"
                    value={payTxnRef}
                    onChange={(e) => setPayTxnRef(e.target.value)}
                    className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3 py-2 font-mono text-[13px] text-[#1F3D2E] outline-none transition placeholder:font-sans placeholder:text-[#8A948C] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#1F3D2E] py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#173F32] cursor-pointer"
              >
                Confirm Payment Receipt
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
