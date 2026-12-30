"use client";

import React, { useEffect, useState } from "react";
import {
  BedDouble,
  Building2,
  ClipboardCheck,
  LayoutDashboard,
  LifeBuoy,
  Search,
} from "lucide-react";
import { PortalShell, type NavItem } from "@/components/PortalShell";
import { ManagerSiteProvider, useManagerSite } from "@/components/ManagerSiteContext";
import { CommandPalette } from "@/components/ui/CommandPalette";

function ManagerShellInner({ children }: { children: React.ReactNode }) {
  const {
    residences,
    selectedResidenceId,
    setSelectedResidenceId,
    pendingApplicationsCount,
  } = useManagerSite();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navItems: NavItem[] = [
    { href: "/manager", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { href: "/manager/residences", label: "Residences & Media", icon: <Building2 className="h-4 w-4" /> },
    { href: "/manager/rooms", label: "Rooms & Inventory", icon: <BedDouble className="h-4 w-4" /> },
    {
      href: "/manager/applications",
      label: "Applications",
      icon: <ClipboardCheck className="h-4 w-4" />,
      badgeCount: pendingApplicationsCount,
    },
    { href: "/manager/support", label: "Support & Org", icon: <LifeBuoy className="h-4 w-4" /> },
  ];

  const siteSwitcher = (
    <div className="space-y-1">
      <label
        htmlFor="sidebar-site-switcher"
        className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-1"
      >
        Active Site
      </label>
      <select
        id="sidebar-site-switcher"
        value={selectedResidenceId}
        onChange={(e) => setSelectedResidenceId(e.target.value)}
        className="input-field py-1.5 text-xs min-h-[38px]"
      >
        <option value="">All Managed Sites ({residences.length})</option>
        {residences.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
    </div>
  );

  const commandTrigger = (
    <button
      type="button"
      onClick={() => setPaletteOpen(true)}
      className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 min-h-[38px] text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
      aria-label="Open quick navigation (Cmd+K)"
    >
      <Search className="h-3.5 w-3.5" />
      <span>Quick jump...</span>
      <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
        ⌘K
      </kbd>
    </button>
  );

  return (
    <>
      <PortalShell
        portalName="Manager Workspace"
        roleLabel="Manager"
        audience="res_manager"
        navItems={navItems}
        collapsible
        fluid
        topSidebarSlot={() => siteSwitcher}
        headerSlot={commandTrigger}
      >
        {children}
      </PortalShell>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        residences={residences}
        onSelectSite={setSelectedResidenceId}
      />
    </>
  );
}

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <ManagerSiteProvider>
      <ManagerShellInner>{children}</ManagerShellInner>
    </ManagerSiteProvider>
  );
}
