// ============================================================
// triggerWorkflowRun — Hasura Action Handler
// POST /functions/triggerWorkflowRun
//
// Execution engine for the full workflow:
// - Verifies org membership (owner/editor) — Layer 1
// - Checks quota
// - Creates workflow_run
// - Executes each step in order (llm_call, http_request, db_write, notify,
//   conditional_branch, approval_gate)
// - Retries on transient failures (2 retries, exponential backoff)
// - Pauses on approval_gate
// - Increments quota on completion
// ============================================================

import type { Request, Response } from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  getAdminClient,
  getUserIdFromSession,
  verifyOrgMembership,
  checkQuota,
  incrementQuotaUsage,
  updateStepRun,
  updateWorkflowRun,
  withRetry,
  sleep,
} from "./_helpers";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

// ── Types ────────────────────────────────────────────────────

interface WorkflowStep {
  id: string;
  step_order: number;
  name: string;
  type: string;
  config: Record<string, any>;
}

interface StepRunRecord {
  id: string;
  step_order: number;
  status: string;
  output: any;
}

// ── Main Handler ─────────────────────────────────────────────

export default async function handler(req: Request, res: Response) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { input, session_variables } = req.body;
  const { workflow_id, input_data } = input;

  try {
    const client = getAdminClient();
    const userId = getUserIdFromSession(session_variables);

    // 1. Load workflow + org
    const workflowData = (await client.request(
      `query GetWorkflow($id: uuid!) {
        workflows_by_pk(id: $id) {
          id org_id name
          workflow_steps(order_by: { step_order: asc }) {
            id step_order name type config
          }
        }
      }`,
      { id: workflow_id }
    )) as any;

    const workflow = workflowData.workflows_by_pk;
    if (!workflow) {
      return res.status(404).json({ message: "Workflow not found" });
    }

    // 2. Layer 1: Verify org membership (owner or editor can trigger)
    await verifyOrgMembership(client, userId, workflow.org_id, [
      "owner",
      "editor",
    ]);

    // 3. Check quota
    await checkQuota(client, workflow.org_id);

    // 4. Create workflow_run
    const runResult = (await client.request(
      `mutation CreateRun($workflow_id: uuid!, $triggered_by: uuid!, $input_data: jsonb) {
        insert_workflow_runs_one(object: {
          workflow_id: $workflow_id,
          triggered_by: $triggered_by,
          trigger_type: "manual",
          status: "running",
          input_data: $input_data,
          current_step_index: 0
        }) { id }
      }`,
      { workflow_id, triggered_by: userId, input_data: input_data ?? {} }
    )) as any;

    const workflowRunId = runResult.insert_workflow_runs_one.id;

    // 5. Create pending step_runs for all steps
    const stepRunInserts = workflow.workflow_steps.map((step: WorkflowStep) => ({
      workflow_run_id: workflowRunId,
      workflow_step_id: step.id,
      step_order: step.step_order,
      status: "pending",
    }));

    const stepRunsResult = (await client.request(
      `mutation CreateStepRuns($objects: [step_runs_insert_input!]!) {
        insert_step_runs(objects: $objects) {
          returning { id step_order }
        }
      }`,
      { objects: stepRunInserts }
    )) as any;

    const stepRuns: StepRunRecord[] = stepRunsResult.insert_step_runs.returning;
    const stepRunMap = new Map(stepRuns.map((sr) => [sr.step_order, sr]));

    // 6. Execute steps in order
    let previousOutput: any = input_data ?? {};
    let shouldSkip = false;
    let skipCondition: any = null;

    for (const step of workflow.workflow_steps) {
      const stepRun = stepRunMap.get(step.step_order);
      if (!stepRun) continue;

      // Handle conditional_branch skip logic
      if (shouldSkip) {
        if (skipCondition && step.config?.branch === skipCondition) {
          shouldSkip = false; // Resume at the correct branch
        } else {
          await updateStepRun(client, stepRun.id, {
            status: "skipped",
            started_at: new Date().toISOString(),
            completed_at: new Date().toISOString(),
          });
          continue;
        }
      }

      // Update current step index
      await updateWorkflowRun(client, workflowRunId, {
        current_step_index: step.step_order,
      });

      // Mark step as running
      await updateStepRun(client, stepRun.id, {
        status: "running",
        started_at: new Date().toISOString(),
        input: previousOutput,
        attempt_count: 0,
      });

      try {
        let stepOutput: any;

        switch (step.type) {
          case "llm_call":
            stepOutput = await executeLlmCall(step.config, previousOutput, stepRun.id, client);
            break;

          case "http_request":
            stepOutput = await executeHttpRequest(step.config, previousOutput, stepRun.id, client);
            break;

          case "db_write":
            // Layer 2: Only owners can execute db_write steps
            await verifyOrgMembership(client, userId, workflow.org_id, ["owner"]);
            stepOutput = await executeDbWrite(client, step.config, previousOutput);
            break;

          case "notify":
            // Layer 2: Only owners can execute notify steps
            await verifyOrgMembership(client, userId, workflow.org_id, ["owner"]);
            stepOutput = await executeNotify(step.config, previousOutput);
            break;

          case "conditional_branch":
            const branchResult = executeConditionalBranch(step.config, previousOutput);
            stepOutput = branchResult.output;
            if (!branchResult.matched) {
              shouldSkip = true;
              skipCondition = branchResult.skipTo;
            }
            break;

          case "approval_gate":
            // Pause: set step to awaiting_approval, run to paused
            await updateStepRun(client, stepRun.id, {
              status: "awaiting_approval",
              input: previousOutput,
            });
            await updateWorkflowRun(client, workflowRunId, {
              status: "paused",
              current_step_index: step.step_order,
            });
            // Return immediately — run will resume via approveStep action
            return res.json({
              workflow_run_id: workflowRunId,
              status: "paused",
            });

          default:
            throw new Error(`Unknown step type: ${step.type}`);
        }

        // Mark step completed
        await updateStepRun(client, stepRun.id, {
          status: "completed",
          output: stepOutput,
          completed_at: new Date().toISOString(),
        });

        previousOutput = stepOutput;
      } catch (stepError: any) {
        // Mark step failed, mark run failed
        await updateStepRun(client, stepRun.id, {
          status: "failed",
          error: stepError.message,
          completed_at: new Date().toISOString(),
        });
        await updateWorkflowRun(client, workflowRunId, {
          status: "failed",
          error: `Step '${step.name}' failed: ${stepError.message}`,
          completed_at: new Date().toISOString(),
        });
        return res.status(200).json({
          workflow_run_id: workflowRunId,
          status: "failed",
        });
      }
    }

    // 7. All steps done — complete the run and increment quota
    await updateWorkflowRun(client, workflowRunId, {
      status: "completed",
      completed_at: new Date().toISOString(),
    });
    await incrementQuotaUsage(client, workflow.org_id);

    return res.json({ workflow_run_id: workflowRunId, status: "completed" });
  } catch (err: any) {
    console.error("triggerWorkflowRun error:", err);
    const status = err.message?.startsWith("FORBIDDEN")
      ? 403
      : err.message?.startsWith("QUOTA_EXCEEDED")
        ? 429
        : 500;
    return res.status(status).json({ message: err.message });
  }
}

