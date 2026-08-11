// ============================================================
// webhookTrigger — Inbound Webhook Handler
// GET/POST /functions/webhookTrigger
//
// External systems call this URL with a secret token to trigger
// a workflow run without user authentication.
// Token is validated against webhook_tokens table.
// ============================================================

import type { Request, Response } from "express";
import { getAdminClient, checkQuota, incrementQuotaUsage } from "./_helpers";

export default async function handler(req: Request, res: Response) {
  // Extract token from query param or Authorization header
  const token =
    req.query.token as string ||
    req.headers.authorization?.replace("Bearer ", "");

  if (!token) {
    return res.status(401).json({ error: "Missing webhook token" });
  }

  try {
    const client = getAdminClient();

    // Validate token
    const tokenData = (await client.request(
      `query ValidateToken($token: String!) {
        webhook_tokens(where: { token: { _eq: $token }, is_active: { _eq: true } }) {
          id
          workflow_trigger {
            id is_active
            workflow {
              id org_id name
              workflow_steps(order_by: { step_order: asc }) {
                id step_order name type config
              }
            }
          }
        }
      }`,
      { token }
    )) as any;

    const webhookToken = tokenData.webhook_tokens[0];
    if (!webhookToken) {
      return res.status(401).json({ error: "Invalid or inactive webhook token" });
    }

    const trigger = webhookToken.workflow_trigger;
    if (!trigger.is_active) {
      return res.status(403).json({ error: "Webhook trigger is disabled" });
    }

    const workflow = trigger.workflow;
    const inputData = req.body ?? {};

    // Check quota
    await checkQuota(client, workflow.org_id);

    // Create workflow_run (no triggered_by since it's automated)
    const runResult = (await client.request(
      `mutation CreateWebhookRun($workflow_id: uuid!, $input_data: jsonb) {
        insert_workflow_runs_one(object: {
          workflow_id: $workflow_id,
          trigger_type: "webhook",
          status: "running",
          input_data: $input_data,
          current_step_index: 0
        }) { id }
      }`,
      { workflow_id: workflow.id, input_data: inputData }
    )) as any;

    const workflowRunId = runResult.insert_workflow_runs_one.id;

    // Create pending step_runs
    const stepRunInserts = workflow.workflow_steps.map((step: any) => ({
      workflow_run_id: workflowRunId,
      workflow_step_id: step.id,
      step_order: step.step_order,
      status: "pending",
    }));

    await client.request(
      `mutation CreateStepRuns($objects: [step_runs_insert_input!]!) {
        insert_step_runs(objects: $objects) { returning { id } }
      }`,
      { objects: stepRunInserts }
    );

    // Execute run asynchronously
    setImmediate(async () => {
      try {
        const { executeContinueRun } = await import("./_runEngine");
        await executeContinueRun(
          client,
          workflowRunId,
          workflow,
          workflow.workflow_steps,
          "webhook", // no user_id for automated runs
          workflow.org_id
        );
      } catch (err) {
        console.error("Webhook run execution error:", err);
      }
    });

    return res.json({
      success: true,
      workflow_run_id: workflowRunId,
      message: "Workflow started via webhook",
    });
  } catch (err: any) {
    console.error("webhookTrigger error:", err);
    return res.status(500).json({ error: err.message });
  }
}
