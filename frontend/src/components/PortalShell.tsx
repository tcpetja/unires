"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  Compass,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";
import { UserMenu } from "@/components/ui/UserMenu";
import type { Profile } from "@/lib/types";

export interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badgeCount?: number;
}

const STORAGE_KEY = "unires_sidebar_collapsed";

export function PortalShell({
  portalName,
  roleLabel,
  audience,
  navItems,
  collapsible = false,
  fluid = false,
  topSidebarSlot,
  headerSlot,
  children,
}: {
  portalName: string;
  roleLabel?: string;
  audience: "student" | "res_manager" | "all";
  navItems: NavItem[];
  collapsible?: boolean;
  fluid?: boolean;
  topSidebarSlot?: (collapsed: boolean) => React.ReactNode;
  headerSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!collapsible) return;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "true") setCollapsed(true);
    } catch {
      // ignore storage access issues
    }
  }, [collapsible]);

  useEffect(() => {
    apiFetch<{ profile: Profile; unread_notifications: number }>("/api/me")
      .then((res) => {
        setProfile(res.profile);
        setUnreadCount(res.unread_notifications || 0);
      })
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function isActive(href: string) {
    if (pathname === href) return true;
    const segments = href.split("/").filter(Boolean);
    return segments.length > 1 && pathname.startsWith(`${href}/`);
  }

  const activeNav = navItems.find((n) => isActive(n.href));
  const currentTitle = activeNav?.label || portalName;

  return (
    <div className="min-h-screen flex flex-col bg-[#f8fafc]">
      <AnnouncementBanner audience={audience} />

      <div className="flex flex-1 min-w-0">
        {/* Tablet icon-rail (md) + Desktop full/collapsible sidebar (lg+) */}
        <aside
          className={`hidden md:flex md:flex-col shrink-0 border-r border-slate-200 bg-white transition-all duration-200 ${
            collapsed ? "md:w-[76px]" : "md:w-[76px] lg:w-64"
          }`}
        >
          <div className="flex h-16 items-center justify-between px-4 border-b border-slate-200">
            <Link
              href="/"
              className="flex items-center gap-2.5 min-w-0"
              title="UniRes Home"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
                <Building2 className="h-4 w-4" />
              </span>
              <div className={`min-w-0 ${collapsed ? "hidden" : "hidden lg:block"}`}>
                <div className="font-[family-name:var(--font-jakarta)] text-base font-bold text-slate-900 leading-none">
                  UniRes
                </div>
                <div className="text-[11px] font-medium text-slate-500 mt-0.5 truncate">
                  {portalName}
                </div>
              </div>
            </Link>

            {collapsible && (
              <button
                type="button"
                onClick={toggleCollapsed}
                className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          {topSidebarSlot && (
            <div className={`border-b border-slate-100 p-3 ${collapsed ? "hidden" : "hidden lg:block"}`}>
              {topSidebarSlot(collapsed)}
            </div>
          )}

          <nav className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const active = isActive(item.href);
              const badge =
                item.badgeCount !== undefined
                  ? item.badgeCount
                  : item.label.includes("Support") || item.label.includes("Inbox")
                  ? unreadCount
                  : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    collapsed ? "justify-center" : "justify-center lg:justify-start"
                  } ${
                    active
                      ? "bg-emerald-50 text-emerald-800 font-semibold"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className={`flex-1 truncate ${collapsed ? "hidden" : "hidden lg:inline"}`}>
                    {item.label}
                  </span>
                  {badge > 0 && (
                    <span
                      className={`tabular-nums rounded-full bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white ${
                        collapsed
                          ? "absolute top-1.5 right-1.5 h-2 w-2 p-0 text-[0px]"
                          : "hidden lg:inline-flex"
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 p-3">
            <Link
              href="/residences"
              title="Browse Public Catalog"
              className={`flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors ${
                collapsed ? "justify-center" : "justify-center lg:justify-start"
              }`}
            >
              <Compass className="h-4 w-4 text-emerald-700 shrink-0" />
              <span className={collapsed ? "hidden" : "hidden lg:inline"}>
                Public Directory
              </span>
            </Link>
          </div>
        </aside>

        {/* Mobile Slide-In Sidebar Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex" role="dialog" aria-modal="true">
            <div
              className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-50 flex h-full w-80 max-w-[85vw] flex-col bg-white shadow-2xl border-r border-slate-200">
              <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
                    <Building2 className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="font-[family-name:var(--font-jakarta)] text-sm font-bold text-slate-900 leading-none">
                      UniRes
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{portalName}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  aria-label="Close sidebar"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {topSidebarSlot && (
                <div className="border-b border-slate-100 p-4">{topSidebarSlot(false)}</div>
              )}

              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                  const active = isActive(item.href);
                  const badge = item.badgeCount || 0;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium ${
                        active
                          ? "bg-emerald-50 text-emerald-800 font-semibold"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {item.icon}
                      <span className="flex-1">{item.label}</span>
                      {badge > 0 && (
                        <span className="tabular-nums rounded-full bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white">
                          {badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>

              <div className="border-t border-slate-200 p-4 bg-slate-50">
                <Link
                  href="/residences"
                  onClick={() => setMobileOpen(false)}
                  className="btn-secondary w-full"
                >
                  <Compass className="h-4 w-4 text-emerald-700" />
                  Browse Public Directory
                </Link>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Column */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 backdrop-blur-md px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="md:hidden flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 shrink-0"
                aria-label="Open portal menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0 flex items-center gap-2">
                <h1 className="font-[family-name:var(--font-jakarta)] text-base font-bold text-slate-900 truncate">
                  {currentTitle}
                </h1>
                {roleLabel && (
                  <span className="hidden sm:inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    {roleLabel}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {headerSlot}
              {profile && <UserMenu profile={profile} />}
            </div>
          </header>

          <main
            className={`flex-1 w-full mx-auto p-4 sm:p-6 lg:p-8 ${
              fluid ? "max-w-[1440px]" : "max-w-7xl"
            }`}
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
