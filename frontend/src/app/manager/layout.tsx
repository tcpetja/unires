"use client";

import React from "react";
import { BedDouble, Building2, ClipboardCheck, LayoutDashboard, LifeBuoy } from "lucide-react";
import { PortalShell, type NavItem } from "@/components/PortalShell";
import { ManagerSiteProvider, useManagerSite } from "@/components/ManagerSiteContext";

const NAV_ITEMS: NavItem[] = [
  { href: "/manager", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
  { href: "/manager/residences", label: "Residences & Media", icon: <Building2 className="h-4 w-4" /> },
  { href: "/manager/rooms", label: "Rooms & Inventory", icon: <BedDouble className="h-4 w-4" /> },
  { href: "/manager/applications", label: "Applications", icon: <ClipboardCheck className="h-4 w-4" /> },
  { href: "/manager/support", label: "Support & Org", icon: <LifeBuoy className="h-4 w-4" /> },
];

function ManagerShellInner({ children }: { children: React.ReactNode }) {
  const { residences, selectedResidenceId, setSelectedResidenceId } = useManagerSite();

  const siteSwitcher = (
    <div className="flex items-center gap-2">
      <label htmlFor="site-switcher" className="text-xs font-medium text-stone-500 hidden sm:inline">
        Site:
      </label>
      <select
        id="site-switcher"
        value={selectedResidenceId}
        onChange={(e) => setSelectedResidenceId(e.target.value)}
        className="input-field py-1.5 text-xs w-44 sm:w-56"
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

  return (
    <PortalShell
      portalName="Manager Portal"
      audience="res_manager"
      navItems={NAV_ITEMS}
      headerSlot={siteSwitcher}
    >
      {children}
    </PortalShell>
  );
}

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <ManagerSiteProvider>
      <ManagerShellInner>{children}</ManagerShellInner>
    </ManagerSiteProvider>
  );
}
