import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import {
  CheckCircle2,
  Edit,
  Package,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";

import {
  createReceptionistEquipment,
  deleteReceptionistEquipment,
  getReceptionistEquipment,
  getReceptionistRooms,
  updateReceptionistEquipment,
  type EquipmentRequest,
  type EquipmentResponse,
} from "../../services/receptionist/receptionistService";

import type { RoomResponse } from "../../services/doctor/doctorService";

function ReceptionistEquipmentPage() {
  const [equipment, setEquipment] = useState<
    EquipmentResponse[]
  >([]);

  const [rooms, setRooms] = useState<
    RoomResponse[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [, setRefreshing] =
    useState(false);

  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] =
    useState("ALL");
  const [statusFilter, setStatusFilter] =
    useState("ALL");

  const [
    selectedEquipment,
    setSelectedEquipment,
  ] = useState<EquipmentResponse | null>(
    null
  );

  const [showForm, setShowForm] =
    useState(false);

  const [
    editingEquipment,
    setEditingEquipment,
  ] = useState<EquipmentResponse | null>(
    null
  );

  const [saving, setSaving] =
    useState(false);

  const [form, setForm] =
    useState<EquipmentRequest>({
      equipmentCode: "",
      name: "",
      type: "",
      quantity: 1,
      availableQuantity: 1,
      roomId: "",
      status: "",
      description: "",
      active: true,
    });

  // =====================================================
  // LOAD DATA
  // =====================================================

  const loadData = async (
    isRefresh = false
  ) => {
    try {
      setError("");

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const [
        equipmentData,
        roomsData,
      ] = await Promise.all([
        getReceptionistEquipment(),
        getReceptionistRooms(),
      ]);

      setEquipment(equipmentData);
      setRooms(roomsData);
    } catch (error) {
      console.error(
        "Failed to load equipment:",
        error
      );

      setError(
        "Unable to load equipment."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // =====================================================
  // ROOM
  // =====================================================

  const getRoomDisplay = (
    roomId: string | null
  ) => {
    if (!roomId) {
      return "Unassigned";
    }

    const room = rooms.find(
      (item) => item.id === roomId
    );

    if (!room) {
      return "Unassigned";
    }

    return `${room.roomNumber} — ${room.name}`;
  };

  // =====================================================
  // FILTER VALUES
  // =====================================================

  const equipmentTypes = useMemo(() => {
    return Array.from(
      new Set(
        equipment
          .map((item) => item.type)
          .filter(Boolean)
      )
    ).sort();
  }, [equipment]);

  const equipmentStatuses = useMemo(() => {
    return Array.from(
      new Set(
        equipment
          .map((item) => item.status)
          .filter(Boolean)
      )
    ).sort();
  }, [equipment]);

  // =====================================================
  // FILTERED DATA
  // =====================================================

  const filteredEquipment = useMemo(() => {
    const query =
      search.trim().toLowerCase();

    return equipment.filter((item) => {
      const roomName =
        getRoomDisplay(
          item.roomId
        ).toLowerCase();

      const matchesSearch =
        !query ||
        item.equipmentCode
          ?.toLowerCase()
          .includes(query) ||
        item.name
          ?.toLowerCase()
          .includes(query) ||
        item.type
          ?.toLowerCase()
          .includes(query) ||
        item.status
          ?.toLowerCase()
          .includes(query) ||
        item.description
          ?.toLowerCase()
          .includes(query) ||
        roomName.includes(query);

      const matchesType =
        typeFilter === "ALL" ||
        item.type === typeFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        item.status === statusFilter;

      return (
        matchesSearch &&
        matchesType &&
        matchesStatus
      );
    });
  }, [
    equipment,
    rooms,
    search,
    typeFilter,
    statusFilter,
  ]);

  // =====================================================
  // SUMMARY
  // =====================================================

  const totalEquipment =
    equipment.reduce(
      (total, item) =>
        total + (item.quantity ?? 0),
      0
    );

  const equipmentItems =
    equipment.length;

  const activeEquipment =
    equipment.filter(
      (item) => item.active
    ).length;

  const totalAvailable =
    equipment.reduce(
      (total, item) =>
        total +
        (item.availableQuantity ?? 0),
      0
    );

  // =====================================================
  // HELPERS
  // =====================================================

  const formatValue = (
    value: string | null | undefined
  ) => {
    if (!value) {
      return "—";
    }

    return value
      .toLowerCase()
      .split("_")
      .map(
        (word) =>
          word.charAt(0).toUpperCase() +
          word.slice(1)
      )
      .join(" ");
  };

  const hasFilters =
    search.trim() !== "" ||
    typeFilter !== "ALL" ||
    statusFilter !== "ALL";

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("ALL");
    setStatusFilter("ALL");
  };

  // =====================================================
  // ADD
  // =====================================================

  const openAddForm = () => {
    setEditingEquipment(null);

    setForm({
      equipmentCode: "",
      name: "",
      type:
        equipmentTypes[0] || "",
      quantity: 1,
      availableQuantity: 1,
      roomId: "",
      status:
        equipmentStatuses[0] || "",
      description: "",
      active: true,
    });

    setError("");
    setShowForm(true);
  };

  // =====================================================
  // EDIT
  // =====================================================

  const openEditForm = (
    item: EquipmentResponse
  ) => {
    setEditingEquipment(item);

    setForm({
      equipmentCode:
        item.equipmentCode || "",
      name: item.name || "",
      type: item.type || "",
      quantity:
        item.quantity ?? 1,
      availableQuantity:
        item.availableQuantity ?? 0,
      roomId:
        item.roomId || "",
      status:
        item.status || "",
      description:
        item.description || "",
      active: item.active ?? true,
    });

    setSelectedEquipment(null);
    setError("");
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) {
      return;
    }

    setShowForm(false);
    setEditingEquipment(null);
  };

  // =====================================================
  // SAVE
  // =====================================================

  const handleSave = async (
    event: FormEvent
  ) => {
    event.preventDefault();

    if (!form.equipmentCode.trim()) {
      setError(
        "Equipment code is required."
      );
      return;
    }

    if (!form.name.trim()) {
      setError(
        "Equipment name is required."
      );
      return;
    }

    if (!form.type.trim()) {
      setError(
        "Equipment type is required."
      );
      return;
    }

    if (!form.status.trim()) {
      setError(
        "Equipment status is required."
      );
      return;
    }

    if (form.quantity < 1) {
      setError(
        "Quantity must be at least 1."
      );
      return;
    }

    if (form.availableQuantity < 0) {
      setError(
        "Available quantity cannot be negative."
      );
      return;
    }

    if (
      form.availableQuantity >
      form.quantity
    ) {
      setError(
        "Available quantity cannot be greater than total quantity."
      );
      return;
    }

    try {
      setSaving(true);
      setError("");

      const request: EquipmentRequest = {
        equipmentCode:
          form.equipmentCode.trim(),

        name: form.name.trim(),

        type: form.type.trim(),

        quantity: form.quantity,

        availableQuantity:
          form.availableQuantity,

        roomId:
          form.roomId || undefined,

        status: form.status.trim(),

        description:
          form.description?.trim() || "",

        active: form.active,
      };

      if (editingEquipment) {
        await updateReceptionistEquipment(
          editingEquipment.id,
          request
        );
      } else {
        await createReceptionistEquipment(
          request
        );
      }

      setShowForm(false);
      setEditingEquipment(null);

      await loadData(true);
    } catch (error) {
      console.error(
        "Failed to save equipment:",
        error
      );

      setError(
        "Unable to save equipment. Please check the entered values."
      );
    } finally {
      setSaving(false);
    }
  };

  // =====================================================
  // TOGGLE ACTIVE / INACTIVE
  // =====================================================

  const toggleEquipmentActive =
    async (
      item: EquipmentResponse
    ) => {
      try {
        setError("");

        const request: EquipmentRequest =
          {
            equipmentCode:
              item.equipmentCode,

            name: item.name,

            type: item.type,

            quantity:
              item.quantity ?? 1,

            availableQuantity:
              item.availableQuantity ?? 0,

            roomId:
              item.roomId || undefined,

            status: item.status,

            description:
              item.description || "",

            active: !item.active,
          };

        await updateReceptionistEquipment(
          item.id,
          request
        );

        await loadData(true);

        if (
          selectedEquipment?.id ===
          item.id
        ) {
          setSelectedEquipment({
            ...item,
            active: !item.active,
          });
        }
      } catch (error) {
        console.error(
          "Failed to update equipment:",
          error
        );

        setError(
          "Unable to update equipment status."
        );
      }
    };

  // =====================================================
  // DELETE
  // =====================================================

  const handleDelete = async (
    item: EquipmentResponse
  ) => {
    const confirmed =
      window.confirm(
        `Are you sure you want to delete "${item.name}"?`
      );

    if (!confirmed) {
      return;
    }

    try {
      setError("");

      await deleteReceptionistEquipment(
        item.id
      );

      setSelectedEquipment(null);

      await loadData(true);
    } catch (error) {
      console.error(
        "Failed to delete equipment:",
        error
      );

      setError(
        "Unable to delete equipment."
      );
    }
  };

  // =====================================================
  // UI
  // =====================================================

  return (
    <div className="min-h-screen bg-[#F8F6F0] p-6 md:p-8">
      <div className="mx-auto max-w-7xl">

      {/* HEADER */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#71834F]">
            INVENTORY MANAGEMENT
          </p>

          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-[#1F3D2E]">
            Equipment
          </h1>

          <p className="mt-1.5 max-w-2xl text-sm text-[#6A6258] md:text-base">
            Manage therapy equipment,
            quantities, availability and
            room assignments.
          </p>
        </div>

        <div className="flex items-center">
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1F3D2E] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#294C3A]"
          >
            <Plus size={18} />
            Add Equipment
          </button>
        </div>
      </div>

      {/* ERROR */}

      {error && (
        <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#E6C7C1] bg-[#FDF0ED] px-5 py-3.5 text-sm font-medium text-[#914D43]">
          <span>{error}</span>

          <button
            type="button"
            onClick={() =>
              setError("")
            }
            className="rounded-lg p-1 transition hover:bg-[#F6DDD8]"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* SUMMARY */}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

        <div className="h-full rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA] p-6 shadow-sm transition duration-200 hover:border-[#C2D4EB] hover:bg-[#E7EFF9] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#365F91]">
                Equipment Items
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#365F91]">
                {loading
                  ? "—"
                  : equipmentItems}
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
              <Package size={20} />
            </div>
          </div>
        </div>

        <div className="h-full rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-6 shadow-sm transition duration-200 hover:border-[#DEC9AA] hover:bg-[#EFE7DA] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#936B3D]">
                Total Quantity
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#936B3D]">
                {loading
                  ? "—"
                  : totalEquipment}
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EDE1CF] text-[#936B3D]">
              <Users size={20} />
            </div>
          </div>
        </div>

        <div className="h-full rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-6 shadow-sm transition duration-200 hover:border-[#BCD9CB] hover:bg-[#E2EFE9] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#34765E]">
                Available Quantity
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#34765E]">
                {loading
                  ? "—"
                  : totalAvailable}
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>

        <div className="h-full rounded-2xl border border-[#DED6ED] bg-[#F0EDF7] p-6 shadow-sm transition duration-200 hover:border-[#CFC4E4] hover:bg-[#EAE5F5] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#76649A]">
                Active Equipment
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#76649A]">
                {loading
                  ? "—"
                  : activeEquipment}
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E5DFF0] text-[#76649A]">
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* SEARCH */}

      <div className="mt-7 rounded-2xl border border-[#C8DCCB] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center">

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
              placeholder="Search equipment, code, type or room..."
              className="h-12 w-full rounded-xl border border-[#DED8CB] bg-[#FCFBF8] pl-11 pr-4 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(event) =>
              setTypeFilter(
                event.target.value
              )
            }
            className="h-12 rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
          >
            <option value="ALL">
              All Types
            </option>

            {equipmentTypes.map(
              (type) => (
                <option
                  key={type}
                  value={type}
                >
                  {formatValue(type)}
                </option>
              )
            )}
          </select>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value
              )
            }
            className="h-12 rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
          >
            <option value="ALL">
              All Status
            </option>

            {equipmentStatuses.map(
              (status) => (
                <option
                  key={status}
                  value={status}
                >
                  {formatValue(status)}
                </option>
              )
            )}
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

      {/* CARDS */}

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
              Loading equipment...
            </p>
          </div>
        ) : filteredEquipment.length ===
          0 ? (
          <div className="rounded-2xl border border-dashed border-[#CFD9C8] bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3EA] text-[#53683D]">
              <Package size={24} />
            </div>

            <h2 className="mt-4 text-base font-semibold text-[#1F3D2E]">
              No equipment found
            </h2>

            <p className="mt-1.5 text-sm text-[#7A806F]">
              Try changing your search
              or filters.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredEquipment.map(
              (item) => (
                <div
                  key={item.id}
                  className="group flex h-full flex-col rounded-2xl border border-[#C8DCCB] bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#8EAF95] hover:shadow-sm"
                >

                  {/* CARD HEADER */}

                  <div className="flex items-start justify-between gap-3">

                    <button
                      type="button"
                      onClick={() =>
                        setSelectedEquipment(
                          item
                        )
                      }
                      className="flex min-w-0 items-start gap-3.5 text-left"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EAF3EF] text-[#1F3D2E]">
                        <Package size={20} />
                      </div>

                      <div className="min-w-0">
                        <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#7A806F]">
                          {item.equipmentCode}
                        </p>

                        <h2 className="mt-1 truncate text-base font-semibold text-[#1F3D2E]">
                          {item.name}
                        </h2>
                      </div>
                    </button>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                        item.active
                          ? "border border-[#CFE4D9] bg-[#EAF3EF] text-[#2F684E]"
                          : "border border-[#E9DCC8] bg-[#F5EFE5] text-[#936B3D]"
                      }`}
                    >
                      {item.active
                        ? "Active"
                        : "Inactive"}
                    </span>
                  </div>

                  {/* TYPE */}

                  <div className="mt-4">
                    <span className="inline-flex items-center rounded-full border border-[#E9DCC8] bg-[#F5EFE5] px-3 py-1 text-xs font-medium text-[#936B3D]">
                      {formatValue(
                        item.type
                      )}
                    </span>
                  </div>

                  {/* DESCRIPTION */}

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedEquipment(
                        item
                      )
                    }
                    className="mt-4 min-h-[48px] text-left"
                  >
                    <p className="line-clamp-2 text-sm leading-6 text-[#5F665D]">
                      {item.description ||
                        "No description available for this equipment."}
                    </p>
                  </button>

                  {/* QUANTITY */}

                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#D4E1CD] bg-[#EEF3EA]/75 px-3.5 py-2.5">
                      <p className="text-xs text-[#4F6B43]">
                        Quantity
                      </p>

                      <p className="mt-0.5 text-base font-semibold text-[#1F3D2E]">
                        {item.quantity ??
                          0}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] px-3.5 py-2.5">
                      <p className="text-xs text-[#4A7565]">
                        Available
                      </p>

                      <p className="mt-0.5 text-base font-semibold text-[#34765E]">
                        {item.availableQuantity ??
                          0}
                      </p>
                    </div>
                  </div>

                  {/* ROOM */}

                  <div className="mt-3.5 flex items-center gap-2.5 rounded-xl border border-[#ECEFE6] bg-[#FAFBF8] px-3.5 py-2.5">
                    <Users
                      size={15}
                      className="shrink-0 text-[#4F6B43]"
                    />

                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#7A806F]">
                        Assigned Room
                      </p>

                      <p className="truncate text-sm font-medium text-[#1F3D2E]">
                        {getRoomDisplay(
                          item.roomId
                        )}
                      </p>
                    </div>
                  </div>

                  {/* STATUS */}

                  <div className="mt-3.5 flex items-center justify-between">
                    <span className="text-xs text-[#7A806F]">
                      Status
                    </span>

                    <span className="inline-flex items-center rounded-full border border-[#D5E1F0] bg-[#EEF3FA] px-2.5 py-0.5 text-xs font-medium text-[#365F91]">
                      {formatValue(
                        item.status
                      )}
                    </span>
                  </div>

                  {/* ACTIONS */}

                  <div className="mt-auto pt-4">
                  <div className="flex items-center gap-2 border-t border-[#ECEFE6] pt-4">

                    <button
                      type="button"
                      onClick={() =>
                        openEditForm(
                          item
                        )
                      }
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C2] bg-white px-3 text-xs font-medium text-[#1F3D2E] transition hover:border-[#9EB89B] hover:bg-[#F3F7F1]"
                    >
                      <Edit size={14} />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        toggleEquipmentActive(
                          item
                        )
                      }
                      className={`inline-flex h-10 flex-1 items-center justify-center rounded-xl px-3 text-xs font-medium transition ${
                        item.active
                          ? "border border-[#C7D7C2] bg-[#F4F7F2] text-[#37513D] hover:border-[#9EB89B] hover:bg-[#EAF1E6]"
                          : "bg-[#1F3D2E] text-white hover:bg-[#294C3A]"
                      }`}
                    >
                      {item.active
                        ? "Mark Inactive"
                        : "Mark Active"}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleDelete(
                          item
                        )
                      }
                      title="Delete Equipment"
                      aria-label="Delete Equipment"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6C7C1] bg-[#FDF6F5] text-[#A05249] transition hover:bg-[#FAE9E6] hover:text-[#873E36]"
                    >
                      <Trash2
                        size={15}
                      />
                    </button>
                  </div>
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* =====================================================
          DETAILS MODAL
      ===================================================== */}

      {selectedEquipment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
          onClick={() =>
            setSelectedEquipment(
              null
            )
          }
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#DCE5D5] bg-white shadow-2xl"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#ECE6D8] bg-[#FAF8F2] px-6 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#71834F]">
                  Equipment Details
                </p>

                <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#1F3D2E]">
                  {selectedEquipment.name}
                </h2>

                <span className="mt-2 inline-flex items-center rounded-full border border-[#DCE5D5] bg-white px-2.5 py-0.5 text-xs font-medium uppercase tracking-wider text-[#5F6F5C]">
                  {
                    selectedEquipment.equipmentCode
                  }
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedEquipment(
                    null
                  )
                }
                className="rounded-xl p-2 text-[#7A806F] transition hover:bg-[#EFECE3] hover:text-[#1F3D2E]"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-5 px-6 py-6">

              <div className="flex flex-wrap gap-2.5">
                <span className="rounded-full border border-[#E9DCC8] bg-[#F5EFE5] px-3 py-1.5 text-xs font-medium text-[#936B3D]">
                  {formatValue(
                    selectedEquipment.type
                  )}
                </span>

                <span
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                    selectedEquipment.active
                      ? "border border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
                      : "border border-[#E9DCC8] bg-[#F5EFE5] text-[#936B3D]"
                  }`}
                >
                  {selectedEquipment.active
                    ? "Active"
                    : "Inactive"}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E9DCC8] bg-[#F5EFE5] px-4 py-3.5">
                  <p className="text-xs font-medium text-[#7E613E]">
                    Quantity
                  </p>

                  <p className="mt-1 text-base font-semibold text-[#936B3D]">
                    {
                      selectedEquipment.quantity ??
                      0
                    }
                  </p>
                </div>

                <div className="rounded-xl border border-[#CFE4D9] bg-[#EAF3EF] px-4 py-3.5">
                  <p className="text-xs font-medium text-[#4A7565]">
                    Available
                  </p>

                  <p className="mt-1 text-base font-semibold text-[#34765E]">
                    {
                      selectedEquipment.availableQuantity ??
                      0
                    }
                  </p>
                </div>

                <div className="rounded-xl border border-[#D5E1F0] bg-[#EEF3FA] px-4 py-3.5">
                  <p className="text-xs font-medium text-[#4E6D94]">
                    Status
                  </p>

                  <p className="mt-1 text-sm font-semibold text-[#365F91]">
                    {formatValue(
                      selectedEquipment.status
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 rounded-xl border border-[#D4E1CD] bg-[#EEF3EA]/75 px-4 py-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E1EAD9] text-[#4F6B43]">
                  <Users size={18} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#53683D]">
                    Assigned Room
                  </p>

                  <p className="mt-0.5 truncate text-sm font-semibold text-[#1F3D2E]">
                    {getRoomDisplay(
                      selectedEquipment.roomId
                    )}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#DCE5D5] bg-[#FAFBF8] px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7A806F]">
                  Description
                </p>

                <p className="mt-2 text-sm leading-7 text-[#4E574E]">
                  {selectedEquipment.description ||
                    "No description available."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[#ECE6D8] bg-[#FAF8F2] px-6 py-4">

              <button
                type="button"
                onClick={() =>
                  openEditForm(
                    selectedEquipment
                  )
                }
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#C7D7C2] bg-white px-4 py-3 text-sm font-medium text-[#1F3D2E] transition hover:border-[#9EB89B] hover:bg-[#F3F7F1]"
              >
                <Edit size={15} />
                Edit
              </button>

              <button
                type="button"
                onClick={() =>
                  toggleEquipmentActive(
                    selectedEquipment
                  )
                }
                className={`flex-1 rounded-xl px-4 py-3 text-sm font-medium transition ${
                  selectedEquipment.active
                    ? "border border-[#C7D7C2] bg-[#F4F7F2] text-[#37513D] hover:border-[#9EB89B] hover:bg-[#EAF1E6]"
                    : "bg-[#1F3D2E] text-white hover:bg-[#294C3A]"
                }`}
              >
                {selectedEquipment.active
                  ? "Mark Inactive"
                  : "Mark Active"}
              </button>

              <button
                type="button"
                onClick={() =>
                  handleDelete(
                    selectedEquipment
                  )
                }
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E6C7C1] bg-[#FDF6F5] text-[#A05249] transition hover:bg-[#FAE9E6] hover:text-[#873E36]"
                title="Delete Equipment"
                aria-label="Delete Equipment"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          ADD / EDIT MODAL
      ===================================================== */}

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
            {/* MODAL HEADER */}
            <div className="flex items-center justify-between border-b border-[#ECE6D8] bg-[#FAF8F2] px-6 py-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF3EF] text-[#1F3D2E]">
                  <Package size={20} />
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#71834F]">
                    Equipment Management
                  </p>

                  <h2 className="mt-1 text-xl font-semibold text-[#1F3D2E]">
                    {editingEquipment ? "Edit Equipment" : "Add Equipment"}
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

            {/* MODAL BODY */}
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
                    Enter the equipment identification and category.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#374338]">
                      Equipment Code <span className="text-[#A65B50]">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.equipmentCode}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          equipmentCode: event.target.value,
                        })
                      }
                      placeholder="e.g. EQ-001"
                      className="w-full rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#374338]">
                      Equipment Name <span className="text-[#A65B50]">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          name: event.target.value,
                        })
                      }
                      placeholder="e.g. Abhyanga Massage Table"
                      className="w-full rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#374338]">
                      Equipment Type <span className="text-[#A65B50]">*</span>
                    </label>
                    <select
                      value={form.type}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          type: event.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    >
                      <option value="">Select equipment type</option>
                      {equipmentTypes.map((type) => (
                        <option key={type} value={type}>
                          {formatValue(type)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#374338]">
                      Equipment Status <span className="text-[#A65B50]">*</span>
                    </label>
                    <select
                      value={form.status}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          status: event.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    >
                      <option value="">Select status</option>
                      {equipmentStatuses.map((status) => (
                        <option key={status} value={status}>
                          {formatValue(status)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* INVENTORY */}
              <div className="mt-7 border-t border-[#ECEFE6] pt-6">
                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-[#1F3D2E]">
                    Inventory & Assignment
                  </h3>
                  <p className="mt-1 text-xs text-[#7A806F]">
                    Set quantities and assign the equipment to a room.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#374338]">
                      Total Quantity <span className="text-[#A65B50]">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={form.quantity}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          quantity: Number(event.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    />
                    <p className="mt-1.5 text-[11px] text-[#8A8174]">
                      Total number of units owned.
                    </p>
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#374338]">
                      Available Quantity <span className="text-[#A65B50]">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={form.quantity}
                      value={form.availableQuantity}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          availableQuantity: Number(event.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    />
                    <p className="mt-1.5 text-[11px] text-[#8A8174]">
                      Units currently ready for use.
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-2 block text-xs font-semibold text-[#374338]">
                      Assigned Room
                    </label>
                    <select
                      value={form.roomId || ""}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          roomId: event.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    >
                      <option value="">Unassigned</option>
                      {rooms
                        .filter((room) => room.active)
                        .map((room) => (
                          <option key={room.id} value={room.id}>
                            {room.roomNumber} — {room.name}
                          </option>
                        ))}
                    </select>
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
                  rows={3}
                  value={form.description || ""}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      description: event.target.value,
                    })
                  }
                  placeholder="Describe the equipment, its purpose or any useful notes..."
                  className="w-full resize-none rounded-xl border border-[#DED8CB] bg-[#FCFBF8] px-4 py-3 text-sm leading-6 text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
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
                          form.active
                            ? "text-[#34765E]"
                            : "text-[#936B3D]"
                        }
                      />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-[#1F3D2E]">
                        Equipment is {form.active ? "Active" : "Inactive"}
                      </p>
                      <p className="mt-0.5 text-xs text-[#6A6258]">
                        {form.active
                          ? "This equipment can be used in the system."
                          : "This equipment will remain unavailable for use."}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        active: !form.active,
                      })
                    }
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      form.active ? "bg-[#34765E]" : "bg-[#C8C1B6]"
                    }`}
                    aria-label="Toggle equipment active status"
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

                  {editingEquipment ? "Update Equipment" : "Add Equipment"}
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

export default ReceptionistEquipmentPage;