"use client";

import { useState, useEffect } from "react";
import { useOrg } from "@/contexts/OrgContext";
import { getGraphQLClient, GET_ORG_USAGE } from "@/lib/graphql";
import { useUserId } from "@nhost/nextjs";
import type { OrgUsageStats } from "@/lib/types";
import { Settings, Users, Zap, ShieldCheck, TrendingUp, Clock } from "lucide-react";
import toast from "react-hot-toast";
import { format } from "date-fns";

export default function SettingsPage() {
  const { currentOrg, currentRole } = useOrg();
  const currentUserId = useUserId();
  const [usage, setUsage] = useState<OrgUsageStats | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    if (!currentOrg) return;
    setLoading(true);
    try {
      const client = getGraphQLClient();
      const data = (await client.request(GET_ORG_USAGE, { org_id: currentOrg.id })) as any;
      setUsage(data.org_usage_stats?.[0] ?? null);
      setMembers(data.org_members ?? []);
    } catch {
      toast.error("Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [currentOrg]);

  const pct = usage?.quota_usage_percent ?? 0;
  const isWarning = pct > 70;
  const isDanger = pct > 90;
  const quotaColor = isDanger ? "var(--rose)" : isWarning ? "var(--amber)" : "var(--emerald)";

  return (
    <div className="page-container animate-fade-in">
      {/* Header */}
      <div style={{ marginBottom: "2rem" }}>
        <p className="text-xs uppercase letter-wide" style={{ color: "var(--violet-light)", marginBottom: "0.375rem", fontWeight: 600 }}>
          Configuration
        </p>
        <h1 style={{ fontSize: "1.875rem", fontWeight: 800, letterSpacing: "-0.03em" }}>Settings</h1>
        <p className="text-secondary text-sm" style={{ marginTop: "0.25rem" }}>
          {currentOrg?.name} — <span style={{ color: "var(--violet-light)", textTransform: "capitalize" }}>{currentRole}</span> access
        </p>
      </div>

      {loading ? (
        <div className="flex items-center gap-3" style={{ padding: "5rem", justifyContent: "center" }}>
          <div className="spinner" style={{ width: 28, height: 28 }} />
          <span className="text-secondary text-sm">Loading settings…</span>
        </div>
      ) : !currentOrg ? (
        <div className="card"><p className="text-secondary">No organization selected.</p></div>
      ) : (
        <div className="flex flex-col gap-5">

          {/* Quota Card */}
          <div className="card">
            <div className="flex items-center gap-2" style={{ marginBottom: "1.25rem" }}>
              <div style={{
                width: 34, height: 34, borderRadius: "var(--radius-md)",
                background: `rgba(${isDanger ? "244,63,94" : isWarning ? "245,158,11" : "124,58,237"}, 0.12)`,
                border: `1px solid rgba(${isDanger ? "244,63,94" : isWarning ? "245,158,11" : "124,58,237"}, 0.2)`,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Zap size={17} style={{ color: quotaColor }} />
              </div>
              <div>
                <h2 style={{ fontSize: "1rem", fontWeight: 700 }}>API Quota</h2>
                <p className="text-xs text-muted">Monthly usage for {currentOrg.name}</p>
              </div>
              <div style={{ marginLeft: "auto" }}>
                <span style={{
                  fontSize: "1.5rem", fontWeight: 800, letterSpacing: "-0.03em", color: quotaColor,
                }}>{pct}%</span>
                <span className="text-xs text-muted" style={{ marginLeft: "0.25rem" }}>used</span>
              </div>
            </div>

            {/* Progress bar */}
            <div className="quota-bar" style={{ height: 8, marginBottom: "0.75rem" }}>
              <div
                className={`quota-bar-fill ${isDanger ? "danger" : isWarning ? "warning" : ""}`}
                style={{ width: `${Math.min(pct, 100)}%` }}
              />
            </div>

            {/* Stats row */}
            <div className="grid-3" style={{ gap: "0.75rem", marginTop: "1rem" }}>
              {[
                { icon: <Zap size={15} />, label: "Calls Used", value: usage?.quota_calls_used?.toLocaleString() ?? "0", color: "var(--violet-light)" },
                { icon: <TrendingUp size={15} />, label: "Allowed", value: usage?.quota_calls_allowed?.toLocaleString() ?? "0", color: "var(--sky)" },
                { icon: <Clock size={15} />, label: "Runs This Month", value: usage?.runs_this_month ?? "0", color: "var(--emerald)" },
              ].map((s) => (
                <div key={s.label} style={{
                  background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)",
                  borderRadius: "var(--radius-md)", padding: "0.875rem 1rem",
                }}>
                  <div className="flex items-center gap-2" style={{ color: s.color, marginBottom: "0.375rem" }}>
                    {s.icon}
                    <span className="text-xs font-semibold" style={{ color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      {s.label}
                    </span>
                  </div>
                  <div style={{ fontSize: "1.5rem", fontWeight: 800, letterSpacing: "-0.03em", color: "var(--text-primary)" }}>
                    {s.value}
                  </div>
                </div>
              ))}
            </div>

            {usage?.quota_period_start && (
              <p className="text-xs text-muted" style={{ marginTop: "0.75rem" }}>
                Period started {format(new Date(usage.quota_period_start), "MMM d, yyyy")}
                {usage.avg_run_duration_seconds != null && ` · Avg run: ${usage.avg_run_duration_seconds}s`}
              </p>
            )}
          </div>

          {/* Members Card */}
          <div className="card">
            <div className="flex items-center gap-2" style={{ marginBottom: "1.25rem" }}>
              <div style={{
                width: 34, height: 34, borderRadius: "var(--radius-md)",
                background: "rgba(14,165,233,0.1)", border: "1px solid rgba(14,165,233,0.2)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Users size={17} style={{ color: "var(--sky)" }} />
              </div>
              <div>
                <h2 style={{ fontSize: "1rem", fontWeight: 700 }}>Team Members</h2>
                <p className="text-xs text-muted">{members.length} member{members.length !== 1 ? "s" : ""}</p>
              </div>
            </div>

            <div className="flex flex-col gap-2" style={{ marginBottom: members.length > 0 ? "1rem" : 0 }}>
              {members.map((member: any) => (
                <div key={member.id} style={{
                  display: "flex", alignItems: "center", gap: "0.75rem",
                  padding: "0.75rem 0.875rem",
                  background: "rgba(255,255,255,0.025)",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  transition: "background 0.15s",
                }}>
                  <div style={{
                    width: 34, height: 34, borderRadius: "50%",
                    background: "linear-gradient(135deg, var(--violet), var(--pink))",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: "0.75rem", fontWeight: 700, color: "white", flexShrink: 0,
                    boxShadow: "0 0 10px rgba(124,58,237,0.25)",
                  }}>
                    {member.user?.displayName?.[0]?.toUpperCase() ?? "U"}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: "0.875rem" }} className="truncate">
                      {member.user?.displayName ?? "Unknown"}
                      {member.user?.id === currentUserId && (
                        <span className="text-xs text-muted" style={{ marginLeft: "0.375rem", fontWeight: 400 }}>(you)</span>
                      )}
                    </div>
                    <div className="text-xs truncate" style={{ color: "var(--text-muted)" }}>{member.user?.email}</div>
                  </div>
                  <span className={`badge badge-${member.role}`} style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                    {member.role === "owner" && <ShieldCheck size={10} />}
                    {member.role}
                  </span>
                </div>
              ))}
            </div>

            {currentRole === "owner" && (
              <div style={{
                background: "rgba(124,58,237,0.05)", border: "1px solid rgba(124,58,237,0.15)",
                borderRadius: "var(--radius-md)", padding: "1rem",
              }}>
                <p className="text-xs text-secondary" style={{ marginBottom: "0.625rem", lineHeight: 1.6 }}>
                  To invite a member, have them sign up first, then run this in the Hasura console:
                </p>
                <pre style={{ fontSize: "0.7rem", padding: "0.75rem", background: "rgba(0,0,0,0.3)", borderRadius: "var(--radius-sm)" }}>
{`mutation {
  insert_org_members_one(object: {
    org_id: "${currentOrg.id}",
    user_id: "USER_UUID_HERE",
    role: "editor"
  }) { id }
}`}
                </pre>
              </div>
            )}
          </div>

          {/* Org Info Card */}
          <div className="card">
            <div className="flex items-center gap-2" style={{ marginBottom: "1.25rem" }}>
              <div style={{
                width: 34, height: 34, borderRadius: "var(--radius-md)",
                background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.2)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Settings size={17} style={{ color: "var(--emerald)" }} />
              </div>
              <div>
                <h2 style={{ fontSize: "1rem", fontWeight: 700 }}>Organization Info</h2>
                <p className="text-xs text-muted">Read-only details</p>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <div className="form-group">
                <label className="form-label">Name</label>
                <input className="input" value={currentOrg.name} disabled style={{ opacity: 0.7 }} />
              </div>
              <div className="form-group">
                <label className="form-label">Slug</label>
                <input className="input font-mono" value={currentOrg.slug} disabled style={{ opacity: 0.7 }} />
              </div>
              <div className="form-group">
                <label className="form-label">Organization ID</label>
                <input className="input font-mono" value={currentOrg.id} readOnly style={{ fontSize: "0.75rem" }} />
              </div>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
