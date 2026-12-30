"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/components/ToastProvider";
import type { University } from "@/lib/types";

export default function AdminUniversitiesPage() {
  const { notify } = useToast();
  const [universities, setUniversities] = useState<University[]>([]);
  const [searchQ, setSearchQ] = useState("");

  const [uName, setUName] = useState("");
  const [uCode, setUCode] = useState("");
  const [uCity, setUCity] = useState("");
  const [uProvince, setUProvince] = useState("Gauteng");

  const [cUniId, setCUniId] = useState("");
  const [cName, setCName] = useState("");
  const [cCode, setCCode] = useState("");
  const [cCity, setCCity] = useState("");
  const [cProvince, setCProvince] = useState("Gauteng");

  async function loadUniversities() {
    const res = await apiFetch<{ universities: University[] }>("/api/admin/universities");
    setUniversities(res.universities || []);
    if (res.universities?.[0] && !cUniId) {
      setCUniId(res.universities[0].id);
    }
  }

  useEffect(() => {
    loadUniversities().catch(() => {});
  }, []);

  const filteredUniversities = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return universities;
    return universities.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.short_code.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        (u.campuses || []).some((c) => c.name.toLowerCase().includes(q))
    );
  }, [universities, searchQ]);

  async function handleAddUniversity(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/universities", {
        method: "POST",
        body: JSON.stringify({
          name: uName,
          short_code: uCode.toUpperCase(),
          city: uCity,
          province: uProvince,
        }),
      });
      notify("University added!", "success");
      setUName("");
      setUCode("");
      setUCity("");
      await loadUniversities();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not add university", "error");
    }
  }

  async function handleAddCampus(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/campuses", {
        method: "POST",
        body: JSON.stringify({
          university_id: cUniId,
          name: cName,
          short_code: cCode.toUpperCase(),
          city: cCity,
          province: cProvince,
        }),
      });
      notify("Campus added!", "success");
      setCName("");
      setCCode("");
      setCCity("");
      await loadUniversities();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not add campus", "error");
    }
  }

  async function handleDeleteCampus(id: string) {
    try {
      await apiFetch(`/api/admin/campuses/${id}`, { method: "DELETE" });
      notify("Campus removed", "info");
      await loadUniversities();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Cannot delete campus with residences", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
            Universities &amp; Campuses Directory
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Manage South African tertiary institutions and campus precincts available across UniRes.
          </p>
        </div>
        <div className="relative sm:w-64">
          <Search className="h-4 w-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Search institution or campus..."
            className="input-field"
            style={{ paddingLeft: "2.25rem" }}
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleAddUniversity} className="card-surface p-5 space-y-3">
          <h3 className="font-semibold text-sm text-slate-900">Add University</h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="label-field">Institution Name</label>
              <input
                required
                value={uName}
                onChange={(e) => setUName(e.target.value)}
                placeholder="e.g. Stellenbosch University"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Short Code</label>
              <input
                required
                value={uCode}
                onChange={(e) => setUCode(e.target.value)}
                placeholder="SU"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">City</label>
              <input
                required
                value={uCity}
                onChange={(e) => setUCity(e.target.value)}
                placeholder="Stellenbosch"
                className="input-field"
              />
            </div>
            <div className="col-span-2">
              <label className="label-field">Province</label>
              <input
                required
                value={uProvince}
                onChange={(e) => setUProvince(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <button type="submit" className="btn-primary">
            <Plus className="h-4 w-4" /> Add University
          </button>
        </form>

        <form onSubmit={handleAddCampus} className="card-surface p-5 space-y-3">
          <h3 className="font-semibold text-sm text-slate-900">Add Campus Location</h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="label-field">University</label>
              <select
                required
                value={cUniId}
                onChange={(e) => setCUniId(e.target.value)}
                className="input-field"
              >
                {universities.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.short_code} — {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label className="label-field">Campus Name</label>
              <input
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="e.g. Arcadia Campus"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Short Code</label>
              <input
                required
                value={cCode}
                onChange={(e) => setCCode(e.target.value)}
                placeholder="TUT-ARC"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">City</label>
              <input
                required
                value={cCity}
                onChange={(e) => setCCity(e.target.value)}
                placeholder="Pretoria"
                className="input-field"
              />
            </div>
            <div className="col-span-2">
              <label className="label-field">Province</label>
              <input
                required
                value={cProvince}
                onChange={(e) => setCProvince(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <button type="submit" className="btn-primary">
            <Plus className="h-4 w-4" /> Add Campus
          </button>
        </form>
      </div>

      <div className="space-y-4">
        {filteredUniversities.map((u) => (
          <div key={u.id} className="card-surface p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-900">
                  {u.short_code} — {u.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {u.city}, {u.province}
                </p>
              </div>
              <span className="text-xs text-slate-500 tabular-nums shrink-0">
                {u.campuses?.length || 0} campus(es)
              </span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {(u.campuses || []).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">{c.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.short_code} · {c.city}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCampus(c.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-md shrink-0"
                    aria-label={`Delete ${c.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
