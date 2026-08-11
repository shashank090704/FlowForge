"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { getGraphQLClient, GET_WORKFLOW_DETAIL, UPDATE_WORKFLOW, DELETE_WORKFLOW_STEPS, INSERT_WORKFLOW_STEPS, DELETE_WORKFLOW_TRIGGERS, INSERT_WORKFLOW_TRIGGERS } from "@/lib/graphql";
import { useOrg } from "@/contexts/OrgContext";
import { WorkflowBuilder } from "@/components/workflow/WorkflowBuilder";
import type { Workflow, WorkflowStep, WorkflowTrigger } from "@/lib/types";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import toast from "react-hot-toast";

export default function EditWorkflowPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { currentRole } = useOrg();
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState<Omit<WorkflowStep, "id" | "workflow_id" | "created_at">[]>([]);
  const [triggers, setTriggers] = useState<Omit<WorkflowTrigger, "id" | "workflow_id" | "created_at">[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const client = getGraphQLClient();
    client.request(GET_WORKFLOW_DETAIL, { id }).then((data: any) => {
      const wf: Workflow = data.workflows_by_pk;
      if (wf) {
        setWorkflow(wf);
        setName(wf.name);
        setDescription(wf.description ?? "");
        setSteps((wf.workflow_steps ?? []).map(({ step_order, name, type, config }) => ({ step_order, name, type, config })));
        setTriggers((wf.workflow_triggers ?? []).map(({ trigger_type, config, is_active }) => ({ trigger_type, config, is_active })));
      }
    }).catch(() => toast.error("Failed to load workflow")).finally(() => setLoading(false));
  }, [id]);

  if (currentRole === "viewer") {
    return <div className="page-container"><p className="text-secondary">You don't have permission to edit workflows.</p></div>;
  }

  const handleSave = async () => {
    if (!name.trim()) { toast.error("Workflow name is required"); return; }
    setSaving(true);
    try {
      const client = getGraphQLClient();

      // Update workflow metadata
      await client.request(UPDATE_WORKFLOW, { id, set: { name: name.trim(), description: description.trim() || null } });

      // Replace steps
      await client.request(DELETE_WORKFLOW_STEPS, { workflow_id: id });
      if (steps.length > 0) {
        await client.request(INSERT_WORKFLOW_STEPS, { objects: steps.map(s => ({ ...s, workflow_id: id })) });
      }

      // Replace triggers
      await client.request(DELETE_WORKFLOW_TRIGGERS, { workflow_id: id });
      if (triggers.length > 0) {
        await client.request(INSERT_WORKFLOW_TRIGGERS, { objects: triggers.map(t => ({ ...t, workflow_id: id })) });
      }

      toast.success("Workflow saved!");
      router.push(`/dashboard/workflows/${id}`);
    } catch (err: any) {
      toast.error(err.message ?? "Failed to save workflow");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="page-container flex items-center gap-3" style={{ padding: "4rem", justifyContent: "center" }}>
      <div className="spinner" />
    </div>
  );

  return (
    <div className="page-container">
      <div className="flex items-center gap-3 mb-6">
        <Link href={`/dashboard/workflows/${id}`} className="btn btn-ghost btn-sm btn-icon"><ArrowLeft size={16} /></Link>
        <div style={{ flex: 1 }}>
          <h1>Edit Workflow</h1>
          <p className="text-secondary text-sm">{workflow?.name}</p>
        </div>
        <button onClick={handleSave} disabled={saving} className="btn btn-primary">
          {saving ? <><Loader2 size={15} style={{ animation: "spin 0.7s linear infinite" }} /> Saving…</> : <><Save size={15} /> Save Changes</>}
        </button>
      </div>

      <div className="card mb-6">
        <h3 className="mb-4" style={{ fontSize: "1rem" }}>Workflow Details</h3>
        <div className="flex flex-col gap-4">
          <div className="form-group">
            <label className="form-label" htmlFor="wf-name">Name *</label>
            <input id="wf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="wf-desc">Description</label>
            <textarea id="wf-desc" className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>
        </div>
      </div>

      <WorkflowBuilder steps={steps} triggers={triggers} onStepsChange={setSteps} onTriggersChange={setTriggers} orgRole={currentRole} />
    </div>
  );
}
