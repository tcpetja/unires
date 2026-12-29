"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { Organization, Residence } from "@/lib/types";

interface ManagerContextValue {
  organizations: Organization[];
  residences: Residence[];
  selectedResidenceId: string;
  setSelectedResidenceId: (id: string) => void;
  refreshManagerData: () => Promise<void>;
  loading: boolean;
}

const ManagerContext = createContext<ManagerContextValue>({
  organizations: [],
  residences: [],
  selectedResidenceId: "",
  setSelectedResidenceId: () => {},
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
  const [loading, setLoading] = useState(true);

  const refreshManagerData = useCallback(async () => {
    try {
      const [oRes, rRes] = await Promise.all([
        apiFetch<{ organizations: Organization[] }>("/api/manager/organizations"),
        apiFetch<{ residences: Residence[] }>("/api/manager/residences"),
      ]);
      setOrganizations(oRes.organizations || []);
      setResidences(rRes.residences || []);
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
        refreshManagerData,
        loading,
      }}
    >
      {children}
    </ManagerContext.Provider>
  );
}
