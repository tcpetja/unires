"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { Organization, Residence } from "@/lib/types";

interface ManagerContextValue {
  organizations: Organization[];
  residences: Residence[];
  selectedResidenceId: string;
  setSelectedResidenceId: (id: string) => void;
  pendingApplicationsCount: number;
  refreshManagerData: () => Promise<void>;
  loading: boolean;
}

const ManagerContext = createContext<ManagerContextValue>({
  organizations: [],
  residences: [],
  selectedResidenceId: "",
  setSelectedResidenceId: () => {},
  pendingApplicationsCount: 0,
  refreshManagerData: async () => {},
  loading: true,
});

export function useManagerSite() {
  return useContext(ManagerContext);
}

export function ManagerSiteProvider({ children }: { children: React.ReactNode }) {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [residences, setResidences] = useState<Residence[]>([]);
  const [selectedResidenceId, setSelectedResidenceId] = useState("");
  const [pendingApplicationsCount, setPendingApplicationsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const refreshManagerData = useCallback(async () => {
    try {
      const [oRes, rRes, dRes] = await Promise.all([
        apiFetch<{ organizations: Organization[] }>("/api/manager/organizations"),
        apiFetch<{ residences: Residence[] }>("/api/manager/residences"),
        apiFetch<{ kpis: { pending_applications: number } }>("/api/manager/dashboard"),
      ]);
      setOrganizations(oRes.organizations || []);
      setResidences(rRes.residences || []);
      setPendingApplicationsCount(dRes.kpis?.pending_applications || 0);
    } catch {
      // handled per page
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshManagerData();
  }, [refreshManagerData]);

  return (
    <ManagerContext.Provider
      value={{
        organizations,
        residences,
        selectedResidenceId,
        setSelectedResidenceId,
        pendingApplicationsCount,
        refreshManagerData,
        loading,
      }}
    >
      {children}
    </ManagerContext.Provider>
  );
}
