import { useEffect, useState, useMemo } from "react";
import {
  Package,
  Plus,
  Search,
  AlertTriangle,
  Droplet,
  ArrowUpDown,
  CheckCircle2,
  Trash2,
  X,
} from "lucide-react";
import apiClient from "../../services/api/client";

interface InventoryItem {
  id: string;
  name: string;
  category: string;
  currentStock: number;
  unit: string;
  minimumThreshold: number;
  pricePerUnit: number;
  batchNumber?: string;
  expiryDate?: string;
  supplier?: string;
  storageLocation?: string;
}

const getCategoryBadgeClasses = (category: string) => {
  switch (category) {
    case "MEDICATED_OIL":
      return "border-[#E9DCC8] bg-[#F5EFE5] text-[#936B43]";
    case "HERBAL_POWDER":
      return "border-[#C8DCCB] bg-[#EAF0E3] text-[#1F3D2E]";
    case "KWATHA":
      return "border-[#D5E1F0] bg-[#EEF3FA] text-[#365F91]";
    case "GHEE":
      return "border-[#E5C896] bg-[#FDF6E9] text-[#A66B43]";
    case "CONSUMABLE":
      return "border-[#DED6ED] bg-[#F0EDF7] text-[#76649A]";
    case "LINEN":
      return "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]";
    default:
      return "border-[#D4E2D6] bg-[#EAF0E3] text-[#4C5C4E]";
  }
};

