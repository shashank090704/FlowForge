// ============================================================
// _runEngine.ts — Shared run continuation logic
// Used by both triggerWorkflowRun and approveStep
// ============================================================

import { GoogleGenerativeAI } from "@google/generative-ai";
import {
  GraphQLClient,
  updateStepRun,
  updateWorkflowRun,
  verifyOrgMembership,
  withRetry,
  incrementQuotaUsage,
} from "./_helpers";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

interface WorkflowStep {
  id: string;
  step_order: number;
  name: string;
  type: string;
  config: Record<string, any>;
}

/** Continue executing remaining steps of a workflow run */
export async function executeContinueRun(
  client: GraphQLClient,
  workflowRunId: string,
  workflow: { id: string; org_id: string; workflow_steps: WorkflowStep[] },
  remainingSteps: WorkflowStep[],
  userId: string,
  orgId: string
): Promise<void> {
  // Load current step_runs for remaining steps
  const stepRunsData = (await client.request(
    `query GetStepRuns($runId: uuid!, $stepIds: [uuid!]!) {
      step_runs(where: {
        workflow_run_id: { _eq: $runId },
        workflow_step_id: { _in: $stepIds }
      }) { id step_order status output }
    }`,
    { runId: workflowRunId, stepIds: remainingSteps.map((s) => s.id) }
  )) as any;

  const stepRunMap = new Map(
    stepRunsData.step_runs.map((sr: any) => [sr.step_order, sr])
  );

  // Get the previous output (from the last completed step_run)
  const allStepRunsData = (await client.request(
    `query GetAllStepRuns($runId: uuid!) {
      step_runs(where: { workflow_run_id: { _eq: $runId }, status: { _eq: "completed" } }, order_by: { step_order: desc }, limit: 1) {
        output
      }
    }`,
    { runId: workflowRunId }
  )) as any;

  let previousOutput = allStepRunsData.step_runs[0]?.output ?? {};

  for (const step of remainingSteps) {
    const stepRun = stepRunMap.get(step.step_order);
    if (!stepRun) continue;

    await updateWorkflowRun(client, workflowRunId, {
      current_step_index: step.step_order,
    });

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
          stepOutput = await executeLlmStep(step.config, previousOutput, stepRun.id, client);
          break;
        case "http_request":
          stepOutput = await executeHttpStep(step.config, previousOutput, stepRun.id, client);
          break;
        case "db_write":
          await verifyOrgMembership(client, userId, orgId, ["owner"]);
          stepOutput = await executeDbWriteStep(client, step.config, previousOutput);
          break;
        case "notify":
          await verifyOrgMembership(client, userId, orgId, ["owner"]);
          stepOutput = await executeNotifyStep(step.config, previousOutput);
          break;
        case "conditional_branch":
          stepOutput = executeConditionalBranchStep(step.config, previousOutput);
          break;
        case "approval_gate":
          await updateStepRun(client, stepRun.id, {
            status: "awaiting_approval",
            input: previousOutput,
          });
          await updateWorkflowRun(client, workflowRunId, {
            status: "paused",
            current_step_index: step.step_order,
          });
          return;
        default:
          throw new Error(`Unknown step type: ${step.type}`);
      }

      await updateStepRun(client, stepRun.id, {
        status: "completed",
        output: stepOutput,
        completed_at: new Date().toISOString(),
      });
      previousOutput = stepOutput;
    } catch (err: any) {
      await updateStepRun(client, stepRun.id, {
        status: "failed",
        error: err.message,
        completed_at: new Date().toISOString(),
      });
      await updateWorkflowRun(client, workflowRunId, {
        status: "failed",
        error: `Step '${step.name}' failed: ${err.message}`,
        completed_at: new Date().toISOString(),
      });
      return;
    }
  }

  await updateWorkflowRun(client, workflowRunId, {
    status: "completed",
    completed_at: new Date().toISOString(),
  });
  await incrementQuotaUsage(client, workflow.org_id);
}

async function executeLlmStep(config: any, input: any, stepRunId: string, client: any) {
  const prompt = config.prompt_template?.replace(/\{\{(\w+)\}\}/g, (_: string, k: string) => input?.[k] ?? "") ?? JSON.stringify(input);
  return withRetry(async () => {
    const model = genAI.getGenerativeModel({ model: config.model ?? "gemini-1.5-flash" });
    const response = await model.generateContent(prompt);
    return { text: response.response.text(), model: config.model ?? "gemini-1.5-flash", prompt_used: prompt };
  }, 2, 2000);
}

async function executeHttpStep(config: any, input: any, stepRunId: string, client: any) {
  const url = config.url?.replace(/\{\{(\w+)\}\}/g, (_: string, k: string) => input?.[k] ?? "");
  return withRetry(async () => {
    const resp = await fetch(url, { method: config.method ?? "GET", headers: config.headers ?? {} });
    const data = await resp.json().catch(() => resp.text());
    return { status: resp.status, data, url };
  }, 2, 1500);
}

async function executeDbWriteStep(client: any, config: any, input: any) {
  const result = (await client.request(
    `mutation DbWrite($payload: jsonb!, $source: String) {
      insert_watched_events_one(object: { payload: $payload, source: $source }) { id created_at }
    }`,
    { payload: config.payload ?? input, source: config.source ?? "db_write_step" }
  )) as any;
  return { inserted_id: result.insert_watched_events_one.id };
}

async function executeNotifyStep(config: any, input: any) {
  const results: Record<string, any> = {};
  if (config.slack_webhook_url) {
    const msg = config.message?.replace(/\{\{(\w+)\}\}/g, (_: string, k: string) => input?.[k] ?? "") ?? JSON.stringify(input);
    const r = await fetch(config.slack_webhook_url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: msg }) });
    results.slack = { ok: r.ok };
  }
  return results;
}

function executeConditionalBranchStep(config: any, input: any) {
  const { condition_field, condition_operator, condition_value } = config;
  const val = input?.[condition_field];
  let matched = false;
  if (condition_operator === "equals") matched = String(val) === String(condition_value);
  else if (condition_operator === "contains") matched = String(val).toLowerCase().includes(String(condition_value).toLowerCase());
  else if (condition_operator === "greater_than") matched = Number(val) > Number(condition_value);
  else if (condition_operator === "exists") matched = val !== undefined && val !== null;
  else matched = Boolean(val);
  return { ...input, condition_result: matched };
}
