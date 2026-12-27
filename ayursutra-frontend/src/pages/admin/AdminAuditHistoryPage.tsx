import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  ChevronDown,
  Clock3,
  Eye,
  FileClock,
  Filter,
  Loader2,
  Search,
  UserRound,
  X,
} from "lucide-react";

import Sidebar from "../../components/dashboard/Sidebar";
import Topbar from "../../components/dashboard/Topbar";
import apiClient from "../../services/api/client";

interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data: T;
}

interface AuditLog {
  id: string;

  userId?: string;
  userName?: string;
  username?: string;
  userEmail?: string;
  userRole?: string;

  action?: string;
  entityType?: string;
  entityId?: string;
  description?: string;

  createdAt?: string;
  timestamp?: string;
  updatedAt?: string;
}

interface User {
  id: string;
  fullName?: string;
  email?: string;
  role?: string;
}

type ActionFilter =
  | "ALL"
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "ACTIVATE"
  | "DEACTIVATE"
  | "STATUS_CHANGE"
  | "READ"
  | "LOGIN"
  | "LOGOUT";

const getArray = <T,>(
  response: ApiResponse<T[]> | T[] | undefined,
): T[] => {
  if (!response) return [];

  if (Array.isArray(response)) {
    return response;
  }

  return Array.isArray(response.data) ? response.data : [];
};

const normalize = (value?: string) =>
  (value ?? "").trim().toUpperCase().replace(/[\s-]+/g, "_");

