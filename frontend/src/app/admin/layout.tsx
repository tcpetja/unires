"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  GraduationCap,
  LifeBuoy,
  ScrollText,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PortalShell, type NavItem } from "@/components/PortalShell";
import { apiFetch } from "@/lib/api";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [queues, setQueues] = useState({
    verifications: 0,
    openTickets: 0,
  });

  useEffect(() => {
    apiFetch<{
      queues: {
        pending_organizations: number;
        pending_nsfas_certificates: number;
        pending_listings: number;
        open_tickets: number;
      };
    }>("/api/admin/analytics")
      .then((res) => {
        const q = res.queues;
        setQueues({
          verifications:
            (q.pending_organizations || 0) +
            (q.pending_nsfas_certificates || 0) +
            (q.pending_listings || 0),
          openTickets: q.open_tickets || 0,
        });
      })
      .catch(() => {});
  }, []);

  const navItems: NavItem[] = [
    { href: "/admin", label: "Operations & Analytics", icon: <BarChart3 className="h-4 w-4" /> },
    {
      href: "/admin/verifications",
      label: "Verifications",
      icon: <ShieldCheck className="h-4 w-4" />,
      badgeCount: queues.verifications,
    },
    { href: "/admin/users", label: "Users", icon: <Users className="h-4 w-4" /> },
    { href: "/admin/universities", label: "Campuses", icon: <GraduationCap className="h-4 w-4" /> },
    {
      href: "/admin/disputes",
      label: "Disputes & Support",
      icon: <LifeBuoy className="h-4 w-4" />,
      badgeCount: queues.openTickets,
    },
    { href: "/admin/audit", label: "Audit & Announcements", icon: <ScrollText className="h-4 w-4" /> },
  ];

  return (
    <PortalShell
      portalName="Platform Admin"
      roleLabel="Admin"
      audience="all"
      navItems={navItems}
      collapsible
      fluid
    >
      {children}
    </PortalShell>
  );
}
