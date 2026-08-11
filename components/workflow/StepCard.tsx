"use client";

import { useState } from "react";
import type { WorkflowStep, StepType, OrgRole } from "@/lib/types";
import { Trash2, ChevronDown, ChevronUp } from "lucide-react";

const STEP_LABELS: Record<StepType, string> = {
  llm_call: "🤖 LLM Call",
  http_request: "🌐 HTTP Request",
  db_write: "🗄️ DB Write",
  notify: "🔔 Notify",
  conditional_branch: "🔀 Conditional Branch",
  approval_gate: "🔐 Approval Gate",
};

interface StepCardProps {
  step: Omit<WorkflowStep, "id" | "workflow_id" | "created_at">;
  index: number;
  orgRole: OrgRole | null;
  onUpdate: (updates: Partial<Omit<WorkflowStep, "id" | "workflow_id" | "created_at">>) => void;
  onRemove: () => void;
}

export function StepCard({ step, index, orgRole, onUpdate, onRemove }: StepCardProps) {
  const [expanded, setExpanded] = useState(true);

  const updateConfig = (key: string, value: any) => {
    onUpdate({ config: { ...step.config, [key]: value } });
  };

  return (
    <div style={{
      background: "var(--bg-elevated)",
      border: "1px solid var(--border-subtle)",
      borderRadius: "var(--radius-md)",
      overflow: "hidden",
      transition: "border-color 0.2s"
    }}>
      {/* Step header */}
      <div
        style={{
          display: "flex", alignItems: "center", gap: "0.75rem",
          padding: "0.75rem 0.875rem",
          borderBottom: expanded ? "1px solid var(--border-subtle)" : "none",
          cursor: "pointer"
        }}
        onClick={() => setExpanded((v) => !v)}
      >
        <div style={{
          width: 24, height: 24, borderRadius: "var(--radius-sm)",
          background: "var(--bg-card)", border: "1px solid var(--border-default)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "0.65rem", fontWeight: 700, color: "var(--text-muted)", flexShrink: 0
        }}>
          {index + 1}
        </div>
        <span className={`step-type-badge step-${step.type}`}>{STEP_LABELS[step.type]}</span>
        <input
          value={step.name}
          onChange={(e) => { e.stopPropagation(); onUpdate({ name: e.target.value }); }}
          onClick={(e) => e.stopPropagation()}
          style={{
            flex: 1, background: "none", border: "none", outline: "none",
            color: "var(--text-primary)", fontWeight: 600, fontSize: "0.875rem",
            fontFamily: "inherit", cursor: "text"
          }}
        />
        <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
          {expanded ? <ChevronUp size={14} style={{ color: "var(--text-muted)" }} /> : <ChevronDown size={14} style={{ color: "var(--text-muted)" }} />}
          <button
            onClick={(e) => { e.stopPropagation(); onRemove(); }}
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--rose)", padding: "0.25rem", borderRadius: "var(--radius-sm)" }}
            title="Remove step"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Step config */}
      {expanded && (
        <div style={{ padding: "0.875rem" }}>
          <StepConfigFields step={step} updateConfig={updateConfig} orgRole={orgRole} />
        </div>
      )}
    </div>
  );
}

