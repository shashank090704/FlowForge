// ============================================================
// Shared helper utilities for nhost functions
// ============================================================

import { GraphQLClient } from "graphql-request";
export { GraphQLClient };

const HASURA_URL = process.env.NHOST_GRAPHQL_URL!;
const ADMIN_SECRET = process.env.NHOST_ADMIN_SECRET!;

/** Admin GraphQL client — bypasses row-level permissions */
export function getAdminClient() {
  return new GraphQLClient(HASURA_URL, {
    headers: {
      "x-hasura-admin-secret": ADMIN_SECRET,
    },
  });
}

/** Decode and verify a Hasura JWT session to extract user_id */
export function getUserIdFromSession(
  sessionVariables: Record<string, string>
): string {
  const userId = sessionVariables["x-hasura-user-id"];
  if (!userId) throw new Error("UNAUTHORIZED: Missing user ID in session");
  return userId;
}

/** Check if a user is a member of an org with one of the allowed roles */
export async function verifyOrgMembership(
  client: GraphQLClient,
  userId: string,
  orgId: string,
  allowedRoles: string[]
): Promise<{ role: string }> {
  const query = `
    query CheckMembership($userId: uuid!, $orgId: uuid!) {
      org_members(where: {
        user_id: { _eq: $userId },
        org_id: { _eq: $orgId }
      }) {
        role
      }
    }
  `;
  const data = (await client.request(query, { userId, orgId })) as any;
  const member = data.org_members[0];
  if (!member) {
    throw new Error("FORBIDDEN: You are not a member of this organization");
  }
  if (!allowedRoles.includes(member.role)) {
    throw new Error(
      `FORBIDDEN: Your role '${member.role}' is not allowed. Required: ${allowedRoles.join(" or ")}`
    );
  }
  return member;
}

/** Check and enforce org quota */
export async function checkQuota(
  client: GraphQLClient,
  orgId: string
): Promise<void> {
  const query = `
    query CheckQuota($orgId: uuid!) {
      organizations_by_pk(id: $orgId) {
        quota_calls_allowed
        quota_calls_used
      }
    }
  `;
  const data = (await client.request(query, { orgId })) as any;
  const org = data.organizations_by_pk;
  if (!org) throw new Error("Organization not found");
  if (org.quota_calls_used >= org.quota_calls_allowed) {
    throw new Error(
      `QUOTA_EXCEEDED: Organization has used ${org.quota_calls_used}/${org.quota_calls_allowed} calls this period`
    );
  }
}

/** Increment org quota usage */
export async function incrementQuotaUsage(
  client: GraphQLClient,
  orgId: string
): Promise<void> {
  const mutation = `
    mutation IncrementQuota($orgId: uuid!) {
      update_organizations_by_pk(
        pk_columns: { id: $orgId },
        _inc: { quota_calls_used: 1 }
      ) { id quota_calls_used }
    }
  `;
  await client.request(mutation, { orgId });
}

/** Update step_run status */
export async function updateStepRun(
  client: GraphQLClient,
  stepRunId: string,
  updates: {
    status?: string;
    input?: any;
    output?: any;
    error?: string;
    attempt_count?: number;
    approved_by?: string;
    approved_at?: string;
    started_at?: string;
    completed_at?: string;
  }
): Promise<void> {
  const mutation = `
    mutation UpdateStepRun($id: uuid!, $updates: step_runs_set_input!) {
      update_step_runs_by_pk(pk_columns: { id: $id }, _set: $updates) { id status }
    }
  `;
  await client.request(mutation, { id: stepRunId, updates });
}

/** Update workflow_run status */
export async function updateWorkflowRun(
  client: GraphQLClient,
  runId: string,
  updates: {
    status?: string;
    error?: string;
    current_step_index?: number;
    completed_at?: string;
  }
): Promise<void> {
  const mutation = `
    mutation UpdateWorkflowRun($id: uuid!, $updates: workflow_runs_set_input!) {
      update_workflow_runs_by_pk(pk_columns: { id: $id }, _set: $updates) { id status }
    }
  `;
  await client.request(mutation, { id: runId, updates });
}

/** Simple sleep utility */
export const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Retry wrapper with exponential backoff */
export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 2,
  delayMs = 1000
): Promise<T> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastError = err;
      if (attempt < maxRetries) {
        await sleep(delayMs * Math.pow(2, attempt));
      }
    }
  }
  throw lastError;
}
