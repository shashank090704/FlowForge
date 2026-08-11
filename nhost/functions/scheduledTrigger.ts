// ============================================================
// scheduledTrigger — Hasura Cron Handler
// POST /functions/scheduledTrigger
//
// Called every 5 minutes by Hasura Scheduled Events.
// Finds all active scheduled workflow triggers and fires them.
// ============================================================

import type { Request, Response } from "express";
import { getAdminClient, checkQuota } from "./_helpers";

export default async function handler(req: Request, res: Response) {
  // Validate event secret
  const eventSecret = req.headers["x-event-secret"];
  if (eventSecret !== process.env.HASURA_EVENT_SECRET) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const client = getAdminClient();

    // Find all active scheduled triggers
    const triggersData = (await client.request(`
      query GetScheduledTriggers {
        workflow_triggers(where: {
          trigger_type: { _eq: "scheduled" },
          is_active: { _eq: true },
          workflow: { is_active: { _eq: true } }
        }) {
          id config
          workflow {
            id org_id name
            workflow_steps(order_by: { step_order: asc }) {
              id step_order name type config
            }
          }
        }
      }
    `)) as any;

    const triggers = triggersData.workflow_triggers;
    const now = new Date();
    const fired: string[] = [];

    for (const trigger of triggers) {
      try {
        // Simple cron check: if config has cron_expression, evaluate it
        // For demo: always fire triggers with "*/5 * * * *" or "always" config
        const shouldFire = shouldFireNow(trigger.config?.cron_expression, now);
        if (!shouldFire) continue;

        const workflow = trigger.workflow;

        // Check quota
        try {
          await checkQuota(client, workflow.org_id);
        } catch {
          console.log(`Quota exceeded for org ${workflow.org_id}, skipping`);
          continue;
        }

        // Create run
        const runResult = (await client.request(
          `mutation CreateScheduledRun($workflow_id: uuid!) {
            insert_workflow_runs_one(object: {
              workflow_id: $workflow_id,
              trigger_type: "scheduled",
              status: "running",
              current_step_index: 0
            }) { id }
          }`,
          { workflow_id: workflow.id }
        )) as any;

        const workflowRunId = runResult.insert_workflow_runs_one.id;

        // Create step runs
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

        // Run async
        setImmediate(async () => {
          try {
            const { executeContinueRun } = await import("./_runEngine");
            await executeContinueRun(
              client, workflowRunId, workflow, workflow.workflow_steps,
              "scheduled", workflow.org_id
            );
          } catch (err) {
            console.error("Scheduled run error:", err);
          }
        });

        fired.push(workflow.id);
      } catch (err) {
        console.error(`Error processing trigger ${trigger.id}:`, err);
      }
    }

    return res.json({
      success: true,
      triggers_checked: triggers.length,
      workflows_fired: fired.length,
      workflow_ids: fired,
    });
  } catch (err: any) {
    console.error("scheduledTrigger error:", err);
    return res.status(500).json({ error: err.message });
  }
}

function shouldFireNow(cronExpression: string | undefined, now: Date): boolean {
  if (!cronExpression || cronExpression === "always") return true;
  // Simple minute-based check for common expressions
  const minute = now.getMinutes();
  if (cronExpression === "*/5 * * * *") return minute % 5 === 0;
  if (cronExpression === "*/15 * * * *") return minute % 15 === 0;
  if (cronExpression === "0 * * * *") return minute === 0;
  return true; // Default: always fire
}
