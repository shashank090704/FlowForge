"use client";

import { useState } from "react";
import {
  DndContext, DragEndEvent, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors
} from "@dnd-kit/core";
import {
  SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable, arrayMove
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { WorkflowStep, WorkflowTrigger, StepType, TriggerType, OrgRole } from "@/lib/types";
import { StepCard } from "./StepCard";
import { TriggerConfig } from "./TriggerConfig";
import { Plus, GripVertical, Layers, Zap, AlertTriangle } from "lucide-react";
import toast from "react-hot-toast";

interface WorkflowBuilderProps {
  steps: Omit<WorkflowStep, "id" | "workflow_id" | "created_at">[];
  triggers: Omit<WorkflowTrigger, "id" | "workflow_id" | "created_at">[];
  onStepsChange: (steps: Omit<WorkflowStep, "id" | "workflow_id" | "created_at">[]) => void;
  onTriggersChange: (triggers: Omit<WorkflowTrigger, "id" | "workflow_id" | "created_at">[]) => void;
  orgRole: OrgRole | null;
}

const STEP_OPTIONS: { type: StepType; label: string; description: string; ownerOnly?: boolean }[] = [
  { type: "llm_call", label: "🤖 LLM Call", description: "Call Google Gemini with a prompt" },
  { type: "http_request", label: "🌐 HTTP Request", description: "Call any external HTTP endpoint" },
  { type: "conditional_branch", label: "🔀 Conditional Branch", description: "Route based on previous output" },
  { type: "approval_gate", label: "🔐 Approval Gate", description: "Pause for manual approval" },
  { type: "db_write", label: "🗄️ DB Write", description: "Write data to the database", ownerOnly: true },
  { type: "notify", label: "🔔 Notify", description: "Send Slack/email notification", ownerOnly: true },
];

export function WorkflowBuilder({ steps, triggers, onStepsChange, onTriggersChange, orgRole }: WorkflowBuilderProps) {
  const [addingStep, setAddingStep] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIdx = steps.findIndex((_, i) => `step-${i}` === active.id);
      const newIdx = steps.findIndex((_, i) => `step-${i}` === over.id);
      const reordered = arrayMove(steps, oldIdx, newIdx).map((s, i) => ({ ...s, step_order: i + 1 }));
      onStepsChange(reordered);
    }
  };

  const addStep = (type: StepType) => {
    const defaultNames: Record<StepType, string> = {
      llm_call: "AI Analysis",
      http_request: "External API Call",
      db_write: "Save to Database",
      notify: "Send Notification",
      conditional_branch: "Check Condition",
      approval_gate: "Approval Required",
    };
    const defaultConfigs: Record<StepType, any> = {
      llm_call: { model: "gemini-1.5-flash", prompt_template: "Analyze the following: {{text}}" },
      http_request: { url: "https://api.example.com/endpoint", method: "GET", headers: {} },
      db_write: { source: "workflow_step", payload: {} },
      notify: { slack_webhook_url: "", email_to: "", message: "Workflow notification: {{text}}" },
      conditional_branch: { condition_field: "condition_result", condition_operator: "equals", condition_value: "true" },
      approval_gate: { message: "Please review and approve this step" },
    };
    const newStep = {
      step_order: steps.length + 1,
      name: defaultNames[type],
      type,
      config: defaultConfigs[type],
    };
    onStepsChange([...steps, newStep]);
    setAddingStep(false);
    toast.success(`Added ${type.replace("_", " ")} step`);
  };

  const updateStep = (index: number, updates: Partial<Omit<WorkflowStep, "id" | "workflow_id" | "created_at">>) => {
    const updated = [...steps];
    updated[index] = { ...updated[index], ...updates };
    onStepsChange(updated);
  };

  const removeStep = (index: number) => {
    const updated = steps.filter((_, i) => i !== index).map((s, i) => ({ ...s, step_order: i + 1 }));
    onStepsChange(updated);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Steps Section */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Layers size={18} style={{ color: "var(--violet-light)" }} />
            <h3 style={{ fontSize: "1rem" }}>Steps</h3>
            <span style={{ background: "rgba(124,58,237,0.15)", color: "var(--violet-light)", padding: "0.1rem 0.5rem", borderRadius: "var(--radius-full)", fontSize: "0.72rem", fontWeight: 700 }}>
              {steps.length}
            </span>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={() => setAddingStep((v) => !v)}>
            <Plus size={14} />
            Add Step
          </button>
        </div>

        {/* Step picker */}
        {addingStep && (
          <div style={{
            background: "var(--bg-elevated)", border: "1px solid var(--border-default)",
            borderRadius: "var(--radius-lg)", padding: "1rem", marginBottom: "1rem"
          }}>
            <p className="text-sm text-secondary mb-3">Choose a step type:</p>
            <div className="grid-2 gap-2">
              {STEP_OPTIONS.map(({ type, label, description, ownerOnly }) => {
                const isDisabled = ownerOnly && orgRole !== "owner";
                return (
                  <button
                    key={type}
                    onClick={() => !isDisabled && addStep(type)}
                    disabled={isDisabled}
                    style={{
                      background: isDisabled ? "rgba(85,85,112,0.08)" : "var(--bg-card)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: "var(--radius-md)",
                      padding: "0.875rem",
                      textAlign: "left",
                      cursor: isDisabled ? "not-allowed" : "pointer",
                      opacity: isDisabled ? 0.5 : 1,
                      transition: "all 0.15s",
                      fontFamily: "inherit"
                    }}
                    onMouseEnter={(e) => { if (!isDisabled) (e.currentTarget as HTMLElement).style.borderColor = "var(--violet)"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--border-subtle)"; }}
                  >
                    <div style={{ fontWeight: 600, fontSize: "0.875rem", color: "var(--text-primary)" }}>{label}</div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.2rem" }}>{description}</div>
                    {ownerOnly && <div style={{ fontSize: "0.65rem", color: "var(--amber)", marginTop: "0.2rem", display: "flex", alignItems: "center", gap: 4 }}><AlertTriangle size={10} /> Owner only</div>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Draggable step list */}
        {steps.length === 0 ? (
          <div style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
            <Layers size={28} style={{ opacity: 0.3, marginBottom: "0.5rem" }} />
            <p className="text-sm">No steps yet. Add your first step above.</p>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={steps.map((_, i) => `step-${i}`)} strategy={verticalListSortingStrategy}>
              <div className="flex flex-col gap-3">
                {steps.map((step, idx) => (
                  <SortableStep key={`step-${idx}`} id={`step-${idx}`}>
                    <StepCard
                      step={step}
                      index={idx}
                      orgRole={orgRole}
                      onUpdate={(updates) => updateStep(idx, updates)}
                      onRemove={() => removeStep(idx)}
                    />
                  </SortableStep>
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Triggers Section */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <Zap size={18} style={{ color: "var(--amber)" }} />
          <h3 style={{ fontSize: "1rem" }}>Triggers</h3>
        </div>
        <TriggerConfig triggers={triggers} onTriggersChange={onTriggersChange} orgRole={orgRole} />
      </div>
    </div>
  );
}

function SortableStep({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}>
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start" }}>
        <button {...attributes} {...listeners} style={{
          background: "none", border: "none", cursor: "grab", color: "var(--text-muted)",
          padding: "0.625rem 0.25rem", marginTop: 2
        }}>
          <GripVertical size={16} />
        </button>
        <div style={{ flex: 1 }}>{children}</div>
      </div>
    </div>
  );
}