export default function ReceptionistInventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showStockModal, setShowStockModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [stockDelta, setStockDelta] = useState<number>(0);
  const [stockReason, setStockReason] = useState("Restock shipment");

  // Form State for Add Item
  const [formData, setFormData] = useState({
    name: "",
    category: "MEDICATED_OIL",
    currentStock: 1000,
    unit: "ml",
    minimumThreshold: 200,
    pricePerUnit: 1.5,
    batchNumber: "",
    expiryDate: "",
    supplier: "",
    storageLocation: "Pharmacy Rack A1",
  });

  const fetchInventory = async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const res = await apiClient.get("/inventory");
      setItems(res.data?.data || []);
    } catch (err) {
      console.error("Failed to load inventory items", err);
      setErrorMessage("Unable to load pharmacy inventory. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.supplier || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.batchNumber || "").toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory =
        selectedCategory === "ALL" || item.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [items, searchTerm, selectedCategory]);

  const lowStockCount = useMemo(() => {
    return items.filter((item) => item.currentStock <= item.minimumThreshold).length;
  }, [items]);

  const oilsCount = useMemo(() => {
    return items.filter((item) => item.category === "MEDICATED_OIL").length;
  }, [items]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    try {
      await apiClient.post("/inventory", formData);
      setShowAddModal(false);
      fetchInventory();
      setFormData({
        name: "",
        category: "MEDICATED_OIL",
        currentStock: 1000,
        unit: "ml",
        minimumThreshold: 200,
        pricePerUnit: 1.5,
        batchNumber: "",
        expiryDate: "",
        supplier: "",
        storageLocation: "Pharmacy Rack A1",
      });
    } catch (err: any) {
      console.error("Failed to create inventory item", err);
      setErrorMessage(err?.response?.data?.message || "Failed to add inventory item.");
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    setErrorMessage("");
    try {
      await apiClient.patch(`/inventory/${selectedItem.id}/stock`, {
        changeAmount: stockDelta,
        reason: stockReason,
      });
      setShowStockModal(false);
      fetchInventory();
    } catch (err: any) {
      console.error("Failed to adjust stock", err);
      setErrorMessage(err?.response?.data?.message || "Failed to adjust stock quantity.");
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!window.confirm("Are you sure you want to remove this item from the pharmacy inventory?")) return;
    setErrorMessage("");
    try {
      await apiClient.delete(`/inventory/${id}`);
      fetchInventory();
    } catch (err: any) {
      console.error("Failed to delete inventory item", err);
      const status = err?.response?.status;
      if (status === 403) {
        setErrorMessage(
          "Delete action is currently restricted to Admin by the backend API (DELETE /api/inventory/{id})."
        );
      } else {
        setErrorMessage(err?.response?.data?.message || "Failed to delete inventory item.");
      }
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      {/* HEADER BAR */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#A46A4C]">
            Supply Chain & Pharmacy
          </p>
          <h1 className="font-serif text-[30px] leading-tight font-semibold tracking-[-0.02em] text-[#1F3D2E] md:text-[32px]">
            Therapy Oils & Herbal Stock
          </h1>
          <p className="mt-2 text-sm font-normal leading-relaxed text-[#6B7468]">
            Monitor medicated oils, decoctions, dry churna scrubs, and Panchakarma consumables.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex w-fit items-center justify-center gap-2 rounded-xl bg-[#1F3D2E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition duration-150 hover:bg-[#173F32] cursor-pointer"
        >
          <Plus size={16} /> Add New Herb / Oil
        </button>
      </div>

      {/* ERROR BANNER */}
      {errorMessage && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#EBD8D8] bg-[#FAEEEE] px-4 py-3 text-sm font-medium text-[#9A5145]">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage("")}
            className="rounded-lg p-1 transition hover:bg-[#F3DFDF]"
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* STATS TILES */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col justify-between rounded-2xl border border-[#D5E1F0] bg-[#EEF3FA] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-sm font-medium text-[#365F91]">
                Total Inventory Items
              </span>
              <div className="mt-2 text-3xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                {items.length}
              </div>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCE8F5] text-[#365F91]">
              <Package size={20} />
            </div>
          </div>
          <span className="mt-3 text-xs font-medium text-[#546B87]">
            Across all pharmacy racks
          </span>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#EBD8D8] bg-[#FAEEEE] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-sm font-medium text-[#9A5145]">
                Low Stock Alerts
              </span>
              <div className="mt-2 text-3xl font-semibold tracking-tight text-[#9A5145] tabular-nums">
                {lowStockCount}
              </div>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F3DFDF] text-[#9A5145]">
              <AlertTriangle size={20} />
            </div>
          </div>
          <span className="mt-3 text-xs font-medium text-[#8D5B52]">
            Below minimum threshold
          </span>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#E9DCC8] bg-[#F5EFE5] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-sm font-medium text-[#936B43]">
                Medicated Oils (Tailas)
              </span>
              <div className="mt-2 text-3xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                {oilsCount}
              </div>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EDE1CF] text-[#936B43]">
              <Droplet size={20} />
            </div>
          </div>
          <span className="mt-3 text-xs font-medium text-[#7B6448]">
            Shirodhara & Abhyanga oils
          </span>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#CFE4D9] bg-[#EAF3EF] p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-sm font-medium text-[#34765E]">
                Inventory Health
              </span>
              <div className="mt-2 text-3xl font-semibold tracking-tight text-[#1F3D2E] tabular-nums">
                {items.length > 0 ? Math.round(((items.length - lowStockCount) / items.length) * 100) : 100}%
              </div>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCECE3] text-[#34765E]">
              <CheckCircle2 size={20} />
            </div>
          </div>
          <span className="mt-3 text-xs font-medium text-[#547366]">
            Stocked above safety margin
          </span>
        </div>
      </div>

      {/* FILTER & SEARCH BAR + TABLE CARD */}
      <div className="overflow-hidden rounded-2xl border border-[#E7E1D5] bg-white shadow-xs">
        <div className="border-b border-[#E7E1D5] bg-[#FAF8F2] p-5">
          <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
            <div className="relative w-full xl:w-80">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B8771]" />
              <input
                type="text"
                placeholder="Search item, batch, or supplier..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#D4E2D6] bg-white pl-10 pr-4 text-sm text-[#1F3D2E] shadow-2xs outline-none transition placeholder:text-[#8A948C] hover:border-[#B8CEBC] focus:border-[#1F3D2E] focus:ring-2 focus:ring-[#8EAF95]/25"
              />
            </div>

            {/* CATEGORY PILLS */}
            <div className="flex w-full flex-wrap gap-2 xl:w-auto xl:justify-end">
              {["ALL", "MEDICATED_OIL", "HERBAL_POWDER", "KWATHA", "GHEE", "CONSUMABLE", "LINEN"].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                    selectedCategory === cat
                      ? "border-[#1F3D2E] bg-[#1F3D2E] text-white shadow-xs"
                      : "border-[#D4E2D6] bg-[#EAF0E3]/80 text-[#315C46] hover:border-[#B8CEBC] hover:bg-[#EAF0E3]"
                  }`}
                >
                  {cat.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* TABLE */}
        <div className="overflow-x-auto">
          <table className="min-w-[920px] w-full text-left">
            <thead>
              <tr className="border-b border-[#E7E1D5] bg-[#EAF0E3]/65">
                <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Herb / Product
                </th>
                <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Category
                </th>
                <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Current Stock
                </th>
                <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Threshold
                </th>
                <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Batch & Expiry
                </th>
                <th className="px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Location
                </th>
                <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-[#4C5C4E]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEBE0]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center">
                    <div className="mx-auto flex flex-col items-center">
                      <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-[#1F3D2E] border-t-transparent" />
                      <p className="text-sm font-medium text-[#1F3D2E]">
                        Loading pharmacy inventory...
                      </p>
                      <p className="mt-1 text-xs text-[#6B7468]">
                        Retrieving oils, herbs, batch numbers, and stock levels.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-16 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center">
                      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4E2D6] bg-[#EAF0E3] text-[#1F3D2E]">
                        <Package size={22} />
                      </div>
                      <p className="font-serif text-lg font-semibold text-[#1F3D2E]">
                        No inventory items found
                      </p>
                      <p className="mt-1 text-xs text-[#6B7468]">
                        No inventory items matching your filter. Try adjusting your search or category.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const isLow = item.currentStock <= item.minimumThreshold;
                  return (
                    <tr key={item.id} className="transition-colors hover:bg-[#FAF8F2]">
                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-[#1F3D2E]">
                          {item.name}
                        </p>
                        <span className="mt-0.5 block text-xs font-normal text-[#6B7468]">
                          {item.supplier || "In-house Ayurvedic Pharmacy"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getCategoryBadgeClasses(
                            item.category
                          )}`}
                        >
                          {item.category.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                            isLow
                              ? "border-[#EBD8D8] bg-[#FAEEEE] text-[#9A5145]"
                              : "border-[#CFE4D9] bg-[#EAF3EF] text-[#34765E]"
                          }`}
                        >
                          {item.currentStock} {item.unit}
                          {isLow && <AlertTriangle size={13} />}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-[#4C5C4E] tabular-nums">
                        {item.minimumThreshold} {item.unit}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-block rounded-md border border-[#E7E1D5] bg-[#FAF8F2] px-2 py-0.5 font-mono text-[11px] text-[#1F3D2E]">
                          {item.batchNumber || "—"}
                        </span>
                        <span className="mt-1 block text-[11px] text-[#6B7468]">
                          Exp: {item.expiryDate || "—"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-[#4C5C4E]">
                        {item.storageLocation || "Main Cabinet"}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              setSelectedItem(item);
                              setStockDelta(100);
                              setShowStockModal(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8DCCB] bg-[#EAF0E3]/80 px-2.5 py-1.5 text-xs font-semibold text-[#1F3D2E] transition hover:border-[#1F3D2E] hover:bg-[#1F3D2E] hover:text-white cursor-pointer"
                          >
                            <ArrowUpDown size={13} /> Stock
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item.id)}
                            title="Delete item"
                            aria-label="Delete item"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EBD8D8] bg-[#FAF8F2] text-[#9A5145] transition hover:border-[#D9B1B1] hover:bg-[#FAEEEE] cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD ITEM MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F3D2E]/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#E7E1D5] bg-[#F8F6F0] shadow-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#E7E1D5] bg-[#F3EFE5] px-6 py-5">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#A46A4C]">
                  Pharmacy Inventory
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-[#1F3D2E]">
                  Add Pharmacy Herb / Consumable
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4E2D6] bg-white text-[#6B7468] transition hover:bg-[#EAF0E3] hover:text-[#1F3D2E] cursor-pointer"
                aria-label="Close"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleAddItem} className="space-y-5 p-6">
              <div className="space-y-4 rounded-2xl border border-[#E7E1D5] bg-white p-4 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B8771]">
                  Product Details
                </p>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#1F3D2E]">
                    Item Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mahanarayana Taila"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8A948C] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#1F3D2E]">
                      Category
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#1F3D2E] outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                    >
                      <option value="MEDICATED_OIL">Medicated Oil</option>
                      <option value="HERBAL_POWDER">Herbal Powder (Churna)</option>
                      <option value="KWATHA">Decoction (Kwatha)</option>
                      <option value="GHEE">Medicated Ghee</option>
                      <option value="CONSUMABLE">Consumable (Varti, Cotton)</option>
                      <option value="LINEN">Therapy Linen (Droni sheets)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#1F3D2E]">
                      Unit of Measure
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. ml, gm, kg, pieces"
                      value={formData.unit}
                      onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                      className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8A948C] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-[#E7E1D5] bg-white p-4 shadow-2xs">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B8771]">
                  Stock & Batch Tracking
                </p>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#1F3D2E]">
                      Current Quantity
                    </label>
                    <input
                      type="number"
                      required
                      value={formData.currentStock}
                      onChange={(e) => setFormData({ ...formData, currentStock: parseFloat(e.target.value) || 0 })}
                      className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#1F3D2E] outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#1F3D2E]">
                      Low Stock Threshold
                    </label>
                    <input
                      type="number"
                      required
                      value={formData.minimumThreshold}
                      onChange={(e) => setFormData({ ...formData, minimumThreshold: parseFloat(e.target.value) || 0 })}
                      className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#1F3D2E] outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#1F3D2E]">
                      Batch Number
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. MN-2026-X"
                      value={formData.batchNumber}
                      onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })}
                      className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3.5 py-2.5 text-sm font-mono text-[#1F3D2E] outline-none transition placeholder:font-sans placeholder:text-[#8A948C] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#1F3D2E]">
                      Expiry Date
                    </label>
                    <input
                      type="date"
                      value={formData.expiryDate}
                      onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                      className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#1F3D2E] outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#1F3D2E]">
                    Supplier / Pharmacy Location
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Kottakkal Arya Vaidya Sala • Pharmacy Rack A1"
                    value={formData.supplier}
                    onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                    className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#1F3D2E] outline-none transition placeholder:text-[#8A948C] focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#1F3D2E] py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#173F32] cursor-pointer"
              >
                Save Herb to Inventory
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ADJUST STOCK MODAL */}
      {showStockModal && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F3D2E]/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E7E1D5] bg-[#F8F6F0] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E7E1D5] bg-[#F3EFE5] px-6 py-5">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#A46A4C]">
                  Stock Movement
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-[#1F3D2E]">
                  Adjust Stock Quantity
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowStockModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4E2D6] bg-white text-[#6B7468] transition hover:bg-[#EAF0E3] hover:text-[#1F3D2E] cursor-pointer"
                aria-label="Close"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleAdjustStock} className="space-y-4 p-6">
              <div className="rounded-2xl border border-[#C8DCCB] bg-[#EAF0E3]/80 p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#4C5C4E]">
                  Selected Item
                </p>
                <p className="mt-1 text-base font-semibold text-[#1F3D2E]">
                  {selectedItem.name}
                </p>
                <p className="mt-1 text-xs font-medium text-[#34765E]">
                  Current Quantity:{" "}
                  <span className="font-semibold text-[#1F3D2E] tabular-nums">
                    {selectedItem.currentStock} {selectedItem.unit}
                  </span>
                </p>
              </div>

              <div className="space-y-4 rounded-2xl border border-[#E7E1D5] bg-white p-4 shadow-2xs">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#1F3D2E]">
                    Quantity Change (+ to Add, - to Deduct)
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={stockDelta}
                    onChange={(e) => setStockDelta(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-4 py-3 text-center text-lg font-bold text-[#1F3D2E] tabular-nums outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#1F3D2E]">
                    Reason for Adjustment
                  </label>
                  <select
                    value={stockReason}
                    onChange={(e) => setStockReason(e.target.value)}
                    className="w-full rounded-xl border border-[#D4E2D6] bg-[#FCFBF8] px-3.5 py-2.5 text-sm text-[#1F3D2E] outline-none transition focus:border-[#1F3D2E] focus:bg-white focus:ring-2 focus:ring-[#8EAF95]/25"
                  >
                    <option value="Restock shipment received">Restock shipment received</option>
                    <option value="Session consumption">Session consumption</option>
                    <option value="Damage / Spillage">Damage / Spillage</option>
                    <option value="Annual audit reconciliation">Annual audit reconciliation</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-[#1F3D2E] py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#173F32] cursor-pointer"
              >
                Apply Stock Update
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