const formatEntityType = (value?: string) => {
  if (!value) return "System";

  return value
    .toLowerCase()
    .split("_")
    .map(
      (word) =>
        word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
};

const formatAction = (value?: string) => {
  if (!value) return "Activity";

  const labels: Record<string, string> = {
    CREATE: "Created",
    UPDATE: "Updated",
    DELETE: "Deleted",
    ACTIVATE: "Activated",
    DEACTIVATE: "Deactivated",
    STATUS_CHANGE: "Status Changed",
    READ: "Viewed",
    LOGIN: "Logged in",
    LOGOUT: "Logged out",
  };

  return (
    labels[normalize(value)] ??
    formatEntityType(value)
  );
};

const getActionClasses = (action?: string) => {
  switch (normalize(action)) {
    case "CREATE":
      return "border border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]";

    case "UPDATE":
      return "border border-[#D4E2D6] bg-[#EAF0E3] text-[#1F3D2E]";

    case "DELETE":
      return "border border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145]";

    case "ACTIVATE":
      return "border border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]";

    case "DEACTIVATE":
      return "border border-[#EEDCCB] bg-[#FBF1E8] text-[#A46A4C]";

    case "STATUS_CHANGE":
      return "border border-[#DED6ED] bg-[#F0EDF7] text-[#76649A]";

    case "LOGIN":
      return "border border-[#D5E1F0] bg-[#EEF3FA] text-[#365F91]";

    case "LOGOUT":
      return "border border-[#E9DCC8] bg-[#F5EFE5] text-[#936B43]";

    case "READ":
      return "border border-[#D4E2D6] bg-[#F4F7F4] text-[#4C5C4E]";

    default:
      return "border border-[#E9DCC8] bg-[#F5EFE5] text-[#7B6448]";
  }
};

const getTimestamp = (audit: AuditLog) =>
  audit.timestamp ||
  audit.createdAt ||
  audit.updatedAt ||
  "";

const formatDateTime = (value?: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDateOnly = (value?: string) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toISOString().slice(0, 10);
};

/*
 * IMPORTANT:
 * Resolve the actual user's name from /users using userId.
 *
 * Priority:
 * 1. users.fullName
 * 2. audit.userName
 * 3. audit.username
 * 4. users.email
 * 5. audit.userEmail
 * 6. userId
 */
const getUserName = (
  audit: AuditLog,
  users: User[],
) => {
  const user = audit.userId
    ? users.find(
        (item) => item.id === audit.userId,
      )
    : undefined;

  if (user?.fullName?.trim()) {
    return user.fullName;
  }

  if (audit.userName?.trim()) {
    return audit.userName;
  }

  if (audit.username?.trim()) {
    return audit.username;
  }

  if (user?.email?.trim()) {
    return user.email;
  }

  if (audit.userEmail?.trim()) {
    return audit.userEmail;
  }

  return audit.userId || "System";
};

const getUserEmail = (
  audit: AuditLog,
  users: User[],
) => {
  const user = audit.userId
    ? users.find(
        (item) => item.id === audit.userId,
      )
    : undefined;

  return (
    user?.email ||
    audit.userEmail ||
    ""
  );
};

const getUserRole = (
  audit: AuditLog,
  users: User[],
) => {
  const user = audit.userId
    ? users.find(
        (item) => item.id === audit.userId,
      )
    : undefined;

  return (
    user?.role ||
    audit.userRole ||
    ""
  );
};

export default function AdminAuditHistoryPage() {
  const [auditLogs, setAuditLogs] =
    useState<AuditLog[]>([]);

  const [users, setUsers] =
    useState<User[]>([]);

  const [search, setSearch] =
    useState("");

  const [actionFilter, setActionFilter] =
    useState<ActionFilter>("ALL");

  const [entityFilter, setEntityFilter] =
    useState("ALL");

  const [dateFilter, setDateFilter] =
    useState("");

  const [selectedAudit, setSelectedAudit] =
    useState<AuditLog | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  useEffect(() => {
    const fetchAuditHistory = async () => {
      try {
        setLoading(true);
        setError("");

        const [
          auditResponse,
          usersResponse,
        ] = await Promise.all([
          apiClient.get<
            ApiResponse<AuditLog[]> | AuditLog[]
          >("/audit-logs"),

          apiClient.get<
            ApiResponse<User[]> | User[]
          >("/users"),
        ]);

        setAuditLogs(
          getArray(auditResponse.data),
        );

        setUsers(
          getArray(usersResponse.data),
        );
      } catch (err) {
        console.error(
          "Failed to load audit history:",
          err,
        );

        setError(
          "Unable to load audit history. Please try again.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchAuditHistory();
  }, []);

  const entityTypes = useMemo(() => {
    const values = new Set<string>();

    auditLogs.forEach((log) => {
      if (log.entityType) {
        values.add(log.entityType);
      }
    });

    return Array.from(values).sort();
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    const query =
      search.trim().toLowerCase();

    return auditLogs
      .filter((log) => {
        // Action filter
        if (
          actionFilter !== "ALL" &&
          normalize(log.action) !==
            actionFilter
        ) {
          return false;
        }

        // Module filter
        if (
          entityFilter !== "ALL" &&
          normalize(log.entityType) !==
            normalize(entityFilter)
        ) {
          return false;
        }

        // Date filter
        if (dateFilter) {
          const logDate =
            formatDateOnly(
              getTimestamp(log),
            );

          if (logDate !== dateFilter) {
            return false;
          }
        }

        // Search
        if (!query) {
          return true;
        }

        const userName =
          getUserName(log, users);

        const userEmail =
          getUserEmail(log, users);

        const userRole =
          getUserRole(log, users);

        const searchableText = [
          userName,
          userEmail,
          userRole,
          log.action,
          log.entityType,
          log.entityId,
          log.description,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return searchableText.includes(
          query,
        );
      })
      .sort((a, b) => {
        const dateA = new Date(
          getTimestamp(a),
        ).getTime();

        const dateB = new Date(
          getTimestamp(b),
        ).getTime();

        return dateB - dateA;
      });
  }, [
    auditLogs,
    users,
    search,
    actionFilter,
    entityFilter,
    dateFilter,
  ]);

  const clearFilters = () => {
    setSearch("");
    setActionFilter("ALL");
    setEntityFilter("ALL");
    setDateFilter("");
  };

  const hasFilters =
    search.trim() !== "" ||
    actionFilter !== "ALL" ||
    entityFilter !== "ALL" ||
    dateFilter !== "";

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
          <div className="mx-auto max-w-[1450px]">

            {/* Header */}
            <div className="mb-7">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
                    Governance & Traceability
                  </p>

                  <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
                    Audit & History
                  </h1>

                  <p className="mt-2 text-sm font-normal leading-relaxed text-[#6B7468]">
                    Track important activities and changes across the clinic
                  </p>
                </div>

                <div className="inline-flex w-fit items-center gap-2 rounded-xl border border-[#C8DCCB] bg-[#EAF0E3] px-4 py-2.5 text-sm font-medium text-[#1F3D2E] shadow-xs">
                  <FileClock size={17} className="text-[#34765E]" />

                  <span>
                    {filteredLogs.length} record
                    {filteredLogs.length !== 1
                      ? "s"
                      : ""}
                  </span>
                </div>
              </div>
            </div>

            {/* Filters */}
            <section className="mb-6 rounded-2xl border border-[#E7E1D5] bg-[#FAF8F2] p-4 shadow-xs">
              <div className="flex flex-col gap-3 xl:flex-row">

                {/* Search */}
                <div className="relative min-w-0 flex-1">
                  <Search
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B8771]"
                  />

                  <input
                    type="text"
                    value={search}
                    onChange={(e) =>
                      setSearch(e.target.value)
                    }
                    placeholder="Search user, email, action, module, entity or description..."
                    className="h-11 w-full rounded-xl border border-[#D4E2D6] bg-white pl-10 pr-4 text-sm text-[#1F3D2E] shadow-2xs outline-none transition placeholder:text-[#8A948C] hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:ring-2 focus:ring-[#8EAF95]/25"
                  />
                </div>

                {/* Action */}
                <div className="relative">
                  <Activity
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6B8771]"
                  />

                  <select
                    value={actionFilter}
                    onChange={(e) =>
                      setActionFilter(
                        e.target.value as ActionFilter,
                      )
                    }
                    className="h-11 w-full appearance-none rounded-xl border border-[#D4E2D6] bg-[#F7FAF4] pl-9 pr-9 text-sm font-medium text-[#1F3D2E] outline-none transition hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25 cursor-pointer xl:w-[170px]"
                  >
                    <option value="ALL">
                      All Actions
                    </option>

                    <option value="CREATE">
                      Created
                    </option>

                    <option value="UPDATE">
                      Updated
                    </option>

                    <option value="DELETE">
                      Deleted
                    </option>

                    <option value="ACTIVATE">
                      Activated
                    </option>

                    <option value="DEACTIVATE">
                      Deactivated
                    </option>

                    <option value="STATUS_CHANGE">
                      Status Changed
                    </option>

                    <option value="READ">
                      Viewed
                    </option>

                    <option value="LOGIN">
                      Login
                    </option>

                    <option value="LOGOUT">
                      Logout
                    </option>
                  </select>

                  <ChevronDown
                    size={15}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#6B8771]"
                  />
                </div>

                {/* Module */}
                <div className="relative">
                  <Filter
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6B8771]"
                  />

                  <select
                    value={entityFilter}
                    onChange={(e) =>
                      setEntityFilter(
                        e.target.value,
                      )
                    }
                    className="h-11 w-full appearance-none rounded-xl border border-[#D4E2D6] bg-[#F7FAF4] pl-9 pr-9 text-sm font-medium text-[#1F3D2E] outline-none transition hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25 cursor-pointer xl:w-[180px]"
                  >
                    <option value="ALL">
                      All Modules
                    </option>

                    {entityTypes.map(
                      (entity) => (
                        <option
                          key={entity}
                          value={entity}
                        >
                          {formatEntityType(
                            entity,
                          )}
                        </option>
                      ),
                    )}
                  </select>

                  <ChevronDown
                    size={15}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#6B8771]"
                  />
                </div>

                {/* Date */}
                <div className="relative">
                  <CalendarDays
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6B8771]"
                  />

                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) =>
                      setDateFilter(
                        e.target.value,
                      )
                    }
                    className="h-11 w-full rounded-xl border border-[#D4E2D6] bg-[#F7FAF4] pl-9 pr-3 text-sm font-medium text-[#1F3D2E] outline-none transition hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25 cursor-pointer xl:w-[165px]"
                  />
                </div>

                {/* Clear */}
                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#EBD8D8] bg-[#FAEEEE] px-3.5 text-sm font-medium text-[#9A5145] transition hover:border-[#D9B1B1] hover:bg-[#F3DFDF] cursor-pointer"
                  >
                    <X size={15} />
                    Clear
                  </button>
                )}
              </div>
            </section>

            {/* Content */}
            {loading ? (
              <div className="flex min-h-[440px] items-center justify-center rounded-2xl border border-[#E7E1D5] bg-[#FCFBF8] shadow-xs">
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3]">
                    <Loader2
                      size={24}
                      className="animate-spin text-[#1F3D2E]"
                    />
                  </div>

                  <p className="text-sm font-medium text-[#1F3D2E]">
                    Loading audit history...
                  </p>

                  <p className="text-xs text-[#6B7468]">
                    Retrieving clinic activity logs and user details.
                  </p>
                </div>
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#EBD8D8] bg-[#FAEEEE] p-10 text-center shadow-xs">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3DFDF] text-[#9A5145]">
                  <Activity size={20} />
                </div>

                <p className="text-sm font-medium text-[#9A5145]">
                  {error}
                </p>
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#C8DCCB] bg-[#FCFBF8] px-6 py-16 text-center shadow-xs">
                <div className="mx-auto flex h-13 w-13 items-center justify-center rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3] text-[#1F3D2E]">
                  <FileClock size={22} />
                </div>

                <h2 className="mt-4 font-serif text-xl font-semibold text-[#1F3D2E]">
                  No audit records found
                </h2>

                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#6B7468]">
                  {hasFilters
                    ? "Try changing or clearing the filters."
                    : "No audit activity has been recorded yet."}
                </p>
              </div>
            ) : (
              <section className="overflow-hidden rounded-2xl border border-[#E7E1D5] bg-white shadow-xs">

                {/* Desktop header */}
                <div className="hidden grid-cols-[1.25fr_1fr_1fr_1.7fr_195px] gap-5 border-b border-[#E7E1D5] bg-[#EAF0E3]/65 px-6 py-3.5 lg:grid">
                  <HeaderCell>
                    USER
                  </HeaderCell>

                  <HeaderCell>
                    ACTION
                  </HeaderCell>

                  <HeaderCell>
                    MODULE
                  </HeaderCell>

                  <HeaderCell>
                    DESCRIPTION
                  </HeaderCell>

                  <HeaderCell align="right">
                    DATE & TIME
                  </HeaderCell>
                </div>

                <div>
                  {filteredLogs.map(
                    (log) => {
                      const userName =
                        getUserName(
                          log,
                          users,
                        );

                      const userEmail =
                        getUserEmail(
                          log,
                          users,
                        );

                      const role =
                        getUserRole(
                          log,
                          users,
                        );

                      return (
                        <button
                          key={log.id}
                          type="button"
                          onClick={() =>
                            setSelectedAudit(
                              log,
                            )
                          }
                          className="group block w-full border-b border-[#EFEBE0] px-4 py-4 text-left transition-colors last:border-0 hover:bg-[#FAF8F2] lg:px-6 cursor-pointer"
                        >
                          {/* Desktop */}
                          <div className="hidden grid-cols-[1.25fr_1fr_1fr_1.7fr_195px] items-center gap-5 lg:grid">

                            {/* USER */}
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C8DCCB] bg-[#EAF0E3] text-[#1F3D2E]">
                                <UserRound
                                  size={16}
                                />
                              </div>

                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-[#1F3D2E]">
                                  {userName}
                                </p>

                                {userEmail && (
                                  <p className="mt-0.5 truncate text-[11px] text-[#6B7468]">
                                    {userEmail}
                                  </p>
                                )}

                                {role && (
                                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#A46A4C]">
                                    {role}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* ACTION */}
                            <div>
                              <span
                                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getActionClasses(
                                  log.action,
                                )}`}
                              >
                                {formatAction(
                                  log.action,
                                )}
                              </span>
                            </div>

                            {/* MODULE */}
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#1F3D2E]">
                                {formatEntityType(
                                  log.entityType,
                                )}
                              </p>

                              {log.entityId && (
                                <p className="mt-0.5 truncate font-mono text-[10px] text-[#8A948C]">
                                  {log.entityId}
                                </p>
                              )}
                            </div>

                            {/* DESCRIPTION */}
                            <div className="min-w-0">
                              <p className="truncate text-sm text-[#4C5C4E]">
                                {log.description ||
                                  "—"}
                              </p>
                            </div>

                            {/* DATE */}
                            <div className="flex items-center justify-end gap-3">
                              <div className="text-right">
                                <p className="text-xs font-medium text-[#4C5C4E] tabular-nums">
                                  {formatDateTime(
                                    getTimestamp(
                                      log,
                                    ),
                                  )}
                                </p>
                              </div>

                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D4E2D6] bg-[#FAF8F2] text-[#6B8771] transition group-hover:border-[#1F3D2E] group-hover:bg-[#1F3D2E] group-hover:text-white">
                                <Eye size={15} />
                              </span>
                            </div>
                          </div>

                          {/* Mobile */}
                          <div className="lg:hidden">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C8DCCB] bg-[#EAF0E3] text-[#1F3D2E]">
                                  <UserRound
                                    size={16}
                                  />
                                </div>

                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-[#1F3D2E]">
                                    {userName}
                                  </p>

                                  {userEmail && (
                                    <p className="mt-0.5 truncate text-[11px] text-[#6B7468]">
                                      {userEmail}
                                    </p>
                                  )}

                                  {role && (
                                    <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#A46A4C]">
                                      {role}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <span
                                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${getActionClasses(
                                  log.action,
                                )}`}
                              >
                                {formatAction(
                                  log.action,
                                )}
                              </span>
                            </div>

                            <div className="mt-3.5 rounded-xl border border-[#EFEBE0] bg-[#FCFBF8] p-3.5">
                              <p className="text-sm font-semibold text-[#1F3D2E]">
                                {formatEntityType(
                                  log.entityType,
                                )}
                              </p>

                              <p className="mt-1 text-sm leading-5 text-[#4C5C4E]">
                                {log.description ||
                                  "—"}
                              </p>
                            </div>

                            <div className="mt-3.5 flex items-center justify-between border-t border-[#EFEBE0] pt-3">
                              <span className="flex items-center gap-1.5 text-xs text-[#6B7468] tabular-nums">
                                <Clock3
                                  size={13}
                                  className="text-[#6B8771]"
                                />

                                {formatDateTime(
                                  getTimestamp(
                                    log,
                                  ),
                                )}
                              </span>

                              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#1F3D2E]">
                                View details
                                <Eye
                                  size={14}
                                />
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    },
                  )}
                </div>
              </section>
            )}
          </div>
        </main>
      </div>

      {/* Detail Modal */}
      {selectedAudit && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#1F3D2E]/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#E7E1D5] bg-[#F8F6F0] shadow-2xl">

            {/* Modal Header */}
            <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#E7E1D5] bg-[#F3EFE5] px-6 py-5">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#A46A4C]">
                  Audit Record
                </p>

                <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1F3D2E]">
                  {formatAction(
                    selectedAudit.action,
                  )}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedAudit(null)
                }
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4E2D6] bg-white text-[#6B7468] transition hover:bg-[#EAF0E3] hover:text-[#1F3D2E] cursor-pointer"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-5 p-6">

              {/* User */}
              <div className="rounded-2xl border border-[#C8DCCB] bg-[#EAF0E3]/70 p-4">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#C8DCCB] bg-white text-[#1F3D2E]">
                    <UserRound size={18} />
                  </div>

                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#1F3D2E]">
                      {getUserName(
                        selectedAudit,
                        users,
                      )}
                    </p>

                    {getUserEmail(
                      selectedAudit,
                      users,
                    ) && (
                      <p className="mt-0.5 truncate text-xs text-[#4C5C4E]">
                        {getUserEmail(
                          selectedAudit,
                          users,
                        )}
                      </p>
                    )}

                    {getUserRole(
                      selectedAudit,
                      users,
                    ) && (
                      <span className="mt-1.5 inline-block rounded-full border border-[#C8DCCB] bg-white/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#A46A4C]">
                        {getUserRole(
                          selectedAudit,
                          users,
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Details */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                <DetailItem
                  label="Action"
                  value={formatAction(
                    selectedAudit.action,
                  )}
                  tone="green"
                  badge={
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getActionClasses(
                        selectedAudit.action,
                      )}`}
                    >
                      {formatAction(
                        selectedAudit.action,
                      )}
                    </span>
                  }
                />

                <DetailItem
                  label="Module"
                  value={formatEntityType(
                    selectedAudit.entityType,
                  )}
                  tone="blue"
                />

                <DetailItem
                  label="Entity ID"
                  value={
                    selectedAudit.entityId ||
                    "—"
                  }
                  tone="lavender"
                  mono
                />

                <DetailItem
                  label="Date & Time"
                  value={formatDateTime(
                    getTimestamp(
                      selectedAudit,
                    ),
                  )}
                  tone="beige"
                />
              </div>

              {/* Description */}
              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B8771]">
                  Description
                </p>

                <div className="rounded-2xl border border-[#E7E1D5] bg-white px-4 py-4">
                  <p className="text-sm leading-6 text-[#1F3D2E]">
                    {selectedAudit.description ||
                      "No description available."}
                  </p>
                </div>
              </div>

              {/* User ID */}
              {selectedAudit.userId && (
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B8771]">
                    User ID
                  </p>

                  <p className="break-all rounded-xl border border-[#E7E1D5] bg-[#FAF8F2] px-4 py-3 font-mono text-xs text-[#4C5C4E]">
                    {selectedAudit.userId}
                  </p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-[#E7E1D5] bg-[#F3EFE5] px-6 py-4">
              <button
                type="button"
                onClick={() =>
                  setSelectedAudit(null)
                }
                className="ml-auto block rounded-xl bg-[#1F3D2E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#173F32] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function HeaderCell({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <p
      className={`text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E] ${
        align === "right"
          ? "text-right"
          : "text-left"
      }`}
    >
      {children}
    </p>
  );
}

const DETAIL_ITEM_TONES = {
  cream: {
    card: "border-[#E7E1D5] bg-[#FCFBF8]",
    label: "text-[#6B8771]",
  },
  green: {
    card: "border-[#CFE4D9] bg-[#EAF3EF]/65",
    label: "text-[#34765E]",
  },
  blue: {
    card: "border-[#D5E1F0] bg-[#EEF3FA]/75",
    label: "text-[#365F91]",
  },
  lavender: {
    card: "border-[#DED6ED] bg-[#F0EDF7]/75",
    label: "text-[#76649A]",
  },
  beige: {
    card: "border-[#E9DCC8] bg-[#F5EFE5]/75",
    label: "text-[#936B43]",
  },
} as const;

type DetailItemTone = keyof typeof DETAIL_ITEM_TONES;

function DetailItem({
  label,
  value,
  badge,
  mono = false,
  tone = "cream",
}: {
  label: string;
  value: string;
  badge?: React.ReactNode;
  mono?: boolean;
  tone?: DetailItemTone;
}) {
  const styles = DETAIL_ITEM_TONES[tone];

  return (
    <div className={`rounded-xl border px-4 py-3.5 ${styles.card}`}>
      <p className={`text-[10px] font-semibold uppercase tracking-[0.13em] ${styles.label}`}>
        {label}
      </p>

      {badge ? (
        <div className="mt-2">
          {badge}
        </div>
      ) : (
        <p
          className={`mt-1.5 font-semibold text-[#1F3D2E] ${
            mono
              ? "break-all font-mono text-xs"
              : "text-sm"
          }`}
        >
          {value}
        </p>
      )}
    </div>
  );
}