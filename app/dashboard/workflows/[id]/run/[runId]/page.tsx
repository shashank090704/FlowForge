"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getGraphQLClient, GET_WORKFLOW_RUN, APPROVE_STEP, STEP_RUN_SUBSCRIPTION, WORKFLOW_RUN_SUBSCRIPTION } from "@/lib/graphql";
import { subscribe } from "@/lib/ws-client";
import { useOrg } from "@/contexts/OrgContext";
import type { WorkflowRun, StepRun } from "@/lib/types";
import {
  ArrowLeft, CheckCircle2, XCircle, Clock, Loader2, AlertTriangle,
  SkipForward, ChevronDown, ChevronUp, Play, RefreshCcw, ShieldCheck
} from "lucide-react";
import { format } from "date-fns";
import toast from "react-hot-toast";

const STEP_TYPE_LABELS: Record<string, string> = {
  llm_call: "🤖 LLM Call",
  http_request: "🌐 HTTP Request",
  db_write: "🗄️ DB Write",
  notify: "🔔 Notify",
  conditional_branch: "🔀 Branch",
  approval_gate: "🔐 Approval Gate",
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending: <Clock size={16} style={{ color: "var(--status-pending)" }} />,
  running: <Loader2 size={16} style={{ color: "var(--status-running)", animation: "spin 0.7s linear infinite" }} />,
  completed: <CheckCircle2 size={16} style={{ color: "var(--status-completed)" }} />,
  failed: <XCircle size={16} style={{ color: "var(--status-failed)" }} />,
  skipped: <SkipForward size={16} style={{ color: "var(--status-skipped)" }} />,
  awaiting_approval: <AlertTriangle size={16} style={{ color: "var(--status-awaiting)" }} />,
};

