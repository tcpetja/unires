"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, LogOut, Menu, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { apiFetch } from "@/lib/api";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import type { Profile } from "@/lib/types";

export interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

export function PortalShell({
  portalName,
  audience,
  navItems,
  headerSlot,
  children,
}: {
  portalName: string;
  audience: "student" | "res_manager" | "all";
  navItems: NavItem[];
  headerSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    apiFetch<{ profile: Profile; unread_notifications: number }>("/api/me")
      .then((res) => {
        setProfile(res.profile);
        setUnreadCount(res.unread_notifications || 0);
      })
      .catch(() => {});
  }, [pathname]);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/login";
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6]">
      <AnnouncementBanner audience={audience} />
      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-[#e5e4df] bg-white">
          <div className="flex h-16 items-center gap-2.5 px-5 border-b border-[#e5e4df]">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f4c3a] text-white">
                <Building2 className="h-4 w-4" />
              </span>
              <div>
                <div className="font-[family-name:var(--font-jakarta)] text-base font-bold text-stone-900 leading-none">
                  UniRes
                </div>
                <div className="text-[11px] font-medium text-stone-500 mt-0.5">
                  {portalName}
                </div>
              </div>
            </Link>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1">
            {navItems.map((item) => {
              const active =
                pathname === item.href ||
                (item.href.split("/").length > 2 && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#e8f2ee] text-[#0f4c3a]"
                      : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                  }`}
                >
                  {item.icon}
                  <span className="flex-1">{item.label}</span>
                  {item.label.includes("Support") && unreadCount > 0 && (
                    <span className="rounded-full bg-[#0f4c3a] px-2 py-0.5 text-[11px] font-semibold text-white">
                      {unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-[#e5e4df] p-4">
            {profile && (
              <div className="mb-3">
                <p className="text-sm font-semibold text-stone-900 truncate">
                  {profile.full_name}
                </p>
                <p className="text-xs text-stone-500 truncate">{profile.email}</p>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Link
                href="/residences"
                className="btn-secondary flex-1 py-1.5 text-xs justify-center"
              >
                Catalog
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="btn-secondary py-1.5 px-2.5 text-xs"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile drawer */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-stone-900/40"
              onClick={() => setSidebarOpen(false)}
            />
            <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
              <div className="flex h-16 items-center justify-between px-5 border-b border-[#e5e4df]">
                <span className="font-[family-name:var(--font-jakarta)] font-bold text-stone-900">
                  UniRes · {portalName}
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 text-stone-500"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 px-3 py-4 space-y-1">
                {navItems.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                        active
                          ? "bg-[#e8f2ee] text-[#0f4c3a]"
                          : "text-stone-700 hover:bg-stone-100"
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
              <div className="border-t border-[#e5e4df] p-4">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="btn-secondary w-full"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="flex h-16 items-center justify-between gap-4 border-b border-[#e5e4df] bg-white px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden rounded-lg p-2 text-stone-600 hover:bg-stone-100"
                aria-label="Open sidebar"
              >
                <Menu className="h-5 w-5" />
              </button>
              <h1 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-stone-900 truncate">
                {portalName}
              </h1>
            </div>
            <div className="flex items-center gap-3">{headerSlot}</div>
          </header>

          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
