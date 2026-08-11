"use client";

import { useState, useEffect } from "react";
import { getGraphQLClient, GET_ORG_USAGE } from "@/lib/graphql";
import type { OrgUsageStats } from "@/lib/types";
import { Zap } from "lucide-react";

export function QuotaIndicator({ orgId }: { orgId: string }) {
  const [stats, setStats] = useState<OrgUsageStats | null>(null);

  useEffect(() => {
    const client = getGraphQLClient();
    client.request(GET_ORG_USAGE, { org_id: orgId }).then((data: any) => {
      setStats(data.org_usage_stats?.[0] ?? null);
    }).catch(() => {});
  }, [orgId]);

  if (!stats) return null;

  const pct = stats.quota_usage_percent ?? 0;
  const isWarning = pct > 70;
  const isDanger = pct > 90;

  return (
    <div style={{
      background: "var(--bg-elevated)",
      border: "1px solid var(--border-subtle)",
      borderRadius: "var(--radius-md)",
      padding: "0.75rem",
    }}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <Zap size={12} style={{ color: isDanger ? "var(--rose)" : isWarning ? "var(--amber)" : "var(--violet-light)" }} />
          <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em" }}>API Quota</span>
        </div>
        <span style={{ fontSize: "0.72rem", color: isDanger ? "var(--rose)" : isWarning ? "var(--amber)" : "var(--text-muted)", fontWeight: 600 }}>
          {pct}%
        </span>
      </div>
      <div className="quota-bar">
        <div className={`quota-bar-fill ${isDanger ? "danger" : isWarning ? "warning" : ""}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      <div style={{ marginTop: "0.4rem", fontSize: "0.7rem", color: "var(--text-muted)" }}>
        {stats.quota_calls_used.toLocaleString()} / {stats.quota_calls_allowed.toLocaleString()} calls
      </div>
    </div>
  );
}
