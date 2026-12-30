"use client";

import { useEffect, useState } from "react";
import { BedDouble, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useManagerSite } from "@/components/ManagerSiteContext";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { SlideOver } from "@/components/ui/SlideOver";
import { useToast } from "@/components/ToastProvider";
import { formatZar } from "@/lib/format";
import type { Room, RoomType } from "@/lib/types";

function roomOccupancyChip(room: Room): { status: string; label: string } {
  if (room.status === "maintenance") return { status: "maintenance", label: "Maintenance" };
  if (room.occupied_beds >= room.bed_capacity || room.status === "full") {
    return { status: "full", label: "Full" };
  }
  if (room.occupied_beds > 0) {
    return { status: "partially_filled", label: "Partially Filled" };
  }
  return { status: "available", label: "Available" };
}

export default function ManagerRoomsPage() {
  const { residences, selectedResidenceId, setSelectedResidenceId } = useManagerSite();
  const { notify } = useToast();

  const activeResId = selectedResidenceId || residences[0]?.id || "";
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(false);

  // Room Type Create / Edit Drawer
  const [rtDrawerOpen, setRtDrawerOpen] = useState(false);
  const [editingRt, setEditingRt] = useState<RoomType | null>(null);
  const [rtName, setRtName] = useState("");
  const [rtCap, setRtCap] = useState("1");
  const [rtMonthly, setRtMonthly] = useState("4500");
  const [rtDeposit, setRtDeposit] = useState("1500");
  const [rtTopUp, setRtTopUp] = useState("0");
  const [rtTotalBeds, setRtTotalBeds] = useState("20");
  const [rtAvailBeds, setRtAvailBeds] = useState("20");
  const [rtNsfas, setRtNsfas] = useState(true);
  const [savingRt, setSavingRt] = useState(false);

  // Physical Room Form
  const [rmTypeId, setRmTypeId] = useState("");
  const [block, setBlock] = useState("Block A · Floor 1");
  const [roomNo, setRoomNo] = useState("");
  const [rmCap, setRmCap] = useState("1");
  const [rmGender, setRmGender] = useState<"mixed" | "female_only" | "male_only">("mixed");

  async function loadInventory(resId: string) {
    if (!resId) return;
    setLoading(true);
    try {
      const [rtRes, rmRes] = await Promise.all([
        apiFetch<{ room_types: RoomType[] }>(`/api/manager/residences/${resId}/room-types`),
        apiFetch<{ rooms: Room[] }>(`/api/manager/residences/${resId}/rooms`),
      ]);
      setRoomTypes(rtRes.room_types || []);
      setRooms(rmRes.rooms || []);
      if (rtRes.room_types?.[0]) {
        setRmTypeId((prev) => prev || rtRes.room_types[0].id);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (activeResId) loadInventory(activeResId);
  }, [activeResId]);

  function openCreateRt() {
    setEditingRt(null);
    setRtName("");
    setRtCap("1");
    setRtMonthly("4500");
    setRtDeposit("1500");
    setRtTopUp("0");
    setRtTotalBeds("20");
    setRtAvailBeds("20");
    setRtNsfas(true);
    setRtDrawerOpen(true);
  }

  function openEditRt(rt: RoomType) {
    setEditingRt(rt);
    setRtName(rt.name);
    setRtCap(String(rt.capacity_per_room));
    setRtMonthly(String(rt.monthly_rate_zar));
    setRtDeposit(String(rt.deposit_zar));
    setRtTopUp(String(rt.top_up_required_zar));
    setRtTotalBeds(String(rt.total_beds));
    setRtAvailBeds(String(rt.available_beds));
    setRtNsfas(rt.nsfas_covered);
    setRtDrawerOpen(true);
  }

  async function handleSaveRoomType(e: React.FormEvent) {
    e.preventDefault();
    if (!activeResId) return;
    setSavingRt(true);
    const monthly = Number(rtMonthly) || 0;
    const totalBeds = Number(rtTotalBeds) || 0;
    const availBeds = editingRt ? Math.min(Number(rtAvailBeds) || 0, totalBeds) : totalBeds;
    try {
      if (editingRt) {
        await apiFetch(`/api/manager/room-types/${editingRt.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: rtName,
            capacity_per_room: Number(rtCap) || 1,
            monthly_rate_zar: monthly,
            annual_rate_zar: monthly * 10,
            deposit_zar: Number(rtDeposit) || 0,
            nsfas_covered: rtNsfas,
            top_up_required_zar: Number(rtTopUp) || 0,
            total_beds: totalBeds,
            available_beds: availBeds,
          }),
        });
        notify(`Updated ${rtName}`, "success");
      } else {
        await apiFetch(`/api/manager/residences/${activeResId}/room-types`, {
          method: "POST",
          body: JSON.stringify({
            name: rtName,
            capacity_per_room: Number(rtCap) || 1,
            monthly_rate_zar: monthly,
            annual_rate_zar: monthly * 10,
            deposit_zar: Number(rtDeposit) || 0,
            nsfas_covered: rtNsfas,
            top_up_required_zar: Number(rtTopUp) || 0,
            total_beds: totalBeds,
            available_beds: totalBeds,
          }),
        });
        notify("Room type added!", "success");
      }
      setRtDrawerOpen(false);
      await loadInventory(activeResId);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save room type", "error");
    } finally {
      setSavingRt(false);
    }
  }

  async function handleAddRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!activeResId || !rmTypeId) return;
    try {
      await apiFetch(`/api/manager/residences/${activeResId}/rooms`, {
        method: "POST",
        body: JSON.stringify({
          room_type_id: rmTypeId,
          block_or_floor: block,
          room_number: roomNo,
          bed_capacity: Number(rmCap) || 1,
          gender_restriction: rmGender,
        }),
      });
      notify(`Room ${roomNo} added to ${block}`, "success");
      setRoomNo("");
      await loadInventory(activeResId);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not add room", "error");
    }
  }

  async function toggleMaintenance(room: Room) {
    const nextStatus = room.status === "maintenance" ? "available" : "maintenance";
    await apiFetch(`/api/manager/rooms/${room.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus }),
    });
    notify(`Room ${room.room_number} marked ${nextStatus}`, "info");
    await loadInventory(activeResId);
  }

  async function handleDeleteRoom(roomId: string) {
    await apiFetch(`/api/manager/rooms/${roomId}`, { method: "DELETE" });
    notify("Room deleted", "info");
    await loadInventory(activeResId);
  }

  if (!activeResId) {
    return (
      <EmptyState
        icon={<BedDouble className="h-6 w-6" />}
        title="No residence selected"
        description="Create a residence first to configure ZAR room pricing and bed arrangements."
        actionLabel="Add your first residence"
        actionHref="/manager/residences"
      />
    );
  }

  const blocks: Record<string, Room[]> = {};
  rooms.forEach((rm) => {
    const key = rm.block_or_floor || "Main Block";
    blocks[key] = blocks[key] || [];
    blocks[key].push(rm);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
            Room Arrangements &amp; Bed Inventory
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Inspect block occupancy at a glance and manage ZAR pricing &amp; NSFAS top-up rules.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={activeResId}
            onChange={(e) => setSelectedResidenceId(e.target.value)}
            className="input-field sm:w-56"
            aria-label="Select residence"
          >
            {residences.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <button type="button" onClick={openCreateRt} className="btn-primary">
            <Plus className="h-4 w-4" /> Add Room Type
          </button>
        </div>
      </div>

      {/* Room Types Grid */}
      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Configured Room Types ({roomTypes.length})
        </h3>
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card-surface h-36 animate-pulse bg-slate-100" />
            ))}
          </div>
        ) : roomTypes.length === 0 ? (
          <EmptyState
            icon={<BedDouble className="h-6 w-6" />}
            title="No room types yet"
            description="Define at least one room type (Single, 2-Sharing, Ensuite) with ZAR rates so students can apply."
            actionLabel="Add Room Type"
            onAction={openCreateRt}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {roomTypes.map((rt) => {
              const occ = Math.max(rt.total_beds - rt.available_beds, 0);
              const pct = rt.total_beds > 0 ? Math.round((occ / rt.total_beds) * 100) : 0;
              return (
                <div key={rt.id} className="card-surface p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-semibold text-sm text-slate-900">{rt.name}</h4>
                      <div className="font-[family-name:var(--font-jakarta)] text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                        {formatZar(rt.monthly_rate_zar)}
                        <span className="text-xs font-normal text-slate-500"> / mo</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditRt(rt)}
                      className="btn-secondary btn-compact text-xs px-2.5"
                      title="Edit room type"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs text-slate-600 tabular-nums">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5">
                      Deposit: {formatZar(rt.deposit_zar)}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5">
                      Top-up: {formatZar(rt.top_up_required_zar)}
                    </span>
                    <span className="rounded-md bg-emerald-50 text-emerald-800 px-2 py-0.5 font-medium">
                      {rt.nsfas_covered ? "NSFAS Covered" : "Private Only"}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="text-slate-500">Occupancy ({pct}%)</span>
                      <span className="font-semibold text-emerald-700">
                        {rt.available_beds} / {rt.total_beds} open
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-emerald-700 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Physical Units & Color-Coded Bed Occupancy Map */}
      <section className="card-surface p-5 sm:p-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-slate-900">
              Physical Units &amp; Bed Occupancy Map
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              <StatusBadge status="available" label="Available" />
              <StatusBadge status="partially_filled" label="Partially Filled" />
              <StatusBadge status="full" label="Full" />
              <StatusBadge status="maintenance" label="Maintenance" />
            </div>
          </div>

          <form onSubmit={handleAddRoom} className="grid gap-2.5 sm:grid-cols-5 items-end">
            <div>
              <label className="label-field text-[11px]">Room Type</label>
              <select
                required
                value={rmTypeId}
                onChange={(e) => setRmTypeId(e.target.value)}
                className="input-field py-1.5 text-xs"
              >
                <option value="">Select...</option>
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-field text-[11px]">Block / Floor</label>
              <input
                required
                value={block}
                onChange={(e) => setBlock(e.target.value)}
                className="input-field py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="label-field text-[11px]">Room No.</label>
              <input
                required
                value={roomNo}
                onChange={(e) => setRoomNo(e.target.value)}
                placeholder="101A"
                className="input-field py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="label-field text-[11px]">Beds / Policy</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={rmCap}
                  onChange={(e) => setRmCap(e.target.value)}
                  className="input-field py-1.5 text-xs w-16 tabular-nums"
                />
                <select
                  value={rmGender}
                  onChange={(e) =>
                    setRmGender(e.target.value as "mixed" | "female_only" | "male_only")
                  }
                  className="input-field py-1.5 text-xs"
                >
                  <option value="mixed">Mixed</option>
                  <option value="female_only">F</option>
                  <option value="male_only">M</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn-primary btn-compact text-xs">
              <Plus className="h-3.5 w-3.5" /> Add Room
            </button>
          </form>
        </div>

        {Object.keys(blocks).length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-8">
            No physical units added yet. Add rooms above to enable specific bed allocation on approval.
          </p>
        ) : (
          <div className="space-y-6">
            {Object.entries(blocks).map(([blockName, blockRooms]) => (
              <div key={blockName} className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {blockName} · {blockRooms.length} unit{blockRooms.length === 1 ? "" : "s"}
                </h4>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {blockRooms.map((rm) => {
                    const chip = roomOccupancyChip(rm);
                    return (
                      <div
                        key={rm.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-slate-900">
                            Room {rm.room_number}
                          </span>
                          <StatusBadge status={chip.status} label={chip.label} />
                        </div>
                        <div className="text-xs text-slate-600">{rm.room_type?.name}</div>
                        <div className="flex items-center gap-1.5 pt-1">
                          {Array.from({ length: rm.bed_capacity }).map((_, i) => (
                            <span
                              key={i}
                              title={i < rm.occupied_beds ? "Occupied bed" : "Open bed"}
                              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border ${
                                i < rm.occupied_beds
                                  ? "bg-emerald-700 border-emerald-700 text-white"
                                  : "bg-white border-slate-300 text-slate-400"
                              }`}
                            >
                              <BedDouble className="h-3.5 w-3.5" />
                            </span>
                          ))}
                          <span className="ml-auto text-xs font-semibold text-slate-700 tabular-nums">
                            {rm.occupied_beds}/{rm.bed_capacity}
                          </span>
                        </div>
                        <div className="flex items-center justify-between pt-2.5 border-t border-slate-200/70 text-xs">
                          <button
                            type="button"
                            onClick={() => toggleMaintenance(rm)}
                            className="text-slate-600 hover:text-slate-900 underline font-medium"
                          >
                            {rm.status === "maintenance" ? "Mark available" : "Maintenance"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRoom(rm.id)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md"
                            title="Delete room"
                            aria-label={`Delete room ${rm.room_number}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Room Type Create / Edit SlideOver */}
      <SlideOver
        open={rtDrawerOpen}
        onClose={() => setRtDrawerOpen(false)}
        title={editingRt ? `Edit ${editingRt.name}` : "Add Room Type & ZAR Pricing"}
        subtitle="Configure monthly rent, deposit, NSFAS coverage, and bed counts."
        size="md"
      >
        <form onSubmit={handleSaveRoomType} className="space-y-4">
          <div>
            <label className="label-field">Room Type Name</label>
            <input
              required
              value={rtName}
              onChange={(e) => setRtName(e.target.value)}
              placeholder="e.g. Single Room, 2-Sharing, Ensuite Bachelor"
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-field">Beds / Room</label>
              <input
                type="number"
                min={1}
                max={6}
                value={rtCap}
                onChange={(e) => setRtCap(e.target.value)}
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label className="label-field">Total Beds</label>
              <input
                type="number"
                min={1}
                value={rtTotalBeds}
                onChange={(e) => setRtTotalBeds(e.target.value)}
                className="input-field tabular-nums"
              />
            </div>
            {editingRt && (
              <div className="col-span-2">
                <label className="label-field">Available Beds</label>
                <input
                  type="number"
                  min={0}
                  max={Number(rtTotalBeds) || 999}
                  value={rtAvailBeds}
                  onChange={(e) => setRtAvailBeds(e.target.value)}
                  className="input-field tabular-nums"
                />
              </div>
            )}
            <div>
              <label className="label-field">Monthly Rate (ZAR)</label>
              <input
                type="number"
                min={0}
                value={rtMonthly}
                onChange={(e) => setRtMonthly(e.target.value)}
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label className="label-field">Deposit (ZAR)</label>
              <input
                type="number"
                min={0}
                value={rtDeposit}
                onChange={(e) => setRtDeposit(e.target.value)}
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label className="label-field">NSFAS Top-Up (ZAR)</label>
              <input
                type="number"
                min={0}
                value={rtTopUp}
                onChange={(e) => setRtTopUp(e.target.value)}
                className="input-field tabular-nums"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rtNsfas}
                  onChange={(e) => setRtNsfas(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                />
                NSFAS Covered
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setRtDrawerOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingRt} className="btn-primary">
              <Save className="h-4 w-4" />
              {savingRt ? "Saving..." : editingRt ? "Save Changes" : "Add Room Type"}
            </button>
          </div>
        </form>
      </SlideOver>
    </div>
  );
}
