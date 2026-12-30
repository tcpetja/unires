"use client";

import { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Announcement } from "@/lib/types";

export function AnnouncementBanner({ audience = "all" }: { audience?: string }) {
  const [items, setItems] = useState<Announcement[]>([]);
  const [dismissed, setDismissed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    apiFetch<{ announcements: Announcement[] }>(
      `/api/public/announcements?audience=${encodeURIComponent(audience)}`,
      { auth: false }
    )
      .then((res) => setItems(res.announcements || []))
      .catch(() => {});
  }, [audience]);

  const visible = items.filter((a) => !dismissed[a.id]);
  if (visible.length === 0) return null;

  const latest = visible[0];
  const tone =
    latest.severity === "warning"
      ? "bg-amber-50 border-amber-200 text-amber-950"
      : latest.severity === "success"
      ? "bg-emerald-50 border-emerald-200 text-emerald-950"
      : "bg-slate-900 border-slate-800 text-white";

  return (
    <div className={`border-b px-4 py-2 text-xs sm:text-sm ${tone}`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Megaphone className="h-4 w-4 shrink-0 opacity-90" />
          <p className="truncate">
            <strong className="font-semibold">{latest.title}:</strong> {latest.message}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed((prev) => ({ ...prev, [latest.id]: true }))}
          className="flex h-7 w-7 items-center justify-center rounded-md opacity-70 hover:opacity-100 shrink-0"
          aria-label="Dismiss announcement"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
