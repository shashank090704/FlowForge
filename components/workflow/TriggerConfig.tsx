"use client";

import type { WorkflowTrigger, TriggerType, OrgRole } from "@/lib/types";
import { Plus, Trash2, AlertTriangle } from "lucide-react";

interface TriggerConfigProps {
  triggers: Omit<WorkflowTrigger, "id" | "workflow_id" | "created_at">[];
  onTriggersChange: (triggers: Omit<WorkflowTrigger, "id" | "workflow_id" | "created_at">[]) => void;
  orgRole: OrgRole | null;
}

const TRIGGER_OPTIONS: { type: TriggerType; label: string; description: string; ownerOnly?: boolean }[] = [
  { type: "manual", label: "▶️ Manual", description: "Start by clicking Run" },
  { type: "webhook", label: "🌐 Webhook", description: "Start via HTTP POST with a secret token", ownerOnly: true },
  { type: "scheduled", label: "⏰ Scheduled", description: "Start on a cron schedule", ownerOnly: true },
  { type: "db_event", label: "🗄️ DB Event", description: "Start when a row is inserted into watched_events", ownerOnly: true },
];

export function TriggerConfig({ triggers, onTriggersChange, orgRole }: TriggerConfigProps) {
  const addTrigger = (type: TriggerType) => {
    const defaultConfigs: Record<TriggerType, any> = {
      manual: {},
      webhook: {},
      scheduled: { cron_expression: "*/5 * * * *" },
      db_event: { table: "watched_events", operation: "INSERT" },
    };
    onTriggersChange([...triggers, { trigger_type: type, config: defaultConfigs[type], is_active: true }]);
  };

  const removeTrigger = (idx: number) => {
    onTriggersChange(triggers.filter((_, i) => i !== idx));
  };

  const updateTrigger = (idx: number, updates: Partial<Omit<WorkflowTrigger, "id" | "workflow_id" | "created_at">>) => {
    const updated = [...triggers];
    updated[idx] = { ...updated[idx], ...updates };
    onTriggersChange(updated);
  };

  const existingTypes = new Set(triggers.map((t) => t.trigger_type));

  return (
    <div>
      {/* Current triggers */}
      {triggers.map((trigger, idx) => (
        <div key={idx} style={{
          background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)",
          borderRadius: "var(--radius-md)", padding: "0.875rem", marginBottom: "0.75rem"
        }}>
          <div className="flex items-center justify-between mb-3">
            <div style={{ fontWeight: 600, fontSize: "0.875rem", textTransform: "capitalize" }}>
              {TRIGGER_OPTIONS.find(t => t.type === trigger.trigger_type)?.label ?? trigger.trigger_type}
            </div>
            <div className="flex items-center gap-2">
              <label style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.8rem", color: "var(--text-secondary)", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={trigger.is_active}
                  onChange={(e) => updateTrigger(idx, { is_active: e.target.checked })}
                  style={{ accentColor: "var(--violet)" }}
                />
                Active
              </label>
              <button onClick={() => removeTrigger(idx)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--rose)", padding: "0.2rem" }}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          {/* Trigger-specific config */}
          {trigger.trigger_type === "scheduled" && (
            <div className="form-group">
              <label className="form-label">Cron Expression</label>
              <input
                className="input font-mono"
                value={trigger.config.cron_expression ?? ""}
                onChange={(e) => updateTrigger(idx, { config: { ...trigger.config, cron_expression: e.target.value } })}
                placeholder="*/5 * * * *"
              />
              <p className="text-xs text-muted mt-1">Standard 5-field cron expression (UTC)</p>
            </div>
          )}
          {trigger.trigger_type === "webhook" && (
            <div style={{ background: "rgba(6,182,212,0.05)", border: "1px solid rgba(6,182,212,0.15)", borderRadius: "var(--radius-sm)", padding: "0.6rem 0.75rem" }}>
              <p className="text-xs" style={{ color: "var(--cyan)" }}>
                After saving, a unique token will be generated. POST to your nhost functions URL with <code>?token=YOUR_TOKEN</code> to trigger this workflow.
              </p>
            </div>
          )}
          {trigger.trigger_type === "db_event" && (
            <div style={{ background: "rgba(16,185,129,0.05)", border: "1px solid rgba(16,185,129,0.15)", borderRadius: "var(--radius-sm)", padding: "0.6rem 0.75rem" }}>
              <p className="text-xs" style={{ color: "var(--emerald)" }}>
                This trigger fires when a row is inserted into the <code>watched_events</code> table via a Hasura Event Trigger.
              </p>
            </div>
          )}
        </div>
      ))}

      {/* Add trigger */}
      <div>
        <p className="text-xs text-secondary mb-2">Add trigger:</p>
        <div className="flex flex-wrap gap-2">
          {TRIGGER_OPTIONS.map(({ type, label, ownerOnly }) => {
            const alreadyAdded = existingTypes.has(type);
            const isDisabled = alreadyAdded || (ownerOnly && orgRole !== "owner");
            return (
              <button
                key={type}
                onClick={() => !isDisabled && addTrigger(type)}
                disabled={isDisabled}
                className="btn btn-ghost btn-sm"
                style={{ opacity: isDisabled ? 0.5 : 1, cursor: isDisabled ? "not-allowed" : "pointer", fontSize: "0.8rem" }}
                title={alreadyAdded ? "Already added" : ownerOnly && orgRole !== "owner" ? "Owner only" : undefined}
              >
                {ownerOnly && orgRole !== "owner" && <AlertTriangle size={11} />}
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
