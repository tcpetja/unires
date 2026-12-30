"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BedDouble,
  Building2,
  ClipboardCheck,
  LayoutDashboard,
  LifeBuoy,
  Search,
  UserCircle2,
  X,
} from "lucide-react";
import type { Residence } from "@/lib/types";

interface CommandEntry {
  id: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  action: () => void;
}

export function CommandPalette({
  open,
  onClose,
  residences,
  onSelectSite,
}: {
  open: boolean;
  onClose: () => void;
  residences: Residence[];
  onSelectSite: (residenceId: string) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const entries = useMemo<CommandEntry[]>(() => {
    const base: CommandEntry[] = [
      {
        id: "nav-dashboard",
        label: "Manager Dashboard",
        hint: "KPIs & occupancy overview",
        icon: <LayoutDashboard className="h-4 w-4 text-slate-500" />,
        action: () => router.push("/manager"),
      },
      {
        id: "nav-residences",
        label: "Residences & Media",
        hint: "Create, edit listings & NSFAS certs",
        icon: <Building2 className="h-4 w-4 text-slate-500" />,
        action: () => router.push("/manager/residences"),
      },
      {
        id: "nav-rooms",
        label: "Rooms & Bed Inventory",
        hint: "ZAR pricing, blocks & occupancy map",
        icon: <BedDouble className="h-4 w-4 text-slate-500" />,
        action: () => router.push("/manager/rooms"),
      },
      {
        id: "nav-applications",
        label: "Applications Review",
        hint: "Verify student docs & allocate beds",
        icon: <ClipboardCheck className="h-4 w-4 text-slate-500" />,
        action: () => router.push("/manager/applications"),
      },
      {
        id: "nav-support",
        label: "Support & Organization",
        hint: "Escalations & verification status",
        icon: <LifeBuoy className="h-4 w-4 text-slate-500" />,
        action: () => router.push("/manager/support"),
      },
      {
        id: "nav-profile",
        label: "Account & Profile Settings",
        hint: "Update contact details",
        icon: <UserCircle2 className="h-4 w-4 text-slate-500" />,
        action: () => router.push("/profile"),
      },
      {
        id: "site-all",
        label: "Switch to All Managed Sites",
        hint: "Portfolio-wide view",
        icon: <Building2 className="h-4 w-4 text-emerald-700" />,
        action: () => onSelectSite(""),
      },
    ];

    const siteEntries: CommandEntry[] = residences.map((r) => ({
      id: `site-${r.id}`,
      label: `Focus Site: ${r.name}`,
      hint: `${r.city} · ${r.listing_status}`,
      icon: <Building2 className="h-4 w-4 text-emerald-700" />,
      action: () => {
        onSelectSite(r.id);
        router.push("/manager/rooms");
      },
    }));

    return [...base, ...siteEntries];
  }, [residences, router, onSelectSite]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) => e.label.toLowerCase().includes(q) || e.hint.toLowerCase().includes(q)
    );
  }, [entries, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation command menu"
    >
      <div className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative z-50 w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to residences, rooms, applications, or sites..."
            className="flex-1 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
            aria-label="Close command palette"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No matching destinations.</p>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.action();
                  onClose();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 transition-colors"
              >
                {item.icon}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900 truncate">{item.label}</div>
                  <div className="text-xs text-slate-500 truncate">{item.hint}</div>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500 flex items-center justify-between">
          <span>Press Esc to close</span>
          <span>⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
