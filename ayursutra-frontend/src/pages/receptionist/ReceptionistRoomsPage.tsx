import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import {
  BedDouble,
  Building2,
  CheckCircle2,
  Edit,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";

import {
  createReceptionistRoom,
  deleteReceptionistRoom,
  getReceptionistRooms,
  updateReceptionistRoom,
  type RoomRequest,
  type RoomResponse,
  type RoomType,
} from "../../services/receptionist/receptionistService";

function ReceptionistRoomsPage() {
  const [rooms, setRooms] = useState<RoomResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [selectedRoom, setSelectedRoom] =
    useState<RoomResponse | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingRoom, setEditingRoom] =
    useState<RoomResponse | null>(null);

  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<RoomRequest>({
    roomNumber: "",
    name: "",
    type: "THERAPY_ROOM",
    capacity: 1,
    description: "",
    active: true,
  });

  const loadRooms = async (isRefresh = false) => {
    try {
      setError("");

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const data = await getReceptionistRooms();

      setRooms(data);
    } catch (err) {
      console.error("Failed to load rooms:", err);
      setError("Unable to load rooms.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadRooms();
  }, []);

  const roomTypes = useMemo(() => {
    const uniqueTypes = Array.from(
      new Set(
        rooms
          .map((room) => room.type)
          .filter(Boolean)
      )
    );

    return uniqueTypes.sort();
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const query = search.trim().toLowerCase();

    return rooms.filter((room) => {
      const matchesSearch =
        !query ||
        room.roomNumber
          .toLowerCase()
          .includes(query) ||
        room.name
          .toLowerCase()
          .includes(query) ||
        room.type
          .toString()
          .toLowerCase()
          .includes(query) ||
        (room.description || "")
          .toLowerCase()
          .includes(query);

      const matchesType =
        typeFilter === "ALL" ||
        room.type === typeFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && room.active) ||
        (statusFilter === "INACTIVE" && !room.active);

      return (
        matchesSearch &&
        matchesType &&
        matchesStatus
      );
    });
  }, [
    rooms,
    search,
    typeFilter,
    statusFilter,
  ]);

  const activeRooms = rooms.filter(
    (room) => room.active
  );

  const inactiveRooms =
    rooms.length - activeRooms.length;

  const totalCapacity = rooms.reduce(
    (total, room) =>
      total + (room.capacity || 0),
    0
  );

  const formatRoomType = (type: string) => {
    return type
      .toString()
      .toLowerCase()
      .split("_")
      .map(
        (word) =>
          word.charAt(0).toUpperCase() +
          word.slice(1)
      )
      .join(" ");
  };

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("ALL");
    setStatusFilter("ALL");
  };

  const hasFilters =
    search.trim() !== "" ||
    typeFilter !== "ALL" ||
    statusFilter !== "ALL";

  const openAddForm = () => {
    setEditingRoom(null);

    setForm({
      roomNumber: "",
      name: "",
      type: "THERAPY_ROOM",
      capacity: 1,
      description: "",
      active: true,
    });

    setShowForm(true);
  };

  const openEditForm = (room: RoomResponse) => {
    setEditingRoom(room);

    setForm({
      roomNumber: room.roomNumber,
      name: room.name,
      type: room.type as RoomType,
      capacity: room.capacity ?? 1,
      description: room.description || "",
      active: room.active,
    });

    setSelectedRoom(null);
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;

    setShowForm(false);
    setEditingRoom(null);
  };

  const handleSave = async (
    event: FormEvent
  ) => {
    event.preventDefault();

    if (!form.roomNumber.trim()) {
      setError("Room number is required.");
      return;
    }

    if (!form.name.trim()) {
      setError("Room name is required.");
      return;
    }

    if (form.capacity < 1) {
      setError("Capacity must be at least 1.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      const request: RoomRequest = {
        ...form,
        roomNumber: form.roomNumber.trim(),
        name: form.name.trim(),
        description:
          form.description?.trim() || "",
      };

      if (editingRoom) {
        await updateReceptionistRoom(
          editingRoom.id,
          request
        );
      } else {
        await createReceptionistRoom(request);
      }

      setShowForm(false);
      setEditingRoom(null);

      await loadRooms(true);
    } catch (err) {
      console.error("Failed to save room:", err);
      setError(
        "Unable to save room. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleRoomStatus = async (
    room: RoomResponse
  ) => {
    try {
      setError("");

      const request: RoomRequest = {
        roomNumber: room.roomNumber,
        name: room.name,
        type: room.type as RoomType,
        capacity: room.capacity ?? 1,
        description: room.description || "",
        active: !room.active,
      };

      await updateReceptionistRoom(
        room.id,
        request
      );

      await loadRooms(true);

      if (selectedRoom?.id === room.id) {
        setSelectedRoom({
          ...room,
          active: !room.active,
        });
      }
    } catch (err) {
      console.error(
        "Failed to update room status:",
        err
      );

      setError(
        "Unable to update room status."
      );
    }
  };

  const handleDelete = async (
    room: RoomResponse
  ) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete Room ${room.roomNumber}?`
    );

    if (!confirmed) return;

    try {
      setError("");

      await deleteReceptionistRoom(room.id);

      setSelectedRoom(null);

      await loadRooms(true);
    } catch (err) {
      console.error(
        "Failed to delete room:",
        err
      );

      setError(
        "Unable to delete room. It may be in use."
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F6F0] p-6 md:p-8">
      <div className="mx-auto max-w-7xl">
      {/* =====================================================
          HEADER
      ===================================================== */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#71834F]">
            ROOM MANAGEMENT
          </p>

          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-[#1F3D2E]">
            Rooms
          </h1>

          <p className="mt-1.5 max-w-2xl text-sm text-[#6A6258] md:text-base">
            Manage treatment rooms, their capacity
            and current availability.
          </p>
        </div>

        <div className="flex items-center">
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1F3D2E] px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#294C3A]"
          >
            <Plus size={18} />
            Add Room
          </button>
        </div>
      </div>

      {/* =====================================================
          ERROR
      ===================================================== */}

      {error && (
        <div className="mt-6 flex items-center justify-between rounded-2xl border border-[#E6C7C1] bg-[#FDF0ED] px-5 py-3.5 text-sm font-medium text-[#914D43]">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            className="rounded-lg p-1 transition hover:bg-[#F6DDD8]"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* =====================================================
          SUMMARY
      ===================================================== */}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {/* TOTAL */}

        <div className="h-full rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA] p-6 shadow-sm transition duration-200 hover:border-[#C2D4EB] hover:bg-[#E7EFF9] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#365F91]">
                Total Rooms
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#365F91]">
                {loading ? "—" : rooms.length}
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
              <Building2 size={20} />
            </div>
          </div>
        </div>

        {/* ACTIVE */}

        <div className="h-full rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-6 shadow-sm transition duration-200 hover:border-[#BCD9CB] hover:bg-[#E2EFE9] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#34765E]">
                Active Rooms
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#34765E]">
                {loading
                  ? "—"
                  : activeRooms.length}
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
                Inactive Rooms
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#936B3D]">
                {loading
                  ? "—"
                  : inactiveRooms}
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EDE1CF] text-[#936B3D]">
              <X size={20} />
            </div>
          </div>
        </div>

        {/* CAPACITY */}

        <div className="h-full rounded-2xl border border-[#DED6ED] bg-[#F0EDF7] p-6 shadow-sm transition duration-200 hover:border-[#CFC4E4] hover:bg-[#EAE5F5] hover:shadow-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#76649A]">
                Total Capacity
              </p>

              <p className="mt-2.5 text-3xl font-semibold tracking-tight text-[#76649A]">
                {loading
                  ? "—"
                  : totalCapacity}
              </p>

              <p className="mt-1 text-xs text-[#6E6089]">
                Across all rooms
              </p>
            </div>

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E5DFF0] text-[#76649A]">
              <Users size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================
          SEARCH + FILTERS
      ===================================================== */}

      <div className="mt-7 rounded-2xl border border-[#DCE5D5] bg-white p-5 shadow-sm">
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
                setSearch(event.target.value)
              }
              placeholder="Search by room number, name or type..."
              className="h-12 w-full rounded-xl border border-[#DCD9CD] bg-[#FCFBF8] pl-11 pr-4 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(event) =>
              setTypeFilter(event.target.value)
            }
            className="h-12 rounded-xl border border-[#DCD9CD] bg-[#FCFBF8] px-4 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
          >
            <option value="ALL">
              All Types
            </option>

            {roomTypes.map((type) => (
              <option
                key={type}
                value={type}
              >
                {formatRoomType(type)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
            className="h-12 rounded-xl border border-[#DCD9CD] bg-[#FCFBF8] px-4 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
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

      {/* =====================================================
          ROOMS
      ===================================================== */}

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
              Loading rooms...
            </p>
          </div>
        ) : filteredRooms.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CFD9C8] bg-white px-6 py-16 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3EA] text-[#53683D]">
              <BedDouble size={24} />
            </div>

            <h2 className="mt-4 text-base font-semibold text-[#1F3D2E]">
              No rooms found
            </h2>

            <p className="mt-1.5 text-sm text-[#7A806F]">
              Try changing your search or filters.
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
            {filteredRooms.map((room) => (
              <div
                key={room.id}
                className="group flex h-full flex-col rounded-2xl border border-[#C8DCCB] bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#8EAF95] hover:shadow-sm"
              >
                {/* HEADER */}

                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedRoom(room)
                    }
                    className="flex min-w-0 items-start gap-3.5 text-left"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EAF3EF] text-[#1F3D2E]">
                      <BedDouble size={20} />
                    </div>

                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#7A806F]">
                        Room {room.roomNumber}
                      </p>

                      <h2 className="mt-1 truncate text-base font-semibold text-[#1F3D2E]">
                        {room.name}
                      </h2>
                    </div>
                  </button>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${room.active
                        ? "border border-[#CFE4D9] bg-[#EAF3EF] text-[#2F684E]"
                        : "border border-[#E9DCC8] bg-[#F5EFE5] text-[#936B3D]"
                      }`}
                  >
                    {room.active
                      ? "Active"
                      : "Inactive"}
                  </span>
                </div>

                {/* TYPE */}

                <div className="mt-4">
                  <span className="inline-flex items-center rounded-full border border-[#E9DCC8] bg-[#F5EFE5] px-3 py-1 text-xs font-medium text-[#936B3D]">
                    {formatRoomType(
                      room.type
                    )}
                  </span>
                </div>

                {/* DESCRIPTION */}

                <button
                  type="button"
                  onClick={() =>
                    setSelectedRoom(room)
                  }
                  className="mt-4 min-h-[72px] text-left"
                >
                  <p className="line-clamp-3 text-sm leading-relaxed text-[#5F665D]">
                    {room.description ||
                      "No description available for this room."}
                  </p>
                </button>

                {/* FOOTER */}

                <div className="mt-auto flex items-center justify-between pt-5">
                  <div className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5D5] bg-[#EAF3EF]/75 px-3 py-1.5 text-xs font-medium text-[#2F5A45]">
                    <Users size={15} className="text-[#34765E]" />

                    <span>
                      Capacity: {room.capacity}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedRoom(room)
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
                    onClick={() => openEditForm(room)}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C2] bg-white px-3 text-xs font-medium text-[#1F3D2E] transition hover:border-[#9EB89B] hover:bg-[#F3F7F1]"
                  >
                    <Edit size={14} />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleRoomStatus(room)}
                    className={`inline-flex h-10 flex-1 items-center justify-center rounded-xl px-3 text-xs font-medium transition ${room.active
                        ? "border border-[#C7D7C2] bg-[#F4F7F2] text-[#37513D] hover:border-[#9EB89B] hover:bg-[#EAF1E6]"
                        : "bg-[#1F3D2E] text-white hover:bg-[#294C3A]"
                      }`}
                  >
                    {room.active
                      ? "Mark Inactive"
                      : "Mark Active"}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(room)}
                    title="Delete Room"
                    aria-label="Delete Room"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6C7C1] bg-[#FDF6F5] text-[#A05249] transition hover:bg-[#FAE9E6] hover:text-[#873E36]"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* =====================================================
          DETAILS MODAL
      ===================================================== */}

      {selectedRoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
          onClick={() =>
            setSelectedRoom(null)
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
                  Room Details
                </p>

                <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#1F3D2E]">
                  {selectedRoom.name}
                </h2>

                <p className="mt-1 text-sm text-[#7A806F]">
                  Room{" "}
                  {selectedRoom.roomNumber}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedRoom(null)
                }
                className="rounded-xl p-2 text-[#7A806F] transition hover:bg-[#EFECE3] hover:text-[#1F3D2E]"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-5 px-6 py-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full border border-[#E9DCC8] bg-[#F5EFE5] px-3 py-1.5 text-xs font-medium text-[#936B3D]">
                  {formatRoomType(
                    selectedRoom.type
                  )}
                </span>

                <span
                  className={`rounded-full px-3 py-1.5 text-xs font-medium ${selectedRoom.active
                      ? "border border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
                      : "border border-[#E9DCC8] bg-[#F5EFE5] text-[#936B3D]"
                    }`}
                >
                  {selectedRoom.active
                    ? "Active"
                    : "Inactive"}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#D4E1CD] bg-[#EEF3EA]/70 px-4 py-3.5">
                  <p className="text-xs font-medium text-[#53683D]">
                    Room Number
                  </p>

                  <p className="mt-1 text-sm font-semibold text-[#1F3D2E]">
                    {selectedRoom.roomNumber}
                  </p>
                </div>

                <div className="rounded-xl border border-[#D4E1CD] bg-[#EEF3EA]/70 px-4 py-3.5">
                  <p className="text-xs font-medium text-[#53683D]">
                    Capacity
                  </p>

                  <p className="mt-1 text-sm font-semibold text-[#1F3D2E]">
                    {selectedRoom.capacity}{" "}
                    {selectedRoom.capacity === 1
                      ? "person"
                      : "people"}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#DCE5D5] bg-[#FAFBF8] px-4 py-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#7A806F]">
                  Description
                </p>

                <p className="mt-2 text-sm leading-7 text-[#4E574E]">
                  {selectedRoom.description ||
                    "No description available for this room."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-[#ECE6D8] bg-[#FAF8F2] px-6 py-4">
              <button
                type="button"
                onClick={() =>
                  openEditForm(
                    selectedRoom
                  )
                }
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#C7D7C2] bg-white px-4 py-3 text-sm font-medium text-[#1F3D2E] transition hover:border-[#9EB89B] hover:bg-[#F3F7F1]"
              >
                <Edit size={16} />
                Edit
              </button>

              <button
                type="button"
                onClick={() =>
                  toggleRoomStatus(
                    selectedRoom
                  )
                }
                className={`flex-1 rounded-xl px-4 py-3 text-sm font-medium transition ${
                  selectedRoom.active
                    ? "border border-[#C7D7C2] bg-[#F4F7F2] text-[#37513D] hover:border-[#9EB89B] hover:bg-[#EAF1E6]"
                    : "bg-[#1F3D2E] text-white hover:bg-[#294C3A]"
                }`}
              >
                {selectedRoom.active
                  ? "Mark Inactive"
                  : "Mark Active"}
              </button>

              <button
                type="button"
                onClick={() =>
                  handleDelete(
                    selectedRoom
                  )
                }
                title="Delete Room"
                aria-label="Delete Room"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E6C7C1] bg-[#FDF6F5] text-[#A05249] transition hover:bg-[#FAE9E6] hover:text-[#873E36]"
              >
                <Trash2 size={17} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          ADD / EDIT ROOM MODAL
      ===================================================== */}

      {showForm && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          onClick={closeForm}
        >
          <form
            onSubmit={handleSave}
            onClick={(event) =>
              event.stopPropagation()
            }
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DCE5D5] bg-white shadow-2xl"
          >
            {/* HEADER */}

            <div className="flex items-start justify-between gap-4 border-b border-[#ECE6D8] bg-[#FAF8F2] px-6 py-5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF3EF] text-[#1F3D2E]">
                  <BedDouble size={20} />
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#71834F]">
                    Room Management
                  </p>

                  <h2 className="mt-1 text-xl font-semibold text-[#1F3D2E]">
                    {editingRoom
                      ? "Edit Room"
                      : "Add Room"}
                  </h2>

                  <p className="mt-0.5 text-xs text-[#7A806F]">
                    Enter the room details below.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-xl p-2 text-[#7A806F] transition hover:bg-[#EFECE3] hover:text-[#1F3D2E]"
              >
                <X size={19} />
              </button>
            </div>

            {/* BODY */}

            <div className="overflow-y-auto px-6 py-6">
              <div>
                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-[#1F3D2E]">
                    Room Specifications
                  </h3>
                  <p className="mt-0.5 text-xs text-[#7A806F]">
                    Configure room identifier, category, and patient capacity.
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  {/* ROOM NUMBER */}

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#374338]">
                      Room Number
                    </label>

                    <input
                      type="text"
                      value={form.roomNumber}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          roomNumber:
                            event.target.value,
                        })
                      }
                      placeholder="e.g. R-101"
                      className="w-full rounded-xl border border-[#DCD9CD] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    />
                  </div>

                  {/* NAME */}

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#374338]">
                      Room Name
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
                      placeholder="e.g. Panchakarma Room 1"
                      className="w-full rounded-xl border border-[#DCD9CD] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    />
                  </div>

                  {/* TYPE */}

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#374338]">
                      Room Type
                    </label>

                    <select
                      value={form.type}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          type: event.target
                            .value as RoomType,
                        })
                      }
                      className="w-full rounded-xl border border-[#DCD9CD] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    >
                      <option value="THERAPY_ROOM">
                        Therapy Room
                      </option>

                      <option value="PANCHAKARMA_ROOM">
                        Panchakarma Room
                      </option>

                      <option value="CONSULTATION_ROOM">
                        Consultation Room
                      </option>

                      <option value="STEAM_ROOM">
                        Steam Room
                      </option>

                      <option value="SHIRODHARA_ROOM">
                        Shirodhara Room
                      </option>

                      <option value="RECOVERY_ROOM">
                        Recovery Room
                      </option>
                    </select>
                  </div>

                  {/* CAPACITY */}

                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#374338]">
                      Capacity
                    </label>

                    <input
                      type="number"
                      min="1"
                      value={form.capacity}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          capacity: Number(
                            event.target.value
                          ),
                        })
                      }
                      className="w-full rounded-xl border border-[#DCD9CD] bg-[#FCFBF8] px-4 py-3 text-sm text-[#1F3D2E] outline-none transition focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                    />
                  </div>
                </div>
              </div>

              {/* DESCRIPTION */}

              <div className="mt-6 border-t border-[#ECEFE6] pt-6">
                <label className="mb-2 block text-xs font-semibold text-[#374338]">
                  Description
                </label>

                <textarea
                  rows={4}
                  value={form.description || ""}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      description:
                        event.target.value,
                    })
                  }
                  placeholder="Describe the room..."
                  className="w-full resize-none rounded-xl border border-[#DCD9CD] bg-[#FCFBF8] px-4 py-3 text-sm leading-6 text-[#1F3D2E] outline-none transition placeholder:text-[#8E9588] focus:border-[#78927F] focus:ring-2 focus:ring-[#78927F]/20"
                />
              </div>

              {/* ACTIVE */}

              <div className="mt-6 border-t border-[#ECEFE6] pt-6">
                <label className="flex cursor-pointer items-center gap-3.5 rounded-xl border border-[#CFE4D9] bg-[#EAF3EF]/75 px-4 py-3.5">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        active:
                          event.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#1F3D2E]"
                  />

                  <div>
                    <p className="text-sm font-semibold text-[#1F3D2E]">
                      Active Room
                    </p>

                    <p className="text-xs text-[#4A7565]">
                      This room can be used for
                      scheduling.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {/* FOOTER */}

            <div className="flex justify-end gap-3 border-t border-[#ECE6D8] bg-[#FAF8F2] px-6 py-4">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-xl border border-[#D4DCCE] bg-white px-5 py-2.5 text-sm font-medium text-[#374338] transition hover:border-[#B6C5B0] hover:bg-[#F5F7F2] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-[#1F3D2E] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#294C3A] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving && (
                  <RefreshCw
                    size={15}
                    className="animate-spin"
                  />
                )}

                {editingRoom
                  ? "Update Room"
                  : "Add Room"}
              </button>
            </div>
          </form>
        </div>
      )}
      </div>
    </div>
  );
}

export default ReceptionistRoomsPage;