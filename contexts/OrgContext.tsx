"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useNhostClient, useUserId } from "@nhost/nextjs";
import { getGraphQLClient, GET_USER_ORGS } from "@/lib/graphql";
import type { Organization, OrgRole } from "@/lib/types";

interface OrgContextValue {
  orgs: Array<{ role: OrgRole; organization: Organization }>;
  currentOrg: Organization | null;
  currentRole: OrgRole | null;
  setCurrentOrgId: (id: string) => void;
  loading: boolean;
  refetch: () => void;
}

const OrgContext = createContext<OrgContextValue>({
  orgs: [],
  currentOrg: null,
  currentRole: null,
  setCurrentOrgId: () => {},
  loading: true,
  refetch: () => {},
});

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const userId = useUserId();
  const [orgs, setOrgs] = useState<Array<{ role: OrgRole; organization: Organization }>>([]);
  const [currentOrgId, setCurrentOrgId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchOrgs = async () => {
    if (!userId) { setLoading(false); return; }
    try {
      const client = getGraphQLClient();
      const data = (await client.request(GET_USER_ORGS, { user_id: userId })) as any;
      const members = data.org_members ?? [];
      setOrgs(members);
      if (members.length > 0 && !currentOrgId) {
        // Prefer org where user is owner, else first
        const ownerOrg = members.find((m: any) => m.role === "owner");
        setCurrentOrgId((ownerOrg ?? members[0]).organization.id);
      }
    } catch (err) {
      console.error("Failed to load orgs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrgs();
  }, [userId]);

  const currentMember = orgs.find((m) => m.organization.id === currentOrgId);

  return (
    <OrgContext.Provider
      value={{
        orgs,
        currentOrg: currentMember?.organization ?? null,
        currentRole: currentMember?.role ?? null,
        setCurrentOrgId,
        loading,
        refetch: fetchOrgs,
      }}
    >
      {children}
    </OrgContext.Provider>
  );
}

export const useOrg = () => useContext(OrgContext);
