"use client";

import { useEffect, useState } from "react";
import { BedDouble, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useManagerSite } from "@/components/ManagerSiteContext";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { formatZar } from "@/lib/format";
import type { Room, RoomType } from "@/lib/types";

export default function ManagerRoomsPage() {
  const { residences, selectedResidenceId, setSelectedResidenceId } = useManagerSite();
  const { notify } = useToast();

  const activeResId = selectedResidenceId || residences[0]?.id || "";
  const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(false);

  // New Room Type Form
  const [rtName, setRtName] = useState("");
  const [rtCap, setRtCap] = useState("1");
  const [rtMonthly, setRtMonthly] = useState("4500");
  const [rtDeposit, setRtDeposit] = useState("1500");
  const [rtTopUp, setRtTopUp] = useState("0");
  const [rtTotalBeds, setRtTotalBeds] = useState("20");
  const [rtNsfas, setRtNsfas] = useState(true);

  // New Physical Room Form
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
      if (rtRes.room_types?.[0] && !rmTypeId) {
        setRmTypeId(rtRes.room_types[0].id);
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

  async function handleAddRoomType(e: React.FormEvent) {
    e.preventDefault();
    if (!activeResId) return;
    const monthly = Number(rtMonthly) || 0;
    const beds = Number(rtTotalBeds) || 0;
    try {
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
          total_beds: beds,
          available_beds: beds,
        }),
      });
      notify("Room type added!", "success");
      setRtName("");
      await loadInventory(activeResId);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not add room type", "error");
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
    await loadInventory(activeResId);
  }

  if (!activeResId) {
    return (
      <div className="card-surface p-10 text-center">
        <p className="text-sm text-stone-600">Create a residence first to configure rooms and pricing.</p>
      </div>
    );
  }

  // Group rooms by block_or_floor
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
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-stone-900">
            Room Arrangements &amp; Bed Inventory
          </h2>
          <p className="text-sm text-stone-600 mt-0.5">
            Configure ZAR pricing, NSFAS top-up rules, blocks/floors, and individual room occupancy.
          </p>
        </div>
        <select
          value={activeResId}
          onChange={(e) => setSelectedResidenceId(e.target.value)}
          className="input-field sm:w-64"
        >
          {residences.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>

      {/* Room Types & Pricing */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleAddRoomType} className="lg:col-span-5 card-surface p-5 space-y-3.5">
          <h3 className="font-semibold text-sm text-stone-900">Add Room Type &amp; ZAR Rate</h3>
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
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Total Beds</label>
              <input
                type="number"
                min={1}
                value={rtTotalBeds}
                onChange={(e) => setRtTotalBeds(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Monthly Rate (ZAR)</label>
              <input
                type="number"
                min={0}
                value={rtMonthly}
                onChange={(e) => setRtMonthly(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Deposit (ZAR)</label>
              <input
                type="number"
                min={0}
                value={rtDeposit}
                onChange={(e) => setRtDeposit(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">NSFAS Top-Up (ZAR)</label>
              <input
                type="number"
                min={0}
                value={rtTopUp}
                onChange={(e) => setRtTopUp(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-medium text-stone-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rtNsfas}
                  onChange={(e) => setRtNsfas(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-300 text-[#0f4c3a]"
                />
                NSFAS Covered
              </label>
            </div>
          </div>
          <button type="submit" className="btn-primary w-full">
            <Plus className="h-4 w-4" /> Add Room Type
          </button>
        </form>

        <div className="lg:col-span-7 card-surface p-5 space-y-3">
          <h3 className="font-semibold text-sm text-stone-900">
            Configured Room Types ({roomTypes.length})
          </h3>
          {loading ? (
            <div className="h-32 animate-pulse bg-stone-100 rounded-xl" />
          ) : roomTypes.length === 0 ? (
            <p className="text-xs text-stone-500 py-6 text-center">No room types configured yet.</p>
          ) : (
            <div className="space-y-2.5">
              {roomTypes.map((rt) => {
                const occ = Math.max(rt.total_beds - rt.available_beds, 0);
                const pct = rt.total_beds > 0 ? Math.round((occ / rt.total_beds) * 100) : 0;
                return (
                  <div
                    key={rt.id}
                    className="rounded-xl border border-stone-200 bg-[#faf9f6] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-sm text-stone-900">{rt.name}</div>
                      <div className="font-bold text-sm text-stone-900 tabular-nums">
                        {formatZar(rt.monthly_rate_zar)}/mo
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-stone-600 tabular-nums">
                      <span>Deposit: {formatZar(rt.deposit_zar)}</span>
                      <span>Top-up: {formatZar(rt.top_up_required_zar)}</span>
                      <span>{rt.nsfas_covered ? "NSFAS Covered" : "Private Only"}</span>
                      <span className="font-semibold text-[#0f4c3a]">
                        {rt.available_beds}/{rt.total_beds} beds open
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className="h-full bg-[#0f4c3a] rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Physical Rooms & Visual Occupancy Indicators */}
      <section className="card-surface p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-stone-100 pb-5">
          <div>
            <h3 className="font-[family-name:var(--font-jakarta)] font-bold text-stone-900">
              Physical Units &amp; Bed Occupancy Map
            </h3>
            <p className="text-xs text-stone-600">
              Allocate specific physical rooms to approved students during application review.
            </p>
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
                  className="input-field py-1.5 text-xs w-14"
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
            <button type="submit" className="btn-primary py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" /> Add Room
            </button>
          </form>
        </div>

        {Object.keys(blocks).length === 0 ? (
          <p className="text-xs text-stone-500 text-center py-6">No physical rooms added yet.</p>
        ) : (
          <div className="space-y-5">
            {Object.entries(blocks).map(([blockName, blockRooms]) => (
              <div key={blockName} className="space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  {blockName} ({blockRooms.length} units)
                </h4>
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                  {blockRooms.map((rm) => (
                    <div
                      key={rm.id}
                      className="rounded-xl border border-stone-200 bg-[#faf9f6] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-stone-900">
                          Room {rm.room_number}
                        </span>
                        <StatusBadge status={rm.status} />
                      </div>
                      <div className="text-xs text-stone-600">{rm.room_type?.name}</div>
                      <div className="flex items-center gap-1.5 pt-1">
                        {Array.from({ length: rm.bed_capacity }).map((_, i) => (
                          <span
                            key={i}
                            title={i < rm.occupied_beds ? "Occupied bed" : "Free bed"}
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-md border text-[10px] ${
                              i < rm.occupied_beds
                                ? "bg-[#0f4c3a] border-[#0f4c3a] text-white"
                                : "bg-white border-stone-300 text-stone-400"
                            }`}
                          >
                            <BedDouble className="h-3.5 w-3.5" />
                          </span>
                        ))}
                        <span className="ml-auto text-[11px] font-medium text-stone-600 tabular-nums">
                          {rm.occupied_beds}/{rm.bed_capacity}
                        </span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-stone-200/70 text-[11px]">
                        <button
                          type="button"
                          onClick={() => toggleMaintenance(rm)}
                          className="text-stone-600 hover:text-stone-900 underline"
                        >
                          {rm.status === "maintenance" ? "Mark available" : "Maintenance"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRoom(rm.id)}
                          className="text-red-600 hover:text-red-800"
                          title="Delete room"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
