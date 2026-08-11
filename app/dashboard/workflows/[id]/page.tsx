"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { getGraphQLClient, GET_WORKFLOW_DETAIL, TRIGGER_WORKFLOW_RUN, DELETE_WORKFLOW } from "@/lib/graphql";
import { useOrg } from "@/contexts/OrgContext";
import type { Workflow } from "@/lib/types";
import { ArrowLeft, Play, Pencil, Trash2, GitBranch, Clock, Globe, Calendar, Database, Loader2, ChevronRight, Copy } from "lucide-react";
import { format } from "date-fns";
import toast from "react-hot-toast";

const STEP_COLORS: Record<string, string> = {
  llm_call: "var(--violet-light)",
  http_request: "var(--cyan)",
  db_write: "var(--emerald)",
  notify: "var(--amber)",
  conditional_branch: "#818cf8",
  approval_gate: "var(--rose)",
};

const STEP_LABELS: Record<string, string> = {
  llm_call: "LLM Call",
  http_request: "HTTP Request",
  db_write: "DB Write",
  notify: "Notify",
  conditional_branch: "Condition",
  approval_gate: "Approval Gate",
};

export default function WorkflowDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { currentRole } = useOrg();
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);

  useEffect(() => {
    const client = getGraphQLClient();
    client.request(GET_WORKFLOW_DETAIL, { id }).then((data: any) => {
      setWorkflow(data.workflows_by_pk);
    }).catch(() => toast.error("Failed to load workflow")).finally(() => setLoading(false));
  }, [id]);

  const handleRun = async () => {
    setTriggering(true);
    try {
      const client = getGraphQLClient();
      const data = (await client.request(TRIGGER_WORKFLOW_RUN, { workflow_id: id })) as any;
      const run = data.triggerWorkflowRun;
      toast.success("Workflow started!");
      router.push(`/dashboard/workflows/${id}/run/${run.workflow_run_id}`);
    } catch (err: any) {
      toast.error(err.message ?? "Failed to start workflow");
    } finally {
      setTriggering(false);
    }
  };

  if (loading) return (
    <div className="page-container flex items-center gap-3" style={{ padding: "4rem", justifyContent: "center" }}>
      <div className="spinner" />
    </div>
  );

  if (!workflow) return (
    <div className="page-container">
      <p className="text-secondary">Workflow not found.</p>
    </div>
  );

  // Find webhook token URL for display
  const webhookTrigger = workflow.workflow_triggers?.find(t => t.trigger_type === "webhook");

  return (
    <div className="page-container">
      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <Link href="/dashboard/workflows" className="btn btn-ghost btn-sm btn-icon">
          <ArrowLeft size={16} />
        </Link>
        <div style={{ flex: 1 }}>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 style={{ fontSize: "1.5rem" }}>{workflow.name}</h1>
            {!workflow.is_active && <span className="badge" style={{ background: "rgba(85,85,112,0.15)", color: "var(--text-muted)", border: "1px solid var(--border-subtle)" }}>Inactive</span>}
          </div>
          {workflow.description && <p className="text-secondary text-sm mt-0.5">{workflow.description}</p>}
        </div>
        <div className="flex items-center gap-2">
          {currentRole !== "viewer" && (
            <button
              onClick={handleRun}
              disabled={triggering}
              className="btn btn-primary"
              id={`run-workflow-${id}`}
            >
              {triggering ? <><Loader2 size={15} style={{ animation: "spin 0.7s linear infinite" }} /> Starting…</> : <><Play size={15} /> Run Workflow</>}
            </button>
          )}
          {currentRole !== "viewer" && (
            <Link href={`/dashboard/workflows/${id}/edit`} className="btn btn-secondary btn-sm">
              <Pencil size={14} /> Edit
            </Link>
          )}
        </div>
      </div>

      <div className="grid-2 gap-6">
        {/* Steps */}
        <div>
          <div className="card">
            <h3 className="mb-4" style={{ fontSize: "1rem" }}>
              Steps ({workflow.workflow_steps?.length ?? 0})
            </h3>
            {(!workflow.workflow_steps || workflow.workflow_steps.length === 0) ? (
              <p className="text-secondary text-sm">No steps configured.</p>
            ) : (
              <div className="step-timeline">
                {workflow.workflow_steps.map((step, idx) => (
                  <div key={step.id} className="step-timeline-item">
                    <div className="step-timeline-connector">
                      <div className="step-timeline-dot" style={{ borderColor: STEP_COLORS[step.type], color: STEP_COLORS[step.type], fontSize: "0.65rem" }}>
                        {idx + 1}
                      </div>
                      {idx < (workflow.workflow_steps?.length ?? 0) - 1 && <div className="step-timeline-line" />}
                    </div>
                    <div className="step-timeline-content">
                      <div style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem" }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>{step.name}</div>
                          <span className={`step-type-badge step-${step.type}`} style={{ marginTop: "0.25rem", display: "inline-flex" }}>
                            {STEP_LABELS[step.type]}
                          </span>
                          {step.config?.model && <div className="text-xs text-muted mt-1">Model: {step.config.model}</div>}
                          {step.config?.url && <div className="text-xs text-muted mt-1 font-mono truncate" style={{ maxWidth: 200 }}>{step.config.url}</div>}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Triggers */}
          <div className="card mt-4">
            <h3 className="mb-3" style={{ fontSize: "1rem" }}>Triggers</h3>
            {workflow.workflow_triggers?.map((t) => (
              <div key={t.id} style={{
                display: "flex", alignItems: "center", gap: "0.75rem",
                padding: "0.625rem 0.875rem", marginBottom: "0.4rem",
                background: "var(--bg-elevated)", borderRadius: "var(--radius-md)",
                border: "1px solid var(--border-subtle)"
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: "0.85rem", textTransform: "capitalize" }}>{t.trigger_type.replace("_", " ")}</div>
                  {t.config?.cron_expression && <div className="text-xs text-muted font-mono">{t.config.cron_expression}</div>}
                </div>
                <span className={`status-badge ${t.is_active ? "completed" : "pending"}`} style={{ fontSize: "0.65rem" }}>
                  {t.is_active ? "Active" : "Inactive"}
                </span>
              </div>
            ))}

            {webhookTrigger && (
              <div style={{ marginTop: "0.75rem", background: "rgba(6,182,212,0.05)", border: "1px solid rgba(6,182,212,0.2)", borderRadius: "var(--radius-md)", padding: "0.75rem" }}>
                <div className="text-xs text-secondary mb-1">Webhook URL (POST with token param):</div>
                <div className="font-mono text-xs" style={{ color: "var(--cyan)", wordBreak: "break-all" }}>
                  {process.env.NEXT_PUBLIC_NHOST_FUNCTIONS_URL}/webhookTrigger?token=YOUR_TOKEN
                </div>
                <p className="text-xs text-muted mt-1">Get the token from Settings → Webhook Tokens</p>
              </div>
            )}
          </div>
        </div>

        {/* Run history */}
        <div className="card">
          <h3 className="mb-4" style={{ fontSize: "1rem" }}>Recent Runs</h3>
          {(!workflow.workflow_runs || workflow.workflow_runs.length === 0) ? (
            <div style={{ textAlign: "center", padding: "2rem 0" }}>
              <Clock size={28} style={{ opacity: 0.3, marginBottom: "0.5rem" }} />
              <p className="text-secondary text-sm">No runs yet</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {workflow.workflow_runs.map((run) => (
                <Link key={run.id} href={`/dashboard/workflows/${id}/run/${run.id}`} style={{ textDecoration: "none" }}>
                  <div style={{
                    display: "flex", alignItems: "center", gap: "0.75rem",
                    padding: "0.75rem", background: "var(--bg-elevated)",
                    borderRadius: "var(--radius-md)", border: "1px solid var(--border-subtle)",
                    transition: "all 0.15s"
                  }}
                  onMouseEnter={(e) => { const el = e.currentTarget as HTMLElement; el.style.borderColor = "var(--border-default)"; el.style.background = "var(--bg-card-hover)"; }}
                  onMouseLeave={(e) => { const el = e.currentTarget as HTMLElement; el.style.borderColor = "var(--border-subtle)"; el.style.background = "var(--bg-elevated)"; }}
                  >
                    <div style={{ flex: 1 }}>
                      <span className={`status-badge ${run.status}`} style={{ marginBottom: "0.25rem", display: "inline-flex" }}>
                        <span className={`status-dot ${run.status === "running" ? "pulse" : ""}`} />
                        {run.status}
                      </span>
                      <div className="text-xs text-muted">{format(new Date(run.started_at), "MMM d, HH:mm:ss")}</div>
                      <div className="text-xs text-muted capitalize">{run.trigger_type} trigger</div>
                    </div>
                    <ChevronRight size={14} style={{ color: "var(--text-muted)" }} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
