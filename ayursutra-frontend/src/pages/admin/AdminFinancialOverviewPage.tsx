import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Info,
  Loader2,
  TrendingUp,
  Wallet,
} from "lucide-react";

import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import apiClient from "../../services/api/client";

interface BillingRecord {
  id: string;
  invoiceNumber: string;
  patientId?: string;
  patientName: string;
  patientPhone?: string;
  packageName: string;
  planId?: string;
  totalAmount?: number;
  discountAmount?: number;
  taxAmount?: number;
  finalAmount?: number;
  paidAmount?: number;
  balanceAmount?: number;
  paymentStatus?: string;
  paymentMethod?: string;
  transactionRef?: string;
  invoiceDate?: string;
  createdAt?: string;
  updatedAt?: string;
  notes?: string;
}

type DateFilter =
  | "TODAY"
  | "THIS_WEEK"
  | "THIS_MONTH"
  | "LAST_3_MONTHS"
  | "LAST_6_MONTHS"
  | "ALL";

const normalizeStatus = (status?: string) =>
  (status ?? "").trim().toUpperCase().replace(/[\s-]+/g, "_");

const isCancelledBill = (bill: BillingRecord) => {
  const status = normalizeStatus(bill.paymentStatus);
  return status === "CANCELLED" || status === "CANCELED";
};

const getCollectedAmount = (bill: BillingRecord) => {
  if (isCancelledBill(bill)) return 0;

  const status = normalizeStatus(bill.paymentStatus);
  if (status === "UNPAID") return 0;

  const paid = Number(bill.paidAmount ?? 0);
  return Number.isFinite(paid) && paid > 0 ? paid : 0;
};

const getPendingAmount = (bill: BillingRecord) => {
  if (isCancelledBill(bill)) return 0;

  if (normalizeStatus(bill.paymentStatus) === "PAID") return 0;

  const balance = Number(bill.balanceAmount ?? 0);
  return Number.isFinite(balance) && balance > 0 ? balance : 0;
};

