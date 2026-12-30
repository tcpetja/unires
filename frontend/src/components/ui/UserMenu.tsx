"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, LayoutDashboard, LogOut, UserCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";

function roleMeta(role: Profile["role"]) {
  if (role === "platform_admin") {
    return { label: "Admin", href: "/admin", badge: "bg-emerald-50 text-emerald-800 border-emerald-200" };
  }
  if (role === "res_manager") {
    return { label: "Manager", href: "/manager", badge: "bg-sky-50 text-sky-800 border-sky-200" };
  }
  return { label: "Student", href: "/student", badge: "bg-slate-100 text-slate-700 border-slate-200" };
}

export function UserMenu({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const meta = roleMeta(profile.role);
  const initials = (profile.full_name || profile.email || "U")
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || "")
    .join("");

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // continue redirect even if local storage clear throws
    } finally {
      window.location.assign("/login");
    }
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 min-h-[44px] sm:min-h-[40px] hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-700 text-xs font-bold text-white shrink-0">
          {initials}
        </span>
        <div className="hidden sm:block text-left max-w-[130px]">
          <div className="text-xs font-semibold text-slate-900 truncate leading-tight">
            {profile.full_name || profile.email}
          </div>
          <div className="text-[11px] text-slate-500 leading-tight">{meta.label}</div>
        </div>
        <span
          className={`hidden md:inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badge}`}
        >
          {meta.label}
        </span>
        <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 z-50"
        >
          <div className="px-3.5 py-2.5 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900 truncate">
                {profile.full_name || "UniRes User"}
              </p>
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badge}`}>
                {meta.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 truncate mt-0.5">{profile.email}</p>
          </div>

          <div className="p-1.5 space-y-0.5">
            <Link
              href={meta.href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            >
              <LayoutDashboard className="h-4 w-4 text-slate-500" />
              My {meta.label} Portal
            </Link>
            <Link
              href="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            >
              <UserCircle2 className="h-4 w-4 text-slate-500" />
              Account &amp; Profile
            </Link>
          </div>

          <div className="border-t border-slate-100 p-1.5">
            <button
              type="button"
              role="menuitem"
              disabled={signingOut}
              onClick={handleSignOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