// ── Step Executors ────────────────────────────────────────────

async function executeLlmCall(
  config: any,
  input: any,
  stepRunId: string,
  client: any
): Promise<any> {
  const prompt =
    config.prompt_template?.replace(
      /\{\{(\w+)\}\}/g,
      (_: string, key: string) => input?.[key] ?? ""
    ) ?? JSON.stringify(input);

  return withRetry(async () => {
    // Update attempt count
    const result = (await client.request(
      `query GetAttemptCount($id: uuid!) { step_runs_by_pk(id: $id) { attempt_count } }`,
      { id: stepRunId }
    )) as any;
    const attempts = (result.step_runs_by_pk?.attempt_count ?? 0) + 1;
    await client.request(
      `mutation SetAttempts($id: uuid!, $count: Int!) {
        update_step_runs_by_pk(pk_columns: {id: $id}, _set: {attempt_count: $count}) { id }
      }`,
      { id: stepRunId, count: attempts }
    );

    const model = genAI.getGenerativeModel({
      model: config.model ?? "gemini-1.5-flash",
    });
    const response = await model.generateContent(prompt);
    const text = response.response.text();

    return {
      text,
      model: config.model ?? "gemini-1.5-flash",
      prompt_used: prompt,
      tokens_used: response.response.usageMetadata?.totalTokenCount ?? 0,
    };
  }, 2, 2000);
}