function StepConfigFields({ step, updateConfig, orgRole }: {
  step: Omit<WorkflowStep, "id" | "workflow_id" | "created_at">;
  updateConfig: (key: string, value: any) => void;
  orgRole: OrgRole | null;
}) {
  switch (step.type) {
    case "llm_call":
      return (
        <div className="flex flex-col gap-3">
          <div className="form-group">
            <label className="form-label">Model</label>
            <select className="select" value={step.config.model ?? "gemini-1.5-flash"} onChange={(e) => updateConfig("model", e.target.value)}>
              <option value="gemini-1.5-flash">gemini-1.5-flash (fast)</option>
              <option value="gemini-1.5-pro">gemini-1.5-pro (powerful)</option>
              <option value="gemini-2.0-flash">gemini-2.0-flash</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Prompt Template</label>
            <textarea
              className="textarea"
              rows={4}
              placeholder="Analyze the following: {{text}}"
              value={step.config.prompt_template ?? ""}
              onChange={(e) => updateConfig("prompt_template", e.target.value)}
            />
            <p className="text-xs text-muted mt-1">Use {"{{field_name}}"} to reference previous step output fields</p>
          </div>
        </div>
      );

    case "http_request":
      return (
        <div className="flex flex-col gap-3">
          <div className="form-group">
            <label className="form-label">Method</label>
            <select className="select" value={step.config.method ?? "GET"} onChange={(e) => updateConfig("method", e.target.value)}>
              {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">URL</label>
            <input className="input font-mono" value={step.config.url ?? ""} onChange={(e) => updateConfig("url", e.target.value)} placeholder="https://api.example.com/endpoint" />
          </div>
          <div className="form-group">
            <label className="form-label">Headers (JSON)</label>
            <textarea className="textarea font-mono" rows={2} value={JSON.stringify(step.config.headers ?? {}, null, 2)} onChange={(e) => { try { updateConfig("headers", JSON.parse(e.target.value)); } catch {} }} />
          </div>
          <div className="form-group">
            <label className="form-label">Body (JSON, for POST/PUT)</label>
            <textarea className="textarea font-mono" rows={3} placeholder='{"key": "{{value}}"}' value={JSON.stringify(step.config.body ?? {}, null, 2)} onChange={(e) => { try { updateConfig("body", JSON.parse(e.target.value)); } catch {} }} />
          </div>
        </div>
      );

    case "db_write":
      return (
        <div className="flex flex-col gap-3">
          <div style={{ background: "rgba(16,185,129,0.05)", border: "1px solid rgba(16,185,129,0.2)", borderRadius: "var(--radius-md)", padding: "0.75rem" }}>
            <p className="text-xs" style={{ color: "var(--emerald)" }}>⚠️ Owner-only step. Inserts data into the <code>watched_events</code> table.</p>
          </div>
          <div className="form-group">
            <label className="form-label">Source Label</label>
            <input className="input" value={step.config.source ?? ""} onChange={(e) => updateConfig("source", e.target.value)} placeholder="e.g. workflow_result" />
          </div>
        </div>
      );

    case "notify":
      return (
        <div className="flex flex-col gap-3">
          <div style={{ background: "rgba(245,158,11,0.05)", border: "1px solid rgba(245,158,11,0.2)", borderRadius: "var(--radius-md)", padding: "0.75rem" }}>
            <p className="text-xs" style={{ color: "var(--amber)" }}>⚠️ Owner-only step. Sends Slack and/or email notifications.</p>
          </div>
          <div className="form-group">
            <label className="form-label">Slack Webhook URL</label>
            <input className="input" value={step.config.slack_webhook_url ?? ""} onChange={(e) => updateConfig("slack_webhook_url", e.target.value)} placeholder="https://hooks.slack.com/services/..." />
          </div>
          <div className="form-group">
            <label className="form-label">Email To</label>
            <input className="input" type="email" value={step.config.email_to ?? ""} onChange={(e) => updateConfig("email_to", e.target.value)} placeholder="team@company.com" />
          </div>
          <div className="form-group">
            <label className="form-label">Message Template</label>
            <textarea className="textarea" rows={2} value={step.config.message ?? ""} onChange={(e) => updateConfig("message", e.target.value)} placeholder="Result: {{text}}" />
          </div>
        </div>
      );

    case "conditional_branch":
      return (
        <div className="flex flex-col gap-3">
          <div className="form-group">
            <label className="form-label">Check Field (from previous output)</label>
            <input className="input font-mono" value={step.config.condition_field ?? ""} onChange={(e) => updateConfig("condition_field", e.target.value)} placeholder="e.g. text" />
          </div>
          <div className="flex gap-3">
            <div className="form-group flex-1">
              <label className="form-label">Operator</label>
              <select className="select" value={step.config.condition_operator ?? "equals"} onChange={(e) => updateConfig("condition_operator", e.target.value)}>
                <option value="equals">Equals</option>
                <option value="contains">Contains</option>
                <option value="greater_than">Greater than</option>
                <option value="less_than">Less than</option>
                <option value="exists">Exists</option>
              </select>
            </div>
            <div className="form-group flex-1">
              <label className="form-label">Value</label>
              <input className="input" value={step.config.condition_value ?? ""} onChange={(e) => updateConfig("condition_value", e.target.value)} placeholder="expected value" />
            </div>
          </div>
          <p className="text-xs text-muted">If condition is TRUE, execution continues normally. If FALSE, subsequent steps are skipped until a matching branch label.</p>
        </div>
      );

    case "approval_gate":
      return (
        <div className="flex flex-col gap-3">
          <div style={{ background: "rgba(244,63,94,0.05)", border: "1px solid rgba(244,63,94,0.2)", borderRadius: "var(--radius-md)", padding: "0.75rem" }}>
            <p className="text-xs" style={{ color: "var(--rose)" }}>🔐 Execution pauses here until an owner or editor approves via the run view or <code>approveStep</code> mutation.</p>
          </div>
          <div className="form-group">
            <label className="form-label">Approval Message</label>
            <textarea className="textarea" rows={2} value={step.config.message ?? ""} onChange={(e) => updateConfig("message", e.target.value)} placeholder="Please review and approve to continue" />
          </div>
        </div>
      );

    default:
      return <p className="text-secondary text-sm">No configuration needed.</p>;
  }
}
