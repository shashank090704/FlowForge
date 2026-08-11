"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useOrg } from "@/contexts/OrgContext";
import { getGraphQLClient, GET_ORG_WORKFLOWS, GET_ORG_USAGE } from "@/lib/graphql";
import type { Workflow, OrgUsageStats } from "@/lib/types";
import {
  GitBranch, Activity, Zap, TrendingUp, Plus, ChevronRight,
  AlertCircle, Building2, ArrowUpRight,
} from "lucide-react";
import { format } from "date-fns";

export default function DashboardPage() {
  const { currentOrg, currentRole } = useOrg();
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [usage, setUsage] = useState<OrgUsageStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentOrg) return;
    const client = getGraphQLClient();
    Promise.all([
      client.request(GET_ORG_WORKFLOWS, { org_id: currentOrg.id }),
      client.request(GET_ORG_USAGE, { org_id: currentOrg.id }),
    ]).then(([wfData, usageData]: any[]) => {
      setWorkflows(wfData.workflows ?? []);
      setUsage(usageData.org_usage_stats?.[0] ?? null);
    }).catch(console.error).finally(() => setLoading(false));
  }, [currentOrg]);

  const totalRuns = workflows.reduce((acc, wf) => acc + (wf.workflow_runs?.length ?? 0), 0);
  const recentWorkflows = workflows.slice(0, 5);
  const activeCount = workflows.filter(w => w.is_active).length;
  const quotaPercent = usage?.quota_usage_percent ?? 0;

  return (
    <div className="page-container animate-fade-in">
      {/* Page header */}
      <div style={{ marginBottom: "2rem" }}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase letter-wide" style={{ color: "var(--violet-light)", marginBottom: "0.375rem", fontWeight: 600 }}>
              Overview
            </p>
            <h1 style={{ fontSize: "1.875rem", fontWeight: 800, letterSpacing: "-0.03em" }}>
              {currentOrg ? (
                <>{currentOrg.name}</>
              ) : "Dashboard"}
            </h1>
            <p className="text-secondary text-sm" style={{ marginTop: "0.25rem" }}>
              AI workflow operations at a glance
            </p>
          </div>
          {currentRole !== "viewer" && (
            <Link href="/dashboard/workflows/new" className="btn btn-primary">
              <Plus size={16} /> New Workflow
            </Link>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-3" style={{ padding: "4rem", justifyContent: "center" }}>
          <div className="spinner" style={{ width: 28, height: 28 }} />
          <span className="text-secondary text-sm">Loading dashboard…</span>
        </div>
      ) : !currentOrg ? (
        <div className="card empty-state">
          <div className="empty-state-icon"><Building2 size={48} /></div>
          <h3>No Organization Yet</h3>
          <p className="mt-2 text-sm">You are not a member of any organization. Contact an admin to be invited.</p>
        </div>
      ) : (
        <>
          {/* Stats grid */}
          <div className="grid-4" style={{ marginBottom: "1.5rem" }}>
            <StatCard
              icon={<GitBranch size={20} />}
              label="Total Workflows"
              value={workflows.length}
              color="var(--violet-light)"
              colorRgb="124, 58, 237"
              href="/dashboard/workflows"
            />
            <StatCard
              icon={<Activity size={20} />}
              label="Active"
              value={activeCount}
              color="var(--emerald)"
              colorRgb="16, 185, 129"
              sub={workflows.length > 0 ? `${Math.round((activeCount / workflows.length) * 100)}% of total` : undefined}
            />
            <StatCard
              icon={<Zap size={20} />}
              label="Quota Used"
              value={`${usage?.quota_calls_used ?? 0}`}
              color="var(--amber)"
              colorRgb="245, 158, 11"
              sub={`of ${usage?.quota_calls_allowed ?? 0} · ${quotaPercent}%`}
            />
            <StatCard
              icon={<TrendingUp size={20} />}
              label="Runs This Month"
              value={usage?.runs_this_month ?? 0}
              color="var(--sky)"
              colorRgb="14, 165, 233"
            />
          </div>

          {/* Quota progress */}
          {quotaPercent > 0 && (
            <div className="card" style={{ marginBottom: "1.5rem", padding: "1rem 1.25rem" }}>
              <div className="flex items-center justify-between" style={{ marginBottom: "0.5rem" }}>
                <span className="text-xs text-secondary" style={{ fontWeight: 600 }}>Monthly API Quota</span>
                <span className="text-xs" style={{
                  color: quotaPercent > 80 ? "var(--rose)" : quotaPercent > 60 ? "var(--amber)" : "var(--emerald)",
                  fontWeight: 600,
                }}>
                  {quotaPercent}%
                </span>
              </div>
              <div className="quota-bar">
                <div
                  className={`quota-bar-fill ${quotaPercent > 80 ? "danger" : quotaPercent > 60 ? "warning" : ""}`}
                  style={{ width: `${quotaPercent}%` }}
                />
              </div>
              {quotaPercent > 80 && (
                <div className="flex items-center gap-2" style={{ marginTop: "0.625rem" }}>
                  <AlertCircle size={13} style={{ color: "var(--amber)", flexShrink: 0 }} />
                  <p style={{ color: "var(--amber)", fontSize: "0.78rem", margin: 0 }}>
                    You&apos;ve used {quotaPercent}% of your monthly calls. Consider upgrading.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Recent workflows */}
          <div className="card">
            <div className="flex items-center justify-between" style={{ marginBottom: "1.25rem" }}>
              <h2 style={{ fontSize: "1rem", fontWeight: 700 }}>Recent Workflows</h2>
              <Link href="/dashboard/workflows" className="btn btn-ghost btn-sm" style={{ color: "var(--violet-light)", fontSize: "0.8rem" }}>
                View all <ChevronRight size={13} />
              </Link>
            </div>

            {recentWorkflows.length === 0 ? (
              <div className="empty-state" style={{ padding: "2.5rem 1rem" }}>
                <div className="empty-state-icon">
                  <GitBranch size={36} />
                </div>
                <p className="text-secondary text-sm" style={{ marginBottom: "1rem" }}>
                  No workflows yet — create your first one
                </p>
                {currentRole !== "viewer" && (
                  <Link href="/dashboard/workflows/new" className="btn btn-primary btn-sm">
                    <Plus size={14} /> Create Workflow
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {recentWorkflows.map((wf, idx) => {
                  const latestRun = wf.workflow_runs?.[0];
                  return (
                    <WorkflowRow key={wf.id} wf={wf} latestRun={latestRun} idx={idx} />
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({
  icon, label, value, color, colorRgb, sub, href,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  color: string;
  colorRgb: string;
  sub?: string;
  href?: string;
}) {
  const content = (
    <div className="stat-card" style={{ cursor: href ? "pointer" : "default" }}>
      {/* Background glow blob */}
      <div style={{
        position: "absolute", top: -30, right: -30, width: 100, height: 100,
        borderRadius: "50%",
        background: `radial-gradient(circle, rgba(${colorRgb}, 0.12) 0%, transparent 70%)`,
        pointerEvents: "none",
      }} />
      <div style={{
        width: 40, height: 40, borderRadius: "var(--radius-md)",
        background: `rgba(${colorRgb}, 0.1)`,
        border: `1px solid rgba(${colorRgb}, 0.2)`,
        display: "flex", alignItems: "center", justifyContent: "center",
        color, marginBottom: "1rem",
      }}>
        {icon}
      </div>
      <div style={{ fontSize: "2rem", fontWeight: 800, letterSpacing: "-0.04em", color: "var(--text-primary)", lineHeight: 1 }}>
        {value}
      </div>
      <div className="text-xs text-secondary" style={{ marginTop: "0.375rem", fontWeight: 500 }}>{label}</div>
      {sub && (
        <div className="text-xs" style={{ color, marginTop: "0.25rem", opacity: 0.85 }}>{sub}</div>
      )}
      {href && (
        <div style={{ position: "absolute", top: "1rem", right: "1rem", color: "var(--text-muted)" }}>
          <ArrowUpRight size={14} />
        </div>
      )}
    </div>
  );

  return href ? <Link href={href} style={{ textDecoration: "none" }}>{content}</Link> : content;
}

function WorkflowRow({ wf, latestRun, idx }: { wf: Workflow; latestRun: any; idx: number }) {
  return (
    <Link
      href={`/dashboard/workflows/${wf.id}`}
      style={{ textDecoration: "none", animationDelay: `${idx * 40}ms` }}
      className="animate-fade-in"
    >
      <div style={{
        display: "flex", alignItems: "center", gap: "0.875rem",
        padding: "0.75rem 0.875rem",
        background: "rgba(255,255,255,0.02)",
        borderRadius: "var(--radius-md)",
        border: "1px solid rgba(255,255,255,0.05)",
        transition: "all 0.18s",
        cursor: "pointer",
      }}
      onMouseEnter={(e) => {
        const el = e.currentTarget as HTMLElement;
        el.style.background = "rgba(255,255,255,0.05)";
        el.style.borderColor = "rgba(124,58,237,0.2)";
        el.style.transform = "translateX(2px)";
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget as HTMLElement;
        el.style.background = "rgba(255,255,255,0.02)";
        el.style.borderColor = "rgba(255,255,255,0.05)";
        el.style.transform = "translateX(0)";
      }}
      >
        <div style={{
          width: 34, height: 34, borderRadius: "var(--radius-md)",
          background: "linear-gradient(135deg, rgba(124,58,237,0.15), rgba(79,70,229,0.15))",
          border: "1px solid rgba(124,58,237,0.15)",
          display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
        }}>
          <GitBranch size={15} style={{ color: "var(--violet-light)" }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: "0.875rem", color: "var(--text-primary)" }} className="truncate">
            {wf.name}
          </div>
          <div className="text-xs text-muted" style={{ marginTop: "0.125rem" }}>
            {wf.workflow_steps?.length ?? 0} steps · {wf.workflow_triggers?.length ?? 0} triggers
          </div>
        </div>
        <div className="flex items-center gap-2" style={{ flexShrink: 0 }}>
          {latestRun && (
            <span className={`status-badge ${latestRun.status}`}>
              <span className={`status-dot ${latestRun.status === "running" ? "pulse" : ""}`} />
              {latestRun.status}
            </span>
          )}
          <div className="text-xs text-muted">
            {format(new Date(wf.updated_at), "MMM d")}
          </div>
          <ChevronRight size={13} style={{ color: "var(--text-muted)" }} />
        </div>
      </div>
    </Link>
  );
}
