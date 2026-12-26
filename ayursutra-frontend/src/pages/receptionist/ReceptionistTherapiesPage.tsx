import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Clock3,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import {
  createReceptionistTherapy,
  getReceptionistTherapies,
  updateReceptionistTherapy,
  deleteReceptionistTherapy,
  type ReceptionistTherapy,
  type TherapyRequest,
} from "../../services/receptionist/receptionistService";

// =====================================================
// COMPONENT
// =====================================================

function ReceptionistTherapiesPage() {
  // =====================================================
  // STATE
  // =====================================================

  const [therapies, setTherapies] = useState<
    ReceptionistTherapy[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [, setRefreshing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] =
    useState("ALL");
  const [statusFilter, setStatusFilter] =
    useState("ALL");

  const [selectedTherapy, setSelectedTherapy] =
    useState<ReceptionistTherapy | null>(null);

  // =====================================================
  // FORM MODAL
  // =====================================================

  const [showForm, setShowForm] = useState(false);

  const [editingTherapy, setEditingTherapy] =
    useState<ReceptionistTherapy | null>(null);

  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<TherapyRequest>({
    name: "",
    stage: "",
    description: "",
    durationMinutes: 60,
    active: true,
  });
  const handleDelete = async (therapy: ReceptionistTherapy) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${therapy.name}"?`
    );

    if (!confirmed) return;

    try {
      await deleteReceptionistTherapy(therapy.id);

      setTherapies((prev) =>
        prev.filter((item) => item.id !== therapy.id)
      );

      if (selectedTherapy?.id === therapy.id) {
        setSelectedTherapy(null);
      }

      alert("Therapy deleted successfully.");
    } catch (error: any) {
      alert(
        error?.response?.data?.message ||
        "Failed to delete therapy."
      );
    }
  };

  // =====================================================
  // LOAD THERAPIES
  // =====================================================

  const loadTherapies = async (
    isRefresh = false
  ) => {
    try {
      setError("");

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const data =
        await getReceptionistTherapies();

      setTherapies(data ?? []);
    } catch (err) {
      console.error(
        "Failed to load therapies:",
        err
      );

      setError(
        "Unable to load therapies."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadTherapies();
  }, []);

  // =====================================================
  // STAGES
  // =====================================================

  const stages = useMemo(() => {
    const uniqueStages = Array.from(
      new Set(
        therapies
          .map((therapy) => therapy.stage)
          .filter(Boolean)
      )
    );

    return uniqueStages.sort();
  }, [therapies]);

  // =====================================================
  // FILTER
  // =====================================================

  const filteredTherapies = useMemo(() => {
    const query =
      search.trim().toLowerCase();

    return therapies.filter((therapy) => {
      const matchesSearch =
        !query ||
        therapy.name
          .toLowerCase()
          .includes(query) ||
        therapy.stage
          .toLowerCase()
          .includes(query) ||
        (therapy.description || "")
          .toLowerCase()
          .includes(query);

      const matchesStage =
        stageFilter === "ALL" ||
        therapy.stage === stageFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" &&
          therapy.active) ||
        (statusFilter === "INACTIVE" &&
          !therapy.active);

      return (
        matchesSearch &&
        matchesStage &&
        matchesStatus
      );
    });
  }, [
    therapies,
    search,
    stageFilter,
    statusFilter,
  ]);

  // =====================================================
  // SUMMARY
  // =====================================================

  const activeCount =
    therapies.filter(
      (therapy) => therapy.active
    ).length;

  const inactiveCount =
    therapies.length - activeCount;

  // =====================================================
  // HELPERS
  // =====================================================

  const formatDuration = (
    minutes: number
  ) => {
    if (minutes < 60) {
      return `${minutes} min`;
    }

    const hours = Math.floor(
      minutes / 60
    );

    const remainingMinutes =
      minutes % 60;

    if (remainingMinutes === 0) {
      return `${hours} hr`;
    }

    return `${hours} hr ${remainingMinutes} min`;
  };

  const clearMessages = () => {
    setError("");
    setSuccess("");
  };

  const clearFilters = () => {
    setSearch("");
    setStageFilter("ALL");
    setStatusFilter("ALL");
  };

  const hasFilters =
    search.trim() !== "" ||
    stageFilter !== "ALL" ||
    statusFilter !== "ALL";

  // =====================================================
  // OPEN ADD FORM
  // =====================================================

  const openAddForm = () => {
    clearMessages();

    setEditingTherapy(null);

    setForm({
      name: "",
      stage: "",
      description: "",
      durationMinutes: 60,
      active: true,
    });

    setShowForm(true);
  };

  // =====================================================
  // OPEN EDIT FORM
  // =====================================================

  const openEditForm = (
    therapy: ReceptionistTherapy
  ) => {
    clearMessages();

    setEditingTherapy(therapy);

    setForm({
      name: therapy.name,
      stage: therapy.stage,
      description:
        therapy.description || "",
      durationMinutes:
        therapy.durationMinutes,
      active: therapy.active,
    });

    setSelectedTherapy(null);
    setShowForm(true);
  };

  // =====================================================
  // CLOSE FORM
  // =====================================================

  const closeForm = () => {
    if (saving) {
      return;
    }

    setShowForm(false);
    setEditingTherapy(null);
  };

  // =====================================================
  // FORM CHANGE
  // =====================================================

  const updateForm = (
    field: keyof TherapyRequest,
    value: string | number | boolean
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // =====================================================
  // SAVE THERAPY
  // =====================================================

  const handleSave = async (
    event: FormEvent
  ) => {
    event.preventDefault();

    clearMessages();

    const name =
      form.name.trim();

    const stage =
      form.stage.trim();

    const description =
      (form.description || "").trim();

    const duration =
      Number(form.durationMinutes);

    // ---------------------------------------------------
    // VALIDATION
    // ---------------------------------------------------

    if (!name) {
      setError(
        "Therapy name is required."
      );
      return;
    }

    if (!stage) {
      setError(
        "Therapy stage is required."
      );
      return;
    }

    if (
      !duration ||
      duration <= 0
    ) {
      setError(
        "Duration must be greater than 0 minutes."
      );
      return;
    }

    const request: TherapyRequest = {
      name,
      stage,
      description,
      durationMinutes: duration,
      active: form.active,
    };

    try {
      setSaving(true);

      if (editingTherapy) {
        const updated =
          await updateReceptionistTherapy(
            editingTherapy.id,
            request
          );

        setTherapies((previous) =>
          previous.map((therapy) =>
            therapy.id === updated.id
              ? updated
              : therapy
          )
        );

        setSuccess(
          "Therapy updated successfully."
        );
      } else {
        const created =
          await createReceptionistTherapy(
            request
          );

        setTherapies((previous) => [
          created,
          ...previous,
        ]);

        setSuccess(
          "Therapy added successfully."
        );
      }

      setShowForm(false);
      setEditingTherapy(null);

      setForm({
        name: "",
        stage: "",
        description: "",
        durationMinutes: 60,
        active: true,
      });
    } catch (err: any) {
      console.error(
        "Failed to save therapy:",
        err
      );

      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Unable to save therapy.";

      setError(message);
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // TOGGLE ACTIVE / INACTIVE
  // =====================================================

  const toggleTherapyStatus = async (
    therapy: ReceptionistTherapy
  ) => {
    clearMessages();

    const newStatus =
      !therapy.active;

    try {
      const request: TherapyRequest = {
        name: therapy.name,
        stage: therapy.stage,
        description:
          therapy.description || "",
        durationMinutes:
          therapy.durationMinutes,
        active: newStatus,
      };

      const updated =
        await updateReceptionistTherapy(
          therapy.id,
          request
        );

      setTherapies((previous) =>
        previous.map((item) =>
          item.id === updated.id
            ? updated
            : item
        )
      );

      if (
        selectedTherapy?.id ===
        updated.id
      ) {
        setSelectedTherapy(updated);
      }

      setSuccess(
        `${updated.name} is now ${updated.active
          ? "Active"
          : "Inactive"
        }.`
      );
    } catch (err: any) {
      console.error(
        "Failed to update therapy status:",
        err
      );

      const message =
        err?.response?.data?.message ||
        err?.message ||
        "Unable to update therapy status.";

      setError(message);
    }
  };

  // =====================================================
  // RETURN
  // =====================================================

  return (
    <div className="min-h-screen bg-[#F8F6F0] p-6 md:p-8">
      <div className="mx-auto max-w-7xl">
      {/* =================================================
          HEADER
      ================================================= */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#71834F]">
            THERAPY MANAGEMENT
          </p>

          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-[#1F3D2E]">
            Therapies
          </h1>

          <p className="mt-1.5 max-w-2xl text-sm text-[#6A6258] md:text-base">
            Manage the therapies available at
            AyurSutra and their treatment details.
          </p>
        </div>

        <div className="flex items-center">
          {/* ADD */}

          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1F3D2E] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#294C3A]"
          >
            <Plus size={18} />
            Add Therapy
          </button>
        </div>
      </div>

      {/* =================================================
          SUCCESS
      ================================================= */}

      {success && (
        <div className="mt-6 flex items-center gap-2.5 rounded-2xl border border-[#BFE0CE] bg-[#EAF3EF] px-5 py-3.5 text-sm font-medium text-[#286349]">
          <CheckCircle2 size={17} />
          <span>{success}</span>

          <button
            type="button"
            onClick={() =>
              setSuccess("")
            }
            className="ml-auto rounded-lg p-1 transition hover:bg-[#DCECE3]"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* =================================================
          ERROR
      ================================================= */}

      {error && (
        <div className="mt-6 flex items-center gap-2.5 rounded-2xl border border-[#E6C7C1] bg-[#FDF0ED] px-5 py-3.5 text-sm font-medium text-[#914D43]">
          <span>{error}</span>

          <button
            type="button"
            onClick={() =>
              setError("")
            }
            className="ml-auto rounded-lg p-1 transition hover:bg-[#F7E3DF]"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* =================================================
          SUMMARY
      ================================================= */}

      <div className="mt-8 grid gap-5 sm:grid-cols-3">
        {/* TOTAL */}

        <div className="h-full rounded-2xl border border-[#D5E1F0] bg-[#EAF1F8] p-6 shadow-sm transition duration-200 hover:border-[#C2D4EB] hover:bg-[#E3ECF6] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#365F91]">
                Total Therapies
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#365F91]">
                {loading
                  ? "—"
                  : therapies.length}
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
              <Sparkles size={20} />
            </div>
          </div>
        </div>

        {/* ACTIVE */}

        <div className="h-full rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-6 shadow-sm transition duration-200 hover:border-[#BCD9CB] hover:bg-[#E2EFE9] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#34765E]">
                Active Therapies
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#34765E]">
                {loading
                  ? "—"
                  : activeCount}
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>

        {/* INACTIVE */}

        <div className="h-full rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-6 shadow-sm transition duration-200 hover:border-[#DEC9AA] hover:bg-[#EFE7DA] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#936B3D]">
                Inactive Therapies
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#936B3D]">
                {loading
                  ? "—"
                  : inactiveCount}
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EDE1CF] text-[#936B3D]">
              <Clock3 size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* =================================================
          SEARCH + FILTERS
      ================================================= */}

      <div className="mt-7 rounded-2xl border border-[#DCE5D5] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center">
          {/* SEARCH */}

          <div className="relative flex-1">
            <Search
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#71834F]"
            />

            <input
              type="text"
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
              placeholder="Search by therapy name, stage or description..."
              className="h-12 w-full rounded-xl border border-[#DCD9CD] bg-[#FCFBF7] pl-11 pr-4 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
            />
          </div>

          {/* STAGE */}

          <select
            value={stageFilter}
            onChange={(event) =>
              setStageFilter(
                event.target.value
              )
            }
            className="h-12 rounded-xl border border-[#DCD9CD] bg-[#FCFBF7] px-4 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
          >
            <option value="ALL">
              All Stages
            </option>

            {stages.map((stage) => (
              <option
                key={stage}
                value={stage}
              >
                {stage}
              </option>
            ))}
          </select>

          {/* STATUS */}

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value
              )
            }
            className="h-12 rounded-xl border border-[#DCD9CD] bg-[#FCFBF7] px-4 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
          >
            <option value="ALL">
              All Status
            </option>

            <option value="ACTIVE">
              Active
            </option>

            <option value="INACTIVE">
              Inactive
            </option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-[#DCE5D5] bg-[#F7F6F0] px-4 text-sm font-medium text-[#5F6F5C] transition hover:border-[#C5D2BD] hover:bg-[#EEF3EA] hover:text-[#1F3D2E]"
            >
              <X size={16} />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* =================================================
          THERAPY LIST
      ================================================= */}

      <div className="mt-7">
        {loading ? (
          <div className="rounded-2xl border border-[#DCE5D5] bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3EA]">
              <RefreshCw
                size={22}
                className="animate-spin text-[#4F6B43]"
              />
            </div>

            <p className="mt-4 text-sm font-medium text-[#5F6F5C]">
              Loading therapies...
            </p>
          </div>
        ) : filteredTherapies.length ===
          0 ? (
          <div className="rounded-2xl border border-dashed border-[#CFD9C8] bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3EA] text-[#53683D]">
              <Sparkles size={24} />
            </div>

            <h2 className="mt-4 text-base font-semibold text-[#1F3D2E]">
              No therapies found
            </h2>

            <p className="mt-1.5 text-sm text-[#7A806F]">
              Try changing your search or
              filters.
            </p>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 rounded-xl bg-[#1F3D2E] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-[#294C3A]"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredTherapies.map(
              (therapy) => (
                <div
                  key={therapy.id}
                  className="group flex h-full flex-col rounded-2xl border border-[#C8DCCB] bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#8EAF95] hover:shadow-sm"
                >
                  {/* CARD HEADER */}

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EEF3EA] text-[#4F6B43]">
                        <Sparkles size={21} />
                      </div>

                      <div className="min-w-0">
                        <h2 className="truncate text-base font-semibold text-[#1F3D2E]">
                          {therapy.name}
                        </h2>

                        <span className="mt-1.5 inline-flex max-w-full items-center truncate rounded-full border border-[#E5E2D6] bg-[#F7F6F0] px-2.5 py-0.5 text-[11px] font-medium text-[#5F6F5C]">
                          {therapy.stage ||
                            "Stage not specified"}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${therapy.active
                          ? "border border-[#CFE4D9] bg-[#EAF3EF] text-[#2F684E]"
                          : "border border-[#E9DCC8] bg-[#F5EFE5] text-[#936B3D]"
                        }`}
                    >
                      {therapy.active
                        ? "Active"
                        : "Inactive"}
                    </span>
                  </div>

                  {/* DESCRIPTION */}

                  <p className="mt-4 line-clamp-3 min-h-[72px] text-sm leading-relaxed text-[#5F665D]">
                    {therapy.description ||
                      "No description available for this therapy."}
                  </p>

                  {/* DURATION */}

                  <div className="mt-auto flex items-center justify-between pt-5">
                    <div className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5D5] bg-[#F6F8F3] px-3 py-1.5 text-xs font-medium text-[#374B3E]">
                      <Clock3 size={15} className="text-[#4F6B43]" />

                      <span>
                        {formatDuration(
                          therapy.durationMinutes
                        )}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTherapy(
                          therapy
                        )
                      }
                      className="text-xs font-semibold text-[#4F6B43] transition hover:text-[#1F3D2E]"
                    >
                      View details →
                    </button>
                  </div>

                  {/* ACTIONS */}

                  <div className="mt-4 flex items-center gap-2 border-t border-[#ECEFE6] pt-4">
                    <button
                      type="button"
                      onClick={() => openEditForm(therapy)}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-[#C7D7C2] bg-white px-3 text-sm font-medium text-[#1F3D2E] transition hover:border-[#9EB89B] hover:bg-[#F3F7F1] active:scale-[0.98]"
                    >
                      <Pencil size={15} />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleTherapyStatus(therapy)}
                      className={`inline-flex h-10 flex-1 items-center justify-center rounded-xl px-3 text-sm font-medium transition active:scale-[0.98] ${
                        therapy.active
                          ? "border border-[#E6C7C1] bg-[#FDF6F5] text-[#914D43] hover:bg-[#FAE9E6]"
                          : "bg-[#1F3D2E] text-white hover:bg-[#294C3A]"
                      }`}
                    >
                      {therapy.active ? "Mark Inactive" : "Mark Active"}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(therapy)}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6C7C1] bg-[#FDF6F5] text-[#A05249] transition hover:bg-[#FAE9E6] hover:text-[#873E36] active:scale-[0.98]"
                      title="Delete therapy"
                      aria-label={`Delete ${therapy.name}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* =================================================
          DETAILS MODAL
      ================================================= */}

      {selectedTherapy && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
          onClick={() =>
            setSelectedTherapy(null)
          }
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#DCE5D5] bg-white shadow-2xl"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            {/* HEADER */}

            <div className="flex items-start justify-between gap-4 border-b border-[#ECE6D8] bg-[#FAF8F2] px-6 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#71834F]">
                  Therapy Details
                </p>

                <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#1F3D2E]">
                  {selectedTherapy.name}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedTherapy(
                    null
                  )
                }
                className="rounded-xl p-2 text-[#7A806F] transition hover:bg-[#EFECE3] hover:text-[#1F3D2E]"
              >
                <X size={19} />
              </button>
            </div>

            {/* BODY */}

            <div className="space-y-5 px-6 py-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full border border-[#D5E1F0] bg-[#EAF1F8] px-3 py-1.5 text-xs font-medium text-[#365F91]">
                  {selectedTherapy.stage ||
                    "Stage not specified"}
                </span>

                <span
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${selectedTherapy.active
                      ? "border border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
                      : "border border-[#E9DCC8] bg-[#F5EFE5] text-[#936B3D]"
                    }`}
                >
                  {selectedTherapy.active
                    ? "Active"
                    : "Inactive"}
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCE5D5] bg-[#F7F6F0] px-3 py-1.5 text-xs font-medium text-[#53683D]">
                  <Clock3 size={14} />

                  {formatDuration(
                    selectedTherapy.durationMinutes
                  )}
                </span>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7A806F]">
                  Description
                </p>

                <p className="mt-2 text-sm leading-7 text-[#4E574E]">
                  {selectedTherapy.description ||
                    "No description available for this therapy."}
                </p>
              </div>

              <div className="flex items-center gap-3.5 rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] px-4 py-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
                  <Clock3 size={18} />
                </div>

                <div>
                  <p className="text-xs font-medium text-[#4A7565]">
                    Therapy Duration
                  </p>

                  <p className="mt-0.5 text-sm font-semibold text-[#1F3D2E]">
                    {formatDuration(
                      selectedTherapy.durationMinutes
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* ACTIONS */}

            <div className="flex flex-wrap items-center gap-3 border-t border-[#ECE6D8] bg-[#FAF8F2] px-6 py-4">
              <button
                type="button"
                onClick={() => openEditForm(selectedTherapy)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#C7D7C2] bg-white px-4 py-3 text-sm font-medium text-[#1F3D2E] transition hover:border-[#9EB89B] hover:bg-[#F3F7F1] active:scale-[0.99]"
              >
                <Pencil size={16} />
                Edit Therapy
              </button>

              <button
                type="button"
                onClick={() => toggleTherapyStatus(selectedTherapy)}
                className={`flex-1 rounded-xl px-4 py-3 text-sm font-medium transition active:scale-[0.99] ${
                  selectedTherapy.active
                    ? "border border-[#E6C7C1] bg-[#FDF6F5] text-[#914D43] hover:bg-[#FAE9E6]"
                    : "bg-[#1F3D2E] text-white hover:bg-[#294C3A]"
                }`}
              >
                {selectedTherapy.active ? "Mark Inactive" : "Mark Active"}
              </button>

              <button
                type="button"
                onClick={() => handleDelete(selectedTherapy)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E6C7C1] bg-[#FDF6F5] text-[#A05249] transition hover:bg-[#FAE9E6] hover:text-[#873E36] active:scale-[0.98]"
                title="Delete therapy"
                aria-label={`Delete ${selectedTherapy.name}`}
              >
                <Trash2 size={17} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================
          ADD / EDIT MODAL
      ================================================= */}

      {showForm && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          onClick={closeForm}
        >
          <form
            onSubmit={handleSave}
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#DCE5D5] bg-white shadow-2xl"
          >
            {/* FORM HEADER */}
            <div className="flex items-center justify-between border-b border-[#ECE6D8] bg-[#FAF8F2] px-6 py-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF3EF] text-[#34765E]">
                  <Sparkles size={20} />
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#71834F]">
                    Therapy Management
                  </p>

                  <h2 className="mt-1 text-xl font-semibold text-[#1F3D2E]">
                    {editingTherapy ? "Edit Therapy" : "Add Therapy"}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-xl p-2 text-[#7A806F] transition hover:bg-[#EFECE3] hover:text-[#1F3D2E] disabled:opacity-50"
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            {/* FORM BODY */}
            <div className="overflow-y-auto px-6 py-6">
              {error && (
                <div className="mb-5 flex items-center justify-between rounded-xl border border-[#E6C7C1] bg-[#FDF0ED] px-4 py-3 text-sm font-medium text-[#914D43]">
                  <span>{error}</span>

                  <button
                    type="button"
                    onClick={() => setError("")}
                    className="ml-3 rounded-md p-1 transition hover:bg-white/60"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              {/* BASIC INFORMATION */}
              <div>
                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-[#1F3D2E]">
                    Basic Information
                  </h3>
                  <p className="mt-1 text-xs text-[#7A806F]">
                    Enter the therapy name and treatment stage.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="therapyName"
                      className="mb-2 block text-xs font-semibold text-[#374338]"
                    >
                      Therapy Name <span className="text-[#A65B50]">*</span>
                    </label>

                    <input
                      id="therapyName"
                      type="text"
                      value={form.name}
                      onChange={(event) =>
                        updateForm("name", event.target.value)
                      }
                      placeholder="e.g. Abhyanga"
                      className="w-full rounded-xl border border-[#DCD9CD] bg-[#FCFBF7] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="therapyStage"
                      className="mb-2 block text-xs font-semibold text-[#374338]"
                    >
                      Treatment Stage <span className="text-[#A65B50]">*</span>
                    </label>

                    <input
                      id="therapyStage"
                      type="text"
                      value={form.stage}
                      onChange={(event) =>
                        updateForm("stage", event.target.value)
                      }
                      placeholder="e.g. PURVAKARMA"
                      className="w-full rounded-xl border border-[#DCD9CD] bg-[#FCFBF7] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    />

                    {stages.length > 0 && (
                      <p className="mt-1.5 text-[11px] text-[#8A8174]">
                        Existing: {stages.join(", ")}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* DURATION */}
              <div className="mt-7 border-t border-[#ECEFE6] pt-6">
                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-[#1F3D2E]">
                    Treatment Duration
                  </h3>
                  <p className="mt-1 text-xs text-[#7A806F]">
                    Set the standard duration used when scheduling this therapy.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="therapyDuration"
                      className="mb-2 block text-xs font-semibold text-[#374338]"
                    >
                      Duration (minutes) <span className="text-[#A65B50]">*</span>
                    </label>

                    <div className="relative">
                      <Clock3
                        size={17}
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#71834F]"
                      />

                      <input
                        id="therapyDuration"
                        type="number"
                        min="1"
                        value={form.durationMinutes}
                        onChange={(event) =>
                          updateForm(
                            "durationMinutes",
                            Number(event.target.value)
                          )
                        }
                        className="w-full rounded-xl border border-[#DCD9CD] bg-[#FCFBF7] py-3 pl-11 pr-4 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                      />
                    </div>

                    <p className="mt-1.5 text-[11px] text-[#8A8174]">
                      Example: 60 minutes = 1 hour.
                    </p>
                  </div>

                  <div className="flex items-end">
                    <div className="w-full rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] px-4 py-3">
                      <p className="text-xs font-medium text-[#4A7565]">
                        Schedule duration
                      </p>

                      <p className="mt-1 text-sm font-semibold text-[#34765E]">
                        {formatDuration(Number(form.durationMinutes) || 0)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* DESCRIPTION */}
              <div className="mt-7 border-t border-[#ECEFE6] pt-6">
                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-[#1F3D2E]">
                    Additional Details
                  </h3>
                  <p className="mt-1 text-xs text-[#7A806F]">
                    Add a short description for staff reference.
                  </p>
                </div>

                <textarea
                  id="therapyDescription"
                  rows={3}
                  value={form.description || ""}
                  onChange={(event) =>
                    updateForm("description", event.target.value)
                  }
                  placeholder="Describe the therapy, its purpose or useful notes..."
                  className="w-full resize-none rounded-xl border border-[#DCD9CD] bg-[#FCFBF7] px-4 py-3 text-sm leading-6 text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                />
              </div>

              {/* ACTIVE STATUS */}
              <div className="mt-7 border-t border-[#ECEFE6] pt-6">
                <div
                  className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-4 transition ${
                    form.active
                      ? "border-[#CFE4D9] bg-[#EAF3EF]/85"
                      : "border-[#E9DCC8] bg-[#F5EFE5]/80"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                        form.active ? "bg-[#DCECE3]" : "bg-[#EDE1CF]"
                      }`}
                    >
                      <CheckCircle2
                        size={18}
                        className={
                          form.active ? "text-[#34765E]" : "text-[#936B3D]"
                        }
                      />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-[#1F3D2E]">
                        Therapy is {form.active ? "Active" : "Inactive"}
                      </p>

                      <p className="mt-0.5 text-xs text-[#6A6258]">
                        {form.active
                          ? "This therapy can be used for new scheduling."
                          : "This therapy will remain unavailable for new scheduling."}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateForm("active", !form.active)
                    }
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      form.active ? "bg-[#34765E]" : "bg-[#C8C1B6]"
                    }`}
                    aria-label="Toggle therapy active status"
                  >
                    <span
                      className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition ${
                        form.active ? "left-6" : "left-1"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* FOOTER */}
            <div className="flex items-center justify-between border-t border-[#ECE6D8] bg-[#FAF8F2] px-6 py-4">
              <p className="hidden text-xs text-[#8A8174] sm:block">
                Fields marked <span className="text-[#A65B50]">*</span> are required
              </p>

              <div className="ml-auto flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl border border-[#D4DCCE] bg-white px-4 py-2.5 text-xs font-medium text-[#374338] transition hover:border-[#B6C5B0] hover:bg-[#F5F7F2] disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex min-w-[150px] items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#294C3A] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && (
                    <RefreshCw size={14} className="animate-spin" />
                  )}

                  {editingTherapy ? "Update Therapy" : "Add Therapy"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      </div>
    </div>
  );
}

export default ReceptionistTherapiesPage;