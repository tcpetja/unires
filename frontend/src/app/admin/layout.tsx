"use client";

import {
  BarChart3,
  GraduationCap,
  LifeBuoy,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { PortalShell, type NavItem } from "@/components/PortalShell";

const NAV_ITEMS: NavItem[] = [
  { href: "/admin", label: "Analytics", icon: <BarChart3 className="h-4 w-4" /> },
  { href: "/admin/verifications", label: "Verifications", icon: <ShieldCheck className="h-4 w-4" /> },
  { href: "/admin/universities", label: "Universities & Campuses", icon: <GraduationCap className="h-4 w-4" /> },
  { href: "/admin/disputes", label: "Disputes & Support", icon: <LifeBuoy className="h-4 w-4" /> },
  { href: "/admin/audit", label: "Audit & Announcements", icon: <ScrollText className="h-4 w-4" /> },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell portalName="Platform Admin" audience="all" navItems={NAV_ITEMS}>
      {children}
    </PortalShell>
  );
}
