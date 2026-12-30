"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Building2, LogOut, Menu, UserCircle2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api";
import { UserMenu } from "@/components/ui/UserMenu";
import type { Profile } from "@/lib/types";

export function Navbar() {
  const pathname = usePathname();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        apiFetch<{ profile: Profile }>("/api/me")
          .then((res) => setProfile(res.profile))
          .catch(() => setProfile(null));
      } else {
        setProfile(null);
      }
    });
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const portalHref =
    profile?.role === "platform_admin"
      ? "/admin"
      : profile?.role === "res_manager"
      ? "/manager"
      : "/student";

  async function handleSignOut() {
    try {
      const supabase = createClient();
      await supabase.auth.signOut({ scope: "local" });
    } finally {
      window.location.assign("/login");
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <Building2 className="h-5 w-5" />
          </span>
          <div className="leading-none">
            <span className="font-[family-name:var(--font-jakarta)] text-lg font-bold tracking-tight text-slate-900">
              UniRes
            </span>
            <span className="ml-1.5 hidden text-xs font-medium text-slate-500 sm:inline">
              South Africa
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1 text-sm font-medium text-slate-600">
          <Link
            href="/residences"
            className={`rounded-lg px-3 py-2 transition-colors ${
              pathname === "/residences"
                ? "bg-emerald-50 text-emerald-800 font-semibold"
                : "hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            Browse Residences
          </Link>
          <Link
            href="/residences?funding=nsfas"
            className="rounded-lg px-3 py-2 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            NSFAS Verified
          </Link>
          <Link
            href="/signup?role=res_manager"
            className="rounded-lg px-3 py-2 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            For Operators
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          {profile ? (
            <UserMenu profile={profile} />
          ) : (
            <>
              <Link href="/login" className="btn-secondary btn-compact">
                Sign in
              </Link>
              <Link href="/signup" className="btn-primary btn-compact">
                Create Account
              </Link>
            </>
          )}
        </div>

        {/* Mobile triggers */}
        <div className="flex md:hidden items-center gap-2">
          {profile && <UserMenu profile={profile} />}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Accessible Mobile Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex justify-end" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative z-50 flex h-full w-80 max-w-[85vw] flex-col bg-white shadow-2xl border-l border-slate-200">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
                  <Building2 className="h-4 w-4" />
                </span>
                <span className="font-[family-name:var(--font-jakarta)] font-bold text-slate-900">
                  UniRes
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
              <Link
                href="/"
                onClick={() => setMenuOpen(false)}
                className="flex items-center rounded-xl px-4 py-3 text-base font-medium text-slate-800 hover:bg-slate-100"
              >
                Home
              </Link>
              <Link
                href="/residences"
                onClick={() => setMenuOpen(false)}
                className="flex items-center rounded-xl px-4 py-3 text-base font-medium text-slate-800 hover:bg-slate-100"
              >
                Browse Residences
              </Link>
              <Link
                href="/residences?funding=nsfas"
                onClick={() => setMenuOpen(false)}
                className="flex items-center rounded-xl px-4 py-3 text-base font-medium text-slate-800 hover:bg-slate-100"
              >
                NSFAS Verified Residences
              </Link>
              <Link
                href="/signup?role=res_manager"
                onClick={() => setMenuOpen(false)}
                className="flex items-center rounded-xl px-4 py-3 text-base font-medium text-slate-800 hover:bg-slate-100"
              >
                List Your Residence
              </Link>
            </nav>

            <div className="border-t border-slate-200 p-4 space-y-2.5 bg-slate-50">
              {profile ? (
                <>
                  <Link
                    href={portalHref}
                    onClick={() => setMenuOpen(false)}
                    className="btn-primary w-full"
                  >
                    Open My Portal
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="btn-secondary w-full"
                  >
                    <UserCircle2 className="h-4 w-4" /> Account &amp; Profile
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="btn-secondary w-full text-rose-700 border-rose-200 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/signup"
                    onClick={() => setMenuOpen(false)}
                    className="btn-primary w-full"
                  >
                    Create Free Account
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="btn-secondary w-full"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </header>
  );
}
