"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { formatDate, labelize } from "@/lib/format";
import type { Profile } from "@/lib/types";

const PAGE_SIZE = 12;

export default function AdminUsersPage() {
  const { notify } = useToast();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function loadUsers() {
    setLoading(true);
    const params = new URLSearchParams();
    if (roleFilter !== "all") params.set("role", roleFilter);
    if (statusFilter !== "all") params.set("account_status", statusFilter);
    if (q.trim()) params.set("q", q.trim());
    try {
      const res = await apiFetch<{ users: Profile[] }>(`/api/admin/users?${params.toString()}`);
      setUsers(res.users || []);
      setPage(1);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, [roleFilter, statusFilter, q]);

  async function toggleStatus(u: Profile) {
    const nextStatus = u.account_status === "suspended" ? "active" : "suspended";
    setBusyId(u.id);
    try {
      await apiFetch(`/api/admin/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ account_status: nextStatus }),
      });
      notify(`Account ${u.email} marked ${nextStatus}`, "success");
      await loadUsers();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update account status", "error");
    } finally {
      setBusyId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(users.length / PAGE_SIZE));
  const paged = useMemo(
    () => users.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [users, page]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="font-[family-name:var(--font-jakarta)] text-2xl font-bold text-slate-900">
            Users Directory
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Search students, residence managers, and administrators across the platform.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <div className="relative flex-1 sm:flex-initial sm:w-60">
            <Search className="h-4 w-4 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name or email..."
              className="input-field"
              style={{ paddingLeft: "2.25rem" }}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-40"
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="pending_verification">Pending Verification</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </div>

      {/* Role Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: "all", label: "All Roles" },
            { id: "student", label: "Students" },
            { id: "res_manager", label: "Residence Managers" },
            { id: "platform_admin", label: "Platform Admins" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setRoleFilter(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap min-h-[38px] transition-colors ${
              roleFilter === tab.id
                ? "bg-emerald-700 text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : paged.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No users match these filters"
          description="Adjust your search query or role filter to view registered accounts."
          actionLabel="Reset Filters"
          onAction={() => {
            setRoleFilter("all");
            setStatusFilter("all");
            setQ("");
          }}
        />
      ) : (
        <>
          {/* Mobile stacked cards */}
          <div className="md:hidden space-y-3">
            {paged.map((u) => (
              <div key={u.id} className="card-surface p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-slate-900 truncate">
                      {u.full_name}
                    </div>
                    <div className="text-xs text-slate-500 truncate">{u.email}</div>
                  </div>
                  <StatusBadge status={u.account_status} />
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="font-medium">{labelize(u.role)}</span>
                  <span className="tabular-nums">Joined {formatDate(u.created_at)}</span>
                </div>
                <button
                  type="button"
                  disabled={busyId === u.id}
                  onClick={() => toggleStatus(u)}
                  className="btn-secondary w-full text-xs"
                >
                  {u.account_status === "suspended" ? "Reactivate Account" : "Suspend Account"}
                </button>
              </div>
            ))}
          </div>

          {/* Desktop sticky table */}
          <div className="hidden md:block card-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{u.full_name}</div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-slate-700">
                        {labelize(u.role)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums">
                        {u.phone || "—"}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={u.account_status} />
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 tabular-nums">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => toggleStatus(u)}
                          className={`btn-secondary btn-compact text-xs px-3 ${
                            u.account_status === "suspended"
                              ? "text-emerald-800 border-emerald-200"
                              : "text-rose-700 border-rose-200"
                          }`}
                        >
                          {u.account_status === "suspended" ? "Reactivate" : "Suspend"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, users.length)} of{" "}
              {users.length} users
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-secondary btn-compact px-2.5 text-xs"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <span className="tabular-nums font-medium">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary btn-compact px-2.5 text-xs"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
