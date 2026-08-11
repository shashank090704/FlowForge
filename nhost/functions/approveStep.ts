// ============================================================
// approveStep — Hasura Action Handler
// POST /functions/approveStep
//
// Approves a paused approval_gate step.
// Layer 2 gate: checks approver's role in the workflow's org
// before resuming the run. Cannot be a DB permission because
// it's a mid-execution decision.
// ============================================================

import type { Request, Response } from "express";
import {
  getAdminClient,
  getUserIdFromSession,
  verifyOrgMembership,
  updateStepRun,
  updateWorkflowRun,
} from "./_helpers";
import { executeContinueRun } from "./_runEngine";

export default async function handler(req: Request, res: Response) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { input, session_variables } = req.body;
  const { step_run_id } = input;

  try {
    const client = getAdminClient();
    const userId = getUserIdFromSession(session_variables);

    // Load step_run and trace back to org
    const stepData = (await client.request(
      `query GetStepRun($id: uuid!) {
        step_runs_by_pk(id: $id) {
          id status step_order
          workflow_run {
            id status current_step_index
            workflow {
              id org_id
              workflow_steps(order_by: { step_order: asc }) {
                id step_order name type config
              }
            }
          }
        }
      }`,
      { id: step_run_id }
    )) as any;

    const stepRun = stepData.step_runs_by_pk;
    if (!stepRun) {
      return res.status(404).json({ message: "Step run not found" });
    }

    if (stepRun.status !== "awaiting_approval") {
      return res.status(400).json({
        message: `Step is not awaiting approval. Current status: ${stepRun.status}`,
      });
    }

    const workflowRun = stepRun.workflow_run;
    if (workflowRun.status !== "paused") {
      return res.status(400).json({
        message: `Workflow run is not paused. Current status: ${workflowRun.status}`,
      });
    }

    const orgId = workflowRun.workflow.org_id;

    // ── Layer 2: Only owner or editor can approve ─────────────
    await verifyOrgMembership(client, userId, orgId, ["owner", "editor"]);

    // Mark step as approved and completed
    await updateStepRun(client, step_run_id, {
      status: "completed",
      approved_by: userId,
      approved_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
    });

    // Resume the workflow run
    await updateWorkflowRun(client, workflowRun.id, {
      status: "running",
    });

    // Continue executing remaining steps after the approval gate
    const workflow = workflowRun.workflow;
    const remainingSteps = workflow.workflow_steps.filter(
      (s: any) => s.step_order > stepRun.step_order
    );

    if (remainingSteps.length === 0) {
      // No more steps — mark as completed
      await updateWorkflowRun(client, workflowRun.id, {
        status: "completed",
        completed_at: new Date().toISOString(),
      });
    } else {
      // Continue execution in background (non-blocking response)
      setImmediate(async () => {
        try {
          await executeContinueRun(
            client,
            workflowRun.id,
            workflow,
            remainingSteps,
            userId,
            orgId
          );
        } catch (err) {
          console.error("Error continuing run after approval:", err);
        }
      });
    }

    return res.json({ success: true, message: "Step approved and workflow resumed" });
  } catch (err: any) {
    console.error("approveStep error:", err);
    const status = err.message?.startsWith("FORBIDDEN") ? 403 : 500;
    return res.status(status).json({ message: err.message });
  }
}
