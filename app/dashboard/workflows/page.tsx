"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOrg } from "@/contexts/OrgContext";
import { getGraphQLClient, GET_ORG_WORKFLOWS, DELETE_WORKFLOW, TRIGGER_WORKFLOW_RUN } from "@/lib/graphql";
import type { Workflow } from "@/lib/types";
import {
  GitBranch, Plus, Play, Pencil, Trash2, Loader2,
  ChevronRight, Clock, Globe, Database, Calendar, Zap,
} from "lucide-react";
import { format } from "date-fns";
import toast from "react-hot-toast";

const TRIGGER_ICONS: Record<string, React.ReactNode> = {
  manual: <Play size={11} />,
  webhook: <Globe size={11} />,
  scheduled: <Calendar size={11} />,
  db_event: <Database size={11} />,
};

const TRIGGER_COLORS: Record<string, string> = {
  manual: "var(--violet-light)",
  webhook: "var(--sky)",
  scheduled: "var(--emerald)",
  db_event: "var(--amber)",
};

export default function WorkflowsPage() {
  const router = useRouter();
  const { currentOrg, currentRole } = useOrg();
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [triggeringId, setTriggeringId] = useState<string | null>(null);

  const fetchWorkflows = async () => {
    if (!currentOrg) return;
    setLoading(true);
    try {
      const client = getGraphQLClient();
      const data = (await client.request(GET_ORG_WORKFLOWS, { org_id: currentOrg.id })) as any;
      setWorkflows(data.workflows ?? []);
    } catch {
      toast.error("Failed to load workflows");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchWorkflows(); }, [currentOrg]);

  const handleTrigger = async (workflowId: string) => {
    setTriggeringId(workflowId);
    try {
      const client = getGraphQLClient();
      const data = (await client.request(TRIGGER_WORKFLOW_RUN, { workflow_id: workflowId })) as any;
      const run = data.triggerWorkflowRun;
      toast.success(`Workflow started (run: ${run.workflow_run_id.slice(0, 8)}…)`);
      router.push(`/dashboard/workflows/${workflowId}/run/${run.workflow_run_id}`);
    } catch (err: any) {
      toast.error(err.message ?? "Failed to trigger workflow");
    } finally {
      setTriggeringId(null);
    }
  };

  const handleDelete = async (wf: Workflow) => {
    if (!confirm(`Delete "${wf.name}"? This cannot be undone.`)) return;
    try {
      const client = getGraphQLClient();
      await client.request(DELETE_WORKFLOW, { id: wf.id });
      toast.success("Workflow deleted");
      fetchWorkflows();
    } catch {
      toast.error("Failed to delete workflow");
    }
  };

  return (
    <div className="page-container animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between" style={{ marginBottom: "2rem" }}>
        <div>
          <p className="text-xs uppercase letter-wide" style={{ color: "var(--violet-light)", marginBottom: "0.375rem", fontWeight: 600 }}>
            Automation
          </p>
          <h1 style={{ fontSize: "1.875rem", fontWeight: 800, letterSpacing: "-0.03em" }}>Workflows</h1>
          <p className="text-secondary text-sm" style={{ marginTop: "0.25rem" }}>
            {loading ? "Loading…" : `${workflows.length} workflow${workflows.length !== 1 ? "s" : ""} in ${currentOrg?.name ?? "your org"}`}
          </p>
        </div>
        {currentRole !== "viewer" && (
          <Link href="/dashboard/workflows/new" className="btn btn-primary">
            <Plus size={16} /> New Workflow
          </Link>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-3" style={{ padding: "5rem", justifyContent: "center" }}>
          <div className="spinner" style={{ width: 28, height: 28 }} />
          <span className="text-secondary text-sm">Loading workflows…</span>
        </div>
      ) : workflows.length === 0 ? (
        <div className="card empty-state" style={{ padding: "5rem 2rem" }}>
          <div className="empty-state-icon"><GitBranch size={44} /></div>
          <h3 style={{ marginBottom: "0.5rem" }}>No Workflows Yet</h3>
          <p className="text-sm" style={{ marginBottom: "1.5rem" }}>Build your first AI agent workflow to get started.</p>
          {currentRole !== "viewer" && (
            <Link href="/dashboard/workflows/new" className="btn btn-primary">
              <Plus size={16} /> Create Workflow
            </Link>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {workflows.map((wf, idx) => {
            const latestRun = wf.workflow_runs?.[0];
            const isTriggering = triggeringId === wf.id;
            return (
              <div
                key={wf.id}
                className="card animate-fade-in"
                style={{ padding: "1.25rem", animationDelay: `${idx * 35}ms` }}
              >
                <div className="flex items-center gap-4">
                  {/* Icon */}
                  <div style={{
                    width: 46, height: 46, borderRadius: "var(--radius-md)", flexShrink: 0,
                    background: "linear-gradient(135deg, rgba(124,58,237,0.15), rgba(79,70,229,0.15))",
                    border: "1px solid rgba(124,58,237,0.2)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    boxShadow: "0 0 16px rgba(124,58,237,0.1)",
                  }}>
                    <GitBranch size={20} style={{ color: "var(--violet-light)" }} />
                  </div>

                  {/* Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="flex items-center gap-2 flex-wrap" style={{ marginBottom: "0.25rem" }}>
                      <Link
                        href={`/dashboard/workflows/${wf.id}`}
                        style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--text-primary)", textDecoration: "none" }}
                      >
                        {wf.name}
                      </Link>
                      {!wf.is_active && (
                        <span style={{
                          fontSize: "0.65rem", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em",
                          background: "rgba(85,85,112,0.15)", color: "var(--text-muted)",
                          border: "1px solid rgba(85,85,112,0.2)", borderRadius: "var(--radius-full)", padding: "0.15rem 0.5rem",
                        }}>Inactive</span>
                      )}
                    </div>

                    {wf.description && (
                      <p className="text-sm text-secondary truncate" style={{ marginBottom: "0.375rem" }}>
                        {wf.description}
                      </p>
                    )}

                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="text-xs flex items-center gap-1" style={{ color: "var(--text-muted)" }}>
                        <GitBranch size={11} /> {wf.workflow_steps?.length ?? 0} steps
                      </span>
                      {wf.workflow_triggers?.map((t) => (
                        <span key={t.id} className="text-xs flex items-center gap-1" style={{ color: TRIGGER_COLORS[t.trigger_type] ?? "var(--text-muted)" }}>
                          {TRIGGER_ICONS[t.trigger_type]}
                          {t.trigger_type}
                        </span>
                      ))}
                      <span className="text-xs flex items-center gap-1" style={{ color: "var(--text-muted)" }}>
                        <Clock size={11} /> {format(new Date(wf.updated_at), "MMM d, yyyy")}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    {latestRun && (
                      <Link href={`/dashboard/workflows/${wf.id}/run/${latestRun.id}`} style={{ textDecoration: "none" }}>
                        <span className={`status-badge ${latestRun.status}`}>
                          <span className={`status-dot ${latestRun.status === "running" ? "pulse" : ""}`} />
                          {latestRun.status}
                        </span>
                      </Link>
                    )}

                    {currentRole !== "viewer" && (
                      <button
                        onClick={() => handleTrigger(wf.id)}
                        disabled={isTriggering}
                        className="btn btn-primary btn-sm"
                        title="Run workflow"
                        id={`run-workflow-${wf.id}`}
                      >
                        {isTriggering
                          ? <Loader2 size={13} style={{ animation: "spin 0.7s linear infinite" }} />
                          : <Play size={13} />
                        }
                        Run
                      </button>
                    )}

                    <Link href={`/dashboard/workflows/${wf.id}/edit`} className="btn btn-ghost btn-sm btn-icon" title="Edit">
                      <Pencil size={14} />
                    </Link>

                    {currentRole === "owner" && (
                      <button
                        onClick={() => handleDelete(wf)}
                        className="btn btn-ghost btn-sm btn-icon"
                        title="Delete"
                        style={{ color: "var(--rose)" }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}

                    <Link href={`/dashboard/workflows/${wf.id}`} className="btn btn-ghost btn-sm btn-icon">
                      <ChevronRight size={14} />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
