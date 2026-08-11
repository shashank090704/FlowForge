// ============================================================
// dbEventTrigger — Hasura Event Trigger Handler
// POST /functions/dbEventTrigger
//
// Called when a new row is inserted into watched_events table.
// Finds all active db_event workflow triggers and fires them.
// ============================================================

import type { Request, Response } from "express";
import { getAdminClient, checkQuota } from "./_helpers";

export default async function handler(req: Request, res: Response) {
  const eventSecret = req.headers["x-event-secret"];
  if (eventSecret !== process.env.HASURA_EVENT_SECRET) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const event = req.body;
    const newRow = event?.event?.data?.new;
    const client = getAdminClient();

    // Find all active db_event triggers
    const triggersData = (await client.request(`
      query GetDbEventTriggers {
        workflow_triggers(where: {
          trigger_type: { _eq: "db_event" },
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

    const fired: string[] = [];
    for (const trigger of triggersData.workflow_triggers) {
      const workflow = trigger.workflow;

      try {
        await checkQuota(client, workflow.org_id);

        const runResult = (await client.request(
          `mutation CreateDbEventRun($workflow_id: uuid!, $input_data: jsonb) {
            insert_workflow_runs_one(object: {
              workflow_id: $workflow_id,
              trigger_type: "db_event",
              status: "running",
              input_data: $input_data,
              current_step_index: 0
            }) { id }
          }`,
          { workflow_id: workflow.id, input_data: newRow ?? {} }
        )) as any;

        const workflowRunId = runResult.insert_workflow_runs_one.id;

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

        setImmediate(async () => {
          try {
            const { executeContinueRun } = await import("./_runEngine");
            await executeContinueRun(
              client, workflowRunId, workflow, workflow.workflow_steps,
              "db_event", workflow.org_id
            );
          } catch (err) {
            console.error("DB event run error:", err);
          }
        });

        fired.push(workflow.id);
      } catch (err) {
        console.error(`Error firing db_event trigger for workflow ${workflow.id}:`, err);
      }
    }

    return res.json({
      success: true,
      event_row: newRow?.id,
      workflows_fired: fired.length,
    });
  } catch (err: any) {
    console.error("dbEventTrigger error:", err);
    return res.status(500).json({ error: err.message });
  }
}
