"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Building2, LogOut, Menu, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api";
import type { Profile } from "@/lib/types";

export function Navbar() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        apiFetch<{ profile: Profile }>("/api/me")
          .then((res) => setProfile(res.profile))
          .catch(() => {});
      }
    });
  }, []);

  const portalHref =
    profile?.role === "platform_admin"
      ? "/admin"
      : profile?.role === "res_manager"
      ? "/manager"
      : "/student";

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/";
  }

  return (
    <header className="sticky top-0 z-30 border-b border-[#e5e4df] bg-[#faf9f6]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0f4c3a] text-white">
            <Building2 className="h-5 w-5" />
          </span>
          <div>
            <span className="font-[family-name:var(--font-jakarta)] text-lg font-bold tracking-tight text-stone-900">
              UniRes
            </span>
            <span className="ml-1.5 hidden text-xs font-medium text-stone-500 sm:inline">
              South Africa
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-700">
          <Link href="/residences" className="hover:text-[#0f4c3a] transition-colors">
            Browse Residences
          </Link>
          <Link href="/residences?nsfas=true" className="hover:text-[#0f4c3a] transition-colors">
            NSFAS Verified
          </Link>
          {profile ? (
            <div className="flex items-center gap-3 pl-2 border-l border-stone-200">
              <Link href={portalHref} className="btn-primary py-2">
                Open Portal
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="btn-secondary py-2"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3 pl-2 border-l border-stone-200">
              <Link href="/login" className="btn-secondary py-2">
                Sign in
              </Link>
              <Link href="/signup" className="btn-primary py-2">
                Create Account
              </Link>
            </div>
          )}
        </nav>

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="md:hidden rounded-lg p-2 text-stone-700 hover:bg-stone-200/60"
          aria-label="Toggle navigation"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-[#e5e4df] bg-white px-4 py-4 space-y-3 text-sm">
          <Link
            href="/residences"
            onClick={() => setMenuOpen(false)}
            className="block py-1.5 font-medium text-stone-800"
          >
            Browse Residences
          </Link>
          <Link
            href="/residences?nsfas=true"
            onClick={() => setMenuOpen(false)}
            className="block py-1.5 font-medium text-stone-800"
          >
            NSFAS Verified Residences
          </Link>
          <div className="pt-2 border-t border-stone-100 flex flex-col gap-2">
            {profile ? (
              <>
                <Link href={portalHref} className="btn-primary w-full">
                  Open Portal
                </Link>
                <button type="button" onClick={handleLogout} className="btn-secondary w-full">
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="btn-secondary w-full">
                  Sign in
                </Link>
                <Link href="/signup" className="btn-primary w-full">
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
