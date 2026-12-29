"use client";

import { ClipboardList, Compass, Home, LifeBuoy, UserCheck } from "lucide-react";
import { PortalShell, type NavItem } from "@/components/PortalShell";

const NAV_ITEMS: NavItem[] = [
  { href: "/student", label: "Overview", icon: <Home className="h-4 w-4" /> },
  { href: "/student/onboarding", label: "Funding & Profile", icon: <UserCheck className="h-4 w-4" /> },
  { href: "/residences", label: "Browse Residences", icon: <Compass className="h-4 w-4" /> },
  { href: "/student/applications", label: "My Applications", icon: <ClipboardList className="h-4 w-4" /> },
  { href: "/student/support", label: "Inbox & Support", icon: <LifeBuoy className="h-4 w-4" /> },
];

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell portalName="Student Portal" audience="student" navItems={NAV_ITEMS}>
      {children}
    </PortalShell>
  );
}