export default function RunViewPage() {
  const { id: workflowId, runId } = useParams<{ id: string; runId: string }>();
  const { currentRole } = useOrg();
  const [run, setRun] = useState<WorkflowRun | null>(null);
  const [stepRuns, setStepRuns] = useState<StepRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [expandedSteps, setExpandedSteps] = useState<Set<string>>(new Set());
  const unsubscribeRefs = useRef<(() => void)[]>([]);

  // Load initial run data
  const loadRun = useCallback(async () => {
    const client = getGraphQLClient();
    const data = (await client.request(GET_WORKFLOW_RUN, { id: runId })) as any;
    const r = data.workflow_runs_by_pk;
    if (r) {
      setRun(r);
      setStepRuns(r.step_runs ?? []);
    }
    setLoading(false);
  }, [runId]);

  useEffect(() => {
    loadRun();

    // Set up subscriptions for live updates
    const unsubStepRuns = subscribe(
      STEP_RUN_SUBSCRIPTION,
      { workflow_run_id: runId },
      (data: any) => {
        if (data.step_runs) setStepRuns(data.step_runs);
      },
      (err) => console.error("Step runs subscription error:", err)
    );

    const unsubWorkflowRun = subscribe(
      WORKFLOW_RUN_SUBSCRIPTION,
      { workflow_run_id: runId },
      (data: any) => {
        if (data.workflow_runs_by_pk) {
          setRun((prev) => prev ? { ...prev, ...data.workflow_runs_by_pk } : data.workflow_runs_by_pk);
        }
      },
      (err) => console.error("Workflow run subscription error:", err)
    );

    unsubscribeRefs.current = [unsubStepRuns, unsubWorkflowRun];

    return () => {
      unsubscribeRefs.current.forEach((fn) => fn?.());
    };
  }, [runId]);

  const handleApprove = async (stepRunId: string) => {
    setApprovingId(stepRunId);
    try {
      const client = getGraphQLClient();
      const data = (await client.request(APPROVE_STEP, { step_run_id: stepRunId })) as any;
      const result = data.approveStep;
      if (result.success) {
        toast.success("Step approved! Workflow resuming…");
      } else {
        toast.error(result.message);
      }
    } catch (err: any) {
      toast.error(err.message ?? "Failed to approve step");
    } finally {
      setApprovingId(null);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const runDuration = run?.completed_at
    ? Math.round((new Date(run.completed_at).getTime() - new Date(run.started_at).getTime()) / 1000)
    : null;

  return (
    <div className="page-container">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href={`/dashboard/workflows/${workflowId}`} className="btn btn-ghost btn-sm btn-icon">
          <ArrowLeft size={16} />
        </Link>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: "1.375rem" }}>
            {run?.workflow?.name ?? "Workflow"} — Run
          </h1>
          <div className="flex items-center gap-3 mt-1">
            <span className="font-mono text-xs text-muted">{runId.slice(0, 16)}…</span>
            {run && (
              <span className={`status-badge ${run.status}`}>
                <span className={`status-dot ${run.status === "running" ? "pulse" : ""}`} />
                {run.status}
              </span>
            )}
            {run?.trigger_type && (
              <span className="text-xs text-muted capitalize">{run.trigger_type} trigger</span>
            )}
          </div>
        </div>
        <button onClick={loadRun} className="btn btn-ghost btn-sm" title="Refresh">
          <RefreshCcw size={14} />
        </button>
      </div>

      {/* Run metadata */}
      {run && (
        <div className="card mb-6" style={{ padding: "1rem 1.25rem" }}>
          <div className="flex items-center gap-8 flex-wrap">
            <div>
              <div className="text-xs text-secondary uppercase letter-wide mb-0.5">Started</div>
              <div className="text-sm font-medium">{format(new Date(run.started_at), "MMM d, HH:mm:ss")}</div>
            </div>
            {run.completed_at && (
              <div>
                <div className="text-xs text-secondary uppercase letter-wide mb-0.5">Completed</div>
                <div className="text-sm font-medium">{format(new Date(run.completed_at), "HH:mm:ss")}</div>
              </div>
            )}
            {runDuration !== null && (
              <div>
                <div className="text-xs text-secondary uppercase letter-wide mb-0.5">Duration</div>
                <div className="text-sm font-medium">{runDuration}s</div>
              </div>
            )}
            <div>
              <div className="text-xs text-secondary uppercase letter-wide mb-0.5">Progress</div>
              <div className="text-sm font-medium">{stepRuns.filter(s => s.status === "completed" || s.status === "skipped").length} / {stepRuns.length} steps</div>
            </div>
            {run.error && (
              <div style={{ color: "var(--rose)" }}>
                <div className="text-xs uppercase letter-wide mb-0.5">Error</div>
                <div className="text-sm">{run.error}</div>
              </div>
            )}
          </div>

          {/* Progress bar */}
          <div style={{ marginTop: "1rem" }}>
            <div className="quota-bar" style={{ height: 4 }}>
              <div
                className="quota-bar-fill"
                style={{
                  width: `${stepRuns.length > 0 ? (stepRuns.filter(s => ["completed", "skipped"].includes(s.status)).length / stepRuns.length) * 100 : 0}%`,
                  background: run.status === "failed" ? "var(--rose)" : run.status === "paused" ? "var(--amber)" : "linear-gradient(90deg, var(--violet), var(--emerald))"
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Paused — waiting for approval notice */}
      {run?.status === "paused" && (
        <div className="approval-gate-card mb-6">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={18} style={{ color: "var(--amber)" }} />
            <span style={{ fontWeight: 700, color: "var(--amber)" }}>Workflow Paused — Awaiting Approval</span>
          </div>
          <p className="text-sm text-secondary">
            This workflow has reached an <strong>approval gate</strong>. A user with <strong>owner</strong> or <strong>editor</strong> role must approve before execution continues.
          </p>
        </div>
      )}

      {/* Step runs timeline */}
      {loading ? (
        <div className="flex items-center gap-3" style={{ padding: "3rem", justifyContent: "center" }}>
          <div className="spinner" />
          <span className="text-secondary">Loading run details…</span>
        </div>
      ) : (
        <div className="card">
          <h3 className="mb-4" style={{ fontSize: "1rem" }}>
            Live Step Progress
            {run?.status === "running" && (
              <span style={{ marginLeft: "0.75rem", fontSize: "0.75rem", color: "var(--status-running)", fontWeight: 500 }}>
                ● Streaming live
              </span>
            )}
          </h3>

          <div className="step-timeline">
            {stepRuns.map((stepRun, idx) => {
              const isExpanded = expandedSteps.has(stepRun.id);
              const isApprovalGate = stepRun.workflow_step?.type === "approval_gate";
              const canApprove = currentRole === "owner" || currentRole === "editor";

              return (
                <div key={stepRun.id} className="step-timeline-item animate-fade-in">
                  <div className="step-timeline-connector">
                    <div className={`step-timeline-dot ${stepRun.status}`}>
                      {STATUS_ICONS[stepRun.status] ?? idx + 1}
                    </div>
                    {idx < stepRuns.length - 1 && (
                      <div className="step-timeline-line" style={{
                        background: ["completed", "skipped"].includes(stepRun.status)
                          ? "var(--status-completed)" : "var(--border-subtle)"
                      }} />
                    )}
                  </div>

                  <div className="step-timeline-content">
                    {/* Approval gate special card */}
                    {isApprovalGate && stepRun.status === "awaiting_approval" ? (
                      <div className="approval-gate-card">
                        <div className="flex items-center justify-between flex-wrap gap-3">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <ShieldCheck size={16} style={{ color: "var(--amber)" }} />
                              <span style={{ fontWeight: 700 }}>{stepRun.workflow_step?.name}</span>
                              <span className={`step-type-badge step-approval_gate`}>Approval Gate</span>
                            </div>
                            <p className="text-sm text-secondary">Waiting for manual approval to continue execution</p>
                          </div>
                          {canApprove && (
                            <button
                              onClick={() => handleApprove(stepRun.id)}
                              disabled={approvingId === stepRun.id}
                              className="btn btn-success"
                              id={`approve-step-${stepRun.id}`}
                            >
                              {approvingId === stepRun.id
                                ? <><Loader2 size={14} style={{ animation: "spin 0.7s linear infinite" }} /> Approving…</>
                                : <><CheckCircle2 size={14} /> Approve & Continue</>
                              }
                            </button>
                          )}
                          {!canApprove && (
                            <span className="text-sm text-muted">Only owner/editor can approve</span>
                          )}
                        </div>
                        {stepRun.approved_by && (
                          <div className="text-xs text-secondary mt-2">
                            ✓ Approved at {stepRun.approved_at ? format(new Date(stepRun.approved_at), "HH:mm:ss") : ""}
                          </div>
                        )}
                      </div>
                    ) : (
                      // Normal step card
                      <div style={{
                        background: "var(--bg-elevated)",
                        border: `1px solid ${stepRun.status === "running" ? "rgba(14,165,233,0.3)" : stepRun.status === "failed" ? "rgba(244,63,94,0.2)" : "var(--border-subtle)"}`,
                        borderRadius: "var(--radius-md)",
                        padding: "0.875rem",
                        transition: "all 0.3s",
                      }}>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                              {stepRun.workflow_step?.name}
                            </span>
                            {stepRun.workflow_step?.type && (
                              <span className={`step-type-badge step-${stepRun.workflow_step.type}`}>
                                {STEP_TYPE_LABELS[stepRun.workflow_step.type] ?? stepRun.workflow_step.type}
                              </span>
                            )}
                            <span className={`status-badge ${stepRun.status}`} style={{ fontSize: "0.65rem" }}>
                              <span className={`status-dot ${stepRun.status === "running" ? "pulse" : ""}`} />
                              {stepRun.status}
                            </span>
                            {stepRun.attempt_count > 1 && (
                              <span className="text-xs text-muted">({stepRun.attempt_count} attempts)</span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {stepRun.started_at && (
                              <span className="text-xs text-muted font-mono">{format(new Date(stepRun.started_at), "HH:mm:ss")}</span>
                            )}
                            {(stepRun.output || stepRun.error) && (
                              <button onClick={() => toggleExpand(stepRun.id)} className="btn btn-ghost btn-sm btn-icon">
                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                              </button>
                            )}
                          </div>
                        </div>

                        {stepRun.error && (
                          <div style={{ marginTop: "0.5rem", color: "var(--rose)", fontSize: "0.8rem" }}>
                            ✗ {stepRun.error}
                          </div>
                        )}

                        {isExpanded && (
                          <div style={{ marginTop: "0.875rem" }}>
                            {stepRun.output && (
                              <div>
                                <div className="text-xs text-secondary uppercase letter-wide mb-1">Output</div>
                                <pre style={{ fontSize: "0.75rem", maxHeight: 200, overflow: "auto" }}>
                                  {typeof stepRun.output === "string"
                                    ? stepRun.output
                                    : JSON.stringify(stepRun.output, null, 2)}
                                </pre>
                              </div>
                            )}
                            {stepRun.input && (
                              <div style={{ marginTop: "0.5rem" }}>
                                <div className="text-xs text-secondary uppercase letter-wide mb-1">Input</div>
                                <pre style={{ fontSize: "0.75rem", maxHeight: 120, overflow: "auto" }}>
                                  {JSON.stringify(stepRun.input, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {stepRuns.length === 0 && !loading && (
              <p className="text-secondary text-sm">No step runs found for this workflow run.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
