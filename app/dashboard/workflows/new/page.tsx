"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useOrg } from "@/contexts/OrgContext";
import { getGraphQLClient, CREATE_WORKFLOW, INSERT_WORKFLOW_STEPS, INSERT_WORKFLOW_TRIGGERS } from "@/lib/graphql";
import { WorkflowBuilder } from "@/components/workflow/WorkflowBuilder";
import type { WorkflowStep, WorkflowTrigger } from "@/lib/types";
import toast from "react-hot-toast";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import Link from "next/link";

export default function NewWorkflowPage() {
  const router = useRouter();
  const { currentOrg, currentRole } = useOrg();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState<Omit<WorkflowStep, "id" | "workflow_id" | "created_at">[]>([]);
  const [triggers, setTriggers] = useState<Omit<WorkflowTrigger, "id" | "workflow_id" | "created_at">[]>([
    { trigger_type: "manual", config: {}, is_active: true }
  ]);
  const [saving, setSaving] = useState(false);

  if (currentRole === "viewer") {
    return (
      <div className="page-container">
        <p className="text-secondary">You don't have permission to create workflows.</p>
      </div>
    );
  }

  const handleSave = async () => {
    if (!currentOrg) return;
    if (!name.trim()) { toast.error("Workflow name is required"); return; }
    if (steps.length === 0) { toast.error("Add at least one step"); return; }

    setSaving(true);
    try {
      const client = getGraphQLClient();

      // Create workflow
      const wfResult = (await client.request(CREATE_WORKFLOW, {
        object: { org_id: currentOrg.id, name: name.trim(), description: description.trim() || null }
      })) as any;
      const wfId = wfResult.insert_workflows_one.id;

      // Insert steps
      if (steps.length > 0) {
        await client.request(INSERT_WORKFLOW_STEPS, {
          objects: steps.map((s) => ({ ...s, workflow_id: wfId }))
        });
      }

      // Insert triggers
      if (triggers.length > 0) {
        await client.request(INSERT_WORKFLOW_TRIGGERS, {
          objects: triggers.map((t) => ({ ...t, workflow_id: wfId }))
        });
      }

      toast.success("Workflow created!");
      router.push(`/dashboard/workflows/${wfId}`);
    } catch (err: any) {
      toast.error(err.message ?? "Failed to create workflow");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/dashboard/workflows" className="btn btn-ghost btn-sm btn-icon">
          <ArrowLeft size={16} />
        </Link>
        <div style={{ flex: 1 }}>
          <h1>New Workflow</h1>
          <p className="text-secondary text-sm">Build your AI agent workflow</p>
        </div>
        <button onClick={handleSave} disabled={saving} className="btn btn-primary">
          {saving ? <><Loader2 size={15} style={{ animation: "spin 0.7s linear infinite" }} /> Saving…</> : <><Save size={15} /> Save Workflow</>}
        </button>
      </div>

      {/* Basic info */}
      <div className="card mb-6">
        <h3 className="mb-4" style={{ fontSize: "1rem" }}>Workflow Details</h3>
        <div className="flex flex-col gap-4">
          <div className="form-group">
            <label className="form-label" htmlFor="wf-name">Name *</label>
            <input id="wf-name" className="input" placeholder="e.g. Customer Feedback Analyzer" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="wf-desc">Description</label>
            <textarea id="wf-desc" className="textarea" placeholder="What does this workflow do?" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
        </div>
      </div>

      {/* Workflow Builder */}
      <WorkflowBuilder
        steps={steps}
        triggers={triggers}
        onStepsChange={setSteps}
        onTriggersChange={setTriggers}
        orgRole={currentRole}
      />
    </div>
  );
}