const parseActivityDate = (bill: BillingRecord): Date | null => {
  const raw = bill.updatedAt || bill.invoiceDate || bill.createdAt;
  if (!raw) return null;

  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T00:00:00`)
    : new Date(raw);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const isSameDay = (date: Date, target: Date) =>
  date.getFullYear() === target.getFullYear() &&
  date.getMonth() === target.getMonth() &&
  date.getDate() === target.getDate();

const isWithinRange = (date: Date | null, filter: DateFilter, now: Date) => {
  if (filter === "ALL") return true;
  if (!date) return false;

  if (filter === "TODAY") {
    return isSameDay(date, now);
  }

  if (filter === "THIS_WEEK") {
    const currentDay = now.getDay();
    const diffToMonday = currentDay === 0 ? 6 : currentDay - 1;

    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(now.getDate() - diffToMonday);

    const end = new Date(start);
    end.setDate(start.getDate() + 7);

    return date >= start && date < end;
  }

  if (filter === "THIS_MONTH") {
    return (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth()
    );
  }

  if (filter === "LAST_3_MONTHS" || filter === "LAST_6_MONTHS") {
    const monthsBack = filter === "LAST_3_MONTHS" ? 2 : 5;
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setMonth(start.getMonth() - monthsBack);
    start.setDate(1);

    return date >= start && date <= now;
  }

  return true;
};

const formatDate = (date: Date | null) => {
  if (!date) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatPaymentMethod = (method?: string) => {
  const normalized = normalizeStatus(method);
  switch (normalized) {
    case "UPI":
      return "UPI";
    case "CARD":
      return "Card";
    case "CASH":
      return "Cash";
    case "NET_BANKING":
      return "Net Banking";
    default:
      return method?.trim() ? method : "Not Recorded";
  }
};

const getMethodStyle = (methodKey: string) => {
  switch (methodKey) {
    case "UPI":
      return {
        badge: "border-[#DED6ED] bg-[#F0EDF7] text-[#76649A]",
        bar: "bg-[#76649A]",
      };
    case "CARD":
      return {
        badge: "border-[#D5E1F0] bg-[#EEF3FA] text-[#365F91]",
        bar: "bg-[#365F91]",
      };
    case "CASH":
      return {
        badge: "border-[#E9DCC8] bg-[#F5EFE5] text-[#936B43]",
        bar: "bg-[#936B43]",
      };
    case "NET_BANKING":
      return {
        badge: "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]",
        bar: "bg-[#34765E]",
      };
    default:
      return {
        badge: "border-[#D4E2D6] bg-[#EAF0E3] text-[#4C5C4E]",
        bar: "bg-[#6B8771]",
      };
  }
};

export default function AdminFinancialOverviewPage() {
  const [bills, setBills] = useState<BillingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dateFilter, setDateFilter] = useState<DateFilter>("ALL");

  useEffect(() => {
    const fetchBilling = async () => {
      try {
        setLoading(true);
        setError("");
        const response = await apiClient.get("/billing");
        const data = response.data?.data ?? response.data ?? [];
        setBills(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Failed to fetch financial overview data:", err);
        setError("Unable to load financial data. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchBilling();
  }, []);

  const now = useMemo(() => new Date(), []);

  const activeBills = useMemo(
    () => bills.filter((bill) => !isCancelledBill(bill)),
    [bills]
  );

  // Core KPI Summary Cards (actual received payments + genuinely outstanding amounts)
  const summaryMetrics = useMemo(() => {
    let totalRevenue = 0;
    let todayRevenue = 0;
    let monthlyRevenue = 0;
    let pendingPayments = 0;
    let payingInvoices = 0;
    let todayPayingCount = 0;
    let pendingInvoicesCount = 0;

    activeBills.forEach((bill) => {
      const collected = getCollectedAmount(bill);
      const pending = getPendingAmount(bill);
      const activityDate = parseActivityDate(bill);

      if (collected > 0) {
        totalRevenue += collected;
        payingInvoices += 1;

        if (activityDate && isSameDay(activityDate, now)) {
          todayRevenue += collected;
          todayPayingCount += 1;
        }

        if (
          activityDate &&
          activityDate.getFullYear() === now.getFullYear() &&
          activityDate.getMonth() === now.getMonth()
        ) {
          monthlyRevenue += collected;
        }
      }

      if (pending > 0) {
        pendingPayments += pending;
        pendingInvoicesCount += 1;
      }
    });

    return {
      totalRevenue,
      todayRevenue,
      monthlyRevenue,
      pendingPayments,
      payingInvoices,
      todayPayingCount,
      pendingInvoicesCount,
    };
  }, [activeBills, now]);

  const paidRecordsInRange = useMemo(() => {
    return activeBills
      .filter((bill) => {
        if (getCollectedAmount(bill) <= 0) return false;
        return isWithinRange(parseActivityDate(bill), dateFilter, now);
      })
      .sort((a, b) => {
        const timeA = parseActivityDate(a)?.getTime() ?? 0;
        const timeB = parseActivityDate(b)?.getTime() ?? 0;
        return timeB - timeA;
      });
  }, [activeBills, dateFilter, now]);

  const monthlyTrend = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; amount: number; count: number }
    >();

    paidRecordsInRange.forEach((bill) => {
      const date = parseActivityDate(bill);
      if (!date) return;

      const year = date.getFullYear();
      const month = date.getMonth();
      const key = `${year}-${String(month + 1).padStart(2, "0")}`;
      const label = date.toLocaleDateString("en-IN", {
        month: "short",
        year: "numeric",
      });

      if (!map.has(key)) {
        map.set(key, { key, label, amount: 0, count: 0 });
      }

      const bucket = map.get(key)!;
      bucket.amount += getCollectedAmount(bill);
      bucket.count += 1;
    });

    return Array.from(map.values()).sort((a, b) =>
      a.key.localeCompare(b.key)
    );
  }, [paidRecordsInRange]);

  const maxMonthlyRevenue = useMemo(() => {
    return monthlyTrend.reduce((max, item) => Math.max(max, item.amount), 0);
  }, [monthlyTrend]);

  const paymentMethodBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; amount: number; count: number }
    >();

    let totalInRange = 0;

    paidRecordsInRange.forEach((bill) => {
      const collected = getCollectedAmount(bill);
      const rawMethod = normalizeStatus(bill.paymentMethod);
      const key = rawMethod || "UNSPECIFIED";
      const label = formatPaymentMethod(bill.paymentMethod);

      if (!map.has(key)) {
        map.set(key, { key, label, amount: 0, count: 0 });
      }

      const item = map.get(key)!;
      item.amount += collected;
      item.count += 1;
      totalInRange += collected;
    });

    return {
      totalInRange,
      items: Array.from(map.values()).sort((a, b) => b.amount - a.amount),
    };
  }, [paidRecordsInRange]);

  const currentMonthLabel = now.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const dateFilterLabel: Record<DateFilter, string> = {
    TODAY: "Today",
    THIS_WEEK: "This Week",
    THIS_MONTH: "This Month",
    LAST_3_MONTHS: "Last 3 Months",
    LAST_6_MONTHS: "Last 6 Months",
    ALL: "All Time",
  };

  return (
    <div className="flex min-h-screen bg-[#F8F6F0]">
      <Sidebar role="ADMIN" />

      <div className="flex min-w-0 flex-1 flex-col lg:ml-72">
        <Topbar
          title="Admin Portal"
          userName="Riya Maurya"
          role="ADMIN"
        />

        <main className="flex-1 p-5 md:p-8">
          <div className="mx-auto max-w-[1500px] space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
                  Revenue Analytics
                </p>

                <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
                  Financial Overview
                </h1>

                <p className="mt-2 text-sm font-normal leading-relaxed text-[#6B7468]">
                  Track actual collected payments, revenue trends, payment methods, and pending balances.
                </p>
              </div>

              <div className="relative w-full sm:w-auto">
                <CalendarDays
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B8771]"
                />

                <select
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value as DateFilter)}
                  className="h-11 w-full min-w-[185px] appearance-none rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] pl-10 pr-8 text-sm font-medium text-[#1F3D2E] shadow-2xs outline-none transition hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25 cursor-pointer sm:w-auto"
                >
                  <option value="ALL">All Time</option>
                  <option value="TODAY">Today</option>
                  <option value="THIS_WEEK">This Week</option>
                  <option value="THIS_MONTH">This Month</option>
                  <option value="LAST_3_MONTHS">Last 3 Months</option>
                  <option value="LAST_6_MONTHS">Last 6 Months</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="flex min-h-[440px] items-center justify-center rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] shadow-xs">
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3]">
                    <Loader2 size={24} className="animate-spin text-[#1F3D2E]" />
                  </div>
                  <p className="text-sm font-medium text-[#1F3D2E]">
                    Loading financial overview...
                  </p>
                  <p className="text-xs text-[#6B7468]">
                    Calculating collected revenue, monthly trends, and receivables.
                  </p>
                </div>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#EBD8D8] bg-[#FAEEEE] p-10 text-center shadow-xs">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3DFDF] text-[#9A5145]">
                  <Activity size={20} />
                </div>
                <p className="text-sm font-medium text-[#9A5145]">{error}</p>
              </div>
            ) : (
              <>
                {/* 4 Summary Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="flex flex-col justify-between rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[#34765E]">
                          Total Revenue
                        </p>
                        <p className="mt-2 text-3xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                          ₹{summaryMetrics.totalRevenue.toLocaleString("en-IN")}
                        </p>
                      </div>
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
                        <Wallet size={20} />
                      </div>
                    </div>
                    <p className="mt-3 text-xs font-medium text-[#547366]">
                      From {summaryMetrics.payingInvoices} paying invoice
                      {summaryMetrics.payingInvoices === 1 ? "" : "s"}
                    </p>
                  </div>

                  <div className="flex flex-col justify-between rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[#365F91]">
                          Today&apos;s Revenue
                        </p>
                        <p className="mt-2 text-3xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                          ₹{summaryMetrics.todayRevenue.toLocaleString("en-IN")}
                        </p>
                      </div>
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
                        <CreditCard size={20} />
                      </div>
                    </div>
                    <p className="mt-3 text-xs font-medium text-[#546B87]">
                      {summaryMetrics.todayPayingCount} payment record
                      {summaryMetrics.todayPayingCount === 1 ? "" : "s"} today
                    </p>
                  </div>

                  <div className="flex flex-col justify-between rounded-2xl border border-[#DED6ED] bg-[#F0EDF7] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[#76649A]">
                          Monthly Revenue
                        </p>
                        <p className="mt-2 text-3xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                          ₹{summaryMetrics.monthlyRevenue.toLocaleString("en-IN")}
                        </p>
                      </div>
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E5DFF0] text-[#76649A]">
                        <TrendingUp size={20} />
                      </div>
                    </div>
                    <p className="mt-3 text-xs font-medium text-[#6B5D88]">
                      {currentMonthLabel}
                    </p>
                  </div>

                  <div className="flex flex-col justify-between rounded-2xl border border-[#EBD8D8] bg-[#FAEEEE] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-[#9A5145]">
                          Pending Payments
                        </p>
                        <p className="mt-2 text-3xl font-semibold tracking-tight text-[#9A5145] tabular-nums">
                          ₹{summaryMetrics.pendingPayments.toLocaleString("en-IN")}
                        </p>
                      </div>
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3DFDF] text-[#9A5145]">
                        <Clock size={20} />
                      </div>
                    </div>
                    <p className="mt-3 text-xs font-medium text-[#8D5B52]">
                      Across {summaryMetrics.pendingInvoicesCount} pending / partial invoice
                      {summaryMetrics.pendingInvoicesCount === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>

                {/* Trend Chart + Payment Method Breakdown */}
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.35fr_0.85fr]">
                  {/* Monthly Revenue Trend */}
                  <section className="rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] p-6 shadow-xs">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="font-serif text-lg font-semibold text-[#1F3D2E]">
                          Monthly Revenue Trend
                        </h2>
                        <p className="mt-1 text-sm text-[#6B7468]">
                          Collected payments grouped by month ({dateFilterLabel[dateFilter]})
                        </p>
                      </div>

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C8DCCB] bg-[#EAF0E3] text-[#1F3D2E]">
                        <TrendingUp size={19} />
                      </div>
                    </div>

                    {monthlyTrend.length === 0 ? (
                      <div className="mt-6 rounded-2xl border border-dashed border-[#C8DCCB] bg-white/70 px-6 py-12 text-center">
                        <p className="text-sm font-medium text-[#6B7468]">
                          No received payments found for {dateFilterLabel[dateFilter].toLowerCase()}.
                        </p>
                      </div>
                    ) : (
                      <div className="mt-6 space-y-4">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                          {monthlyTrend.map((month) => {
                            const heightPercent =
                              maxMonthlyRevenue > 0
                                ? Math.max(12, Math.round((month.amount / maxMonthlyRevenue) * 100))
                                : 0;

                            return (
                              <div
                                key={month.key}
                                className="flex flex-col justify-between rounded-2xl border border-[#E7E1D5] bg-white p-3.5"
                              >
                                <div className="flex h-32 items-end justify-center rounded-xl bg-[#F8F6F0] px-3 pt-3 pb-2">
                                  <div
                                    className="w-full max-w-[36px] rounded-t-lg bg-[#1F3D2E] transition-all duration-300"
                                    style={{ height: `${heightPercent}%` }}
                                    title={`${month.label}: ₹${month.amount.toLocaleString("en-IN")}`}
                                  />
                                </div>

                                <div className="mt-3 text-center">
                                  <p className="text-xs font-semibold text-[#1F3D2E]">
                                    {month.label}
                                  </p>
                                  <p className="mt-0.5 text-xs font-semibold text-[#34765E] tabular-nums">
                                    ₹{month.amount.toLocaleString("en-IN")}
                                  </p>
                                  <p className="mt-0.5 text-[10px] text-[#6B7468]">
                                    {month.count} receipt{month.count === 1 ? "" : "s"}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </section>

                  {/* Payment Method Breakdown */}
                  <section className="rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] p-6 shadow-xs">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="font-serif text-lg font-semibold text-[#1F3D2E]">
                          Payment Method Breakdown
                        </h2>
                        <p className="mt-1 text-sm text-[#6B7468]">
                          Share of collected revenue ({dateFilterLabel[dateFilter]})
                        </p>
                      </div>

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DED6ED] bg-[#F0EDF7] text-[#76649A]">
                        <CreditCard size={19} />
                      </div>
                    </div>

                    {paymentMethodBreakdown.items.length === 0 ? (
                      <div className="mt-6 rounded-2xl border border-dashed border-[#C8DCCB] bg-white/70 px-6 py-12 text-center">
                        <p className="text-sm font-medium text-[#6B7468]">
                          No payment method data available in this range.
                        </p>
                      </div>
                    ) : (
                      <div className="mt-6 space-y-3">
                        {paymentMethodBreakdown.items.map((method) => {
                          const share =
                            paymentMethodBreakdown.totalInRange > 0
                              ? Math.round(
                                  (method.amount / paymentMethodBreakdown.totalInRange) * 100
                                )
                              : 0;
                          const style = getMethodStyle(method.key);

                          return (
                            <div
                              key={method.key}
                              className="rounded-xl border border-[#E7E1D5] bg-white p-4"
                            >
                              <div className="flex items-center justify-between gap-3">
                                <span
                                  className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.badge}`}
                                >
                                  {method.label}
                                </span>

                                <span className="text-sm font-semibold text-[#1F3D2E] tabular-nums">
                                  ₹{method.amount.toLocaleString("en-IN")}
                                </span>
                              </div>

                              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EFEBE0]">
                                <div
                                  className={`h-full rounded-full ${style.bar} transition-all duration-300`}
                                  style={{ width: `${share}%` }}
                                />
                              </div>

                              <div className="mt-2 flex items-center justify-between text-[11px] text-[#6B7468]">
                                <span>
                                  {method.count} payment record{method.count === 1 ? "" : "s"}
                                </span>
                                <span className="font-semibold text-[#1F3D2E] tabular-nums">
                                  {share}%
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </div>

                {/* Recent Transactions Table */}
                <section className="overflow-hidden rounded-2xl border border-[#E7E1D5] bg-white shadow-xs">
                  <div className="border-b border-[#E7E1D5] bg-[#FAF8F2] px-6 py-4">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h2 className="font-serif text-lg font-semibold text-[#1F3D2E]">
                          Recent Transactions
                        </h2>
                        <p className="text-xs text-[#6B7468]">
                          Paid and partially paid invoices excluding unpaid and cancelled bills
                        </p>
                      </div>

                      <span className="w-fit rounded-full border border-[#C8DCCB] bg-[#EAF0E3] px-3 py-1 text-xs font-semibold text-[#1F3D2E]">
                        {paidRecordsInRange.length} transaction
                        {paidRecordsInRange.length === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>

                  {paidRecordsInRange.length === 0 ? (
                    <div className="px-6 py-14 text-center">
                      <p className="text-sm font-medium text-[#6B7468]">
                        No collected transactions match the selected date filter.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-[920px] w-full text-left">
                        <thead>
                          <tr className="border-b border-[#E7E1D5] bg-[#EAF0E3]/65">
                            <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                              Invoice #
                            </th>
                            <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                              Patient
                            </th>
                            <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                              Package
                            </th>
                            <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                              Date
                            </th>
                            <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                              Method
                            </th>
                            <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                              Status
                            </th>
                            <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                              Received (₹)
                            </th>
                            <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                              Due (₹)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EFEBE0]">
                          {paidRecordsInRange.slice(0, 20).map((bill) => {
                            const collected = getCollectedAmount(bill);
                            const pending = getPendingAmount(bill);
                            const status = normalizeStatus(bill.paymentStatus);
                            const methodStyle = getMethodStyle(
                              normalizeStatus(bill.paymentMethod) || "UNSPECIFIED"
                            );

                            return (
                              <tr key={bill.id} className="transition-colors hover:bg-[#FAF8F2]">
                                <td className="px-5 py-3.5 whitespace-nowrap">
                                  <span className="inline-block rounded-md border border-[#E7E1D5] bg-[#FAF8F2] px-2.5 py-1 font-mono text-xs font-semibold text-[#1F3D2E]">
                                    {bill.invoiceNumber}
                                  </span>
                                </td>
                                <td className="px-5 py-3.5">
                                  <p className="text-sm font-semibold text-[#1F3D2E]">
                                    {bill.patientName}
                                  </p>
                                  {bill.patientPhone && (
                                    <p className="text-xs text-[#6B7468]">{bill.patientPhone}</p>
                                  )}
                                </td>
                                <td className="max-w-[220px] px-5 py-3.5">
                                  <p className="truncate text-sm text-[#4C5C4E]">
                                    {bill.packageName}
                                  </p>
                                </td>
                                <td className="px-5 py-3.5 whitespace-nowrap text-xs font-medium text-[#4C5C4E]">
                                  {formatDate(parseActivityDate(bill))}
                                </td>
                                <td className="px-5 py-3.5 whitespace-nowrap">
                                  <span
                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${methodStyle.badge}`}
                                  >
                                    {formatPaymentMethod(bill.paymentMethod)}
                                  </span>
                                </td>
                                <td className="px-5 py-3.5 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                      status === "PAID"
                                        ? "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
                                        : "border-[#E5C896] bg-[#FDF6E9] text-[#A66B43]"
                                    }`}
                                  >
                                    {status === "PAID" ? (
                                      <CheckCircle2 size={12} />
                                    ) : (
                                      <Clock size={12} />
                                    )}
                                    {(bill.paymentStatus || "PARTIALLY_PAID").replace("_", " ")}
                                  </span>
                                </td>
                                <td className="px-5 py-3.5 text-right whitespace-nowrap text-sm font-semibold text-[#34765E] tabular-nums">
                                  ₹{collected.toLocaleString("en-IN")}
                                </td>
                                <td
                                  className={`px-5 py-3.5 text-right whitespace-nowrap text-sm font-semibold tabular-nums ${
                                    pending > 0 ? "text-[#9A5145]" : "text-[#6B8771]"
                                  }`}
                                >
                                  ₹{pending.toLocaleString("en-IN")}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Data Source Note */}
                <div className="flex items-start gap-3.5 rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3]/60 px-5 py-4">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#C8DCCB] bg-white text-[#1F3D2E]">
                    <Info size={16} />
                  </div>

                  <p className="text-xs leading-5 text-[#4C5C4E]">
                    Revenue figures are derived from collected invoice payments via{" "}
                    <span className="font-mono">GET /api/billing</span>, excluding unpaid and
                    cancelled invoices. Because the current backend stores cumulative invoice payment
                    totals without a separate per-installment ledger, multi-installment invoices
                    reflect their latest payment method and update date.
                  </p>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