async function executeHttpRequest(
  config: any,
  input: any,
  stepRunId: string,
  client: any
): Promise<any> {
  const url = config.url?.replace(
    /\{\{(\w+)\}\}/g,
    (_: string, key: string) => input?.[key] ?? ""
  ) ?? config.url;

  const method = config.method ?? "GET";
  const headers = config.headers ?? {};
  const body =
    method !== "GET" && config.body
      ? JSON.stringify(
          typeof config.body === "string"
            ? config.body
            : { ...config.body, ...input }
        )
      : undefined;

  return withRetry(async () => {
    const result = (await client.request(
      `query GetAttemptCount($id: uuid!) { step_runs_by_pk(id: $id) { attempt_count } }`,
      { id: stepRunId }
    )) as any;
    const attempts = (result.step_runs_by_pk?.attempt_count ?? 0) + 1;
    await client.request(
      `mutation SetAttempts($id: uuid!, $count: Int!) {
        update_step_runs_by_pk(pk_columns: {id: $id}, _set: {attempt_count: $count}) { id }
      }`,
      { id: stepRunId, count: attempts }
    );

    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body,
    });

    const responseText = await response.text();
    let responseData: any;
    try {
      responseData = JSON.parse(responseText);
    } catch {
      responseData = responseText;
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${responseText.slice(0, 200)}`);
    }

    return {
      status: response.status,
      data: responseData,
      url,
      method,
    };
  }, 2, 1500);
}

async function executeDbWrite(
  client: any,
  config: any,
  input: any
): Promise<any> {
  // Write to watched_events as a generic db_write destination
  const payload = config.payload ?? input;
  const result = (await client.request(
    `mutation DbWrite($payload: jsonb!, $source: String) {
      insert_watched_events_one(object: { payload: $payload, source: $source }) {
        id created_at
      }
    }`,
    { payload, source: config.source ?? "db_write_step" }
  )) as any;

  return {
    inserted_id: result.insert_watched_events_one.id,
    created_at: result.insert_watched_events_one.created_at,
    table: "watched_events",
  };
}

async function executeNotify(config: any, input: any): Promise<any> {
  const results: Record<string, any> = {};

  // Slack notification
  if (config.slack_webhook_url) {
    const message =
      config.message?.replace(
        /\{\{(\w+)\}\}/g,
        (_: string, key: string) => input?.[key] ?? String(input)
      ) ?? JSON.stringify(input, null, 2);

    const slackResponse = await fetch(config.slack_webhook_url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: message }),
    });
    results.slack = {
      status: slackResponse.status,
      ok: slackResponse.ok,
    };
  }

  // Email notification via Resend
  if (config.email_to && process.env.RESEND_API_KEY) {
    const { Resend } = await import("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);
    const emailResult = await resend.emails.send({
      from: "AI Workflow Builder <notifications@yourdomain.com>",
      to: config.email_to,
      subject: config.email_subject ?? "Workflow Step Notification",
      html: `<p>${config.message ?? JSON.stringify(input, null, 2)}</p>`,
    });
    results.email = emailResult;
  }

  if (!config.slack_webhook_url && !config.email_to) {
    // Fallback: log
    console.log("[NOTIFY STEP]", { config, input });
    results.logged = true;
  }

  return results;
}

function executeConditionalBranch(
  config: any,
  input: any
): { output: any; matched: boolean; skipTo?: string } {
  const { condition_field, condition_operator, condition_value, branch_true, branch_false } = config;

  const fieldValue = input?.[condition_field];
  let matched = false;

  switch (condition_operator) {
    case "equals":
      matched = String(fieldValue) === String(condition_value);
      break;
    case "contains":
      matched = String(fieldValue).toLowerCase().includes(String(condition_value).toLowerCase());
      break;
    case "greater_than":
      matched = Number(fieldValue) > Number(condition_value);
      break;
    case "less_than":
      matched = Number(fieldValue) < Number(condition_value);
      break;
    case "exists":
      matched = fieldValue !== undefined && fieldValue !== null;
      break;
    default:
      matched = Boolean(fieldValue);
  }

  return {
    output: { ...input, condition_result: matched, branch_taken: matched ? branch_true : branch_false },
    matched,
    skipTo: matched ? undefined : branch_false,
  };
}
