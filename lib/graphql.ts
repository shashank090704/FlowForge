import { GraphQLClient } from "graphql-request";
import { getAccessToken } from "./nhost";

export function getGraphQLClient(): GraphQLClient {
  const token = getAccessToken();
  return new GraphQLClient(
    `https://${process.env.NEXT_PUBLIC_NHOST_SUBDOMAIN}.hasura.${process.env.NEXT_PUBLIC_NHOST_REGION}.nhost.run/v1/graphql`,
    {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    }
  );
}

// ── GraphQL Operations ────────────────────────────────────────

export const GET_ORG_WORKFLOWS = `
  query GetOrgWorkflows($org_id: uuid!) {
    workflows(where: { org_id: { _eq: $org_id } }, order_by: { created_at: desc }) {
      id name description is_active created_at updated_at
      workflow_steps(order_by: { step_order: asc }) {
        id step_order name type config
      }
      workflow_triggers { id trigger_type config is_active }
      workflow_runs(order_by: { started_at: desc }, limit: 1) {
        id status started_at completed_at trigger_type
      }
    }
  }
`;

export const GET_WORKFLOW_DETAIL = `
  query GetWorkflowDetail($id: uuid!) {
    workflows_by_pk(id: $id) {
      id name description is_active org_id created_at updated_at
      workflow_steps(order_by: { step_order: asc }) {
        id step_order name type config
      }
      workflow_triggers { id trigger_type config is_active }
      workflow_runs(order_by: { started_at: desc }, limit: 5) {
        id status started_at completed_at trigger_type
        step_runs(order_by: { step_order: asc }) {
          id status step_order attempt_count started_at completed_at
          workflow_step { name type }
        }
      }
    }
  }
`;

export const GET_USER_ORGS = `
  query GetUserOrgs($user_id: uuid!) {
    org_members(where: { user_id: { _eq: $user_id } }) {
      role
      organization {
        id name slug quota_calls_allowed quota_calls_used
      }
    }
  }
`;

export const GET_ORG_USAGE = `
  query GetOrgUsage($org_id: uuid!) {
    org_usage_stats(where: { org_id: { _eq: $org_id } }) {
      org_id org_name quota_calls_allowed quota_calls_used
      quota_usage_percent runs_this_month avg_run_duration_seconds
    }
    org_members(where: { org_id: { _eq: $org_id } }) {
      id role
      user { id displayName email }
    }
  }
`;

export const CREATE_WORKFLOW = `
  mutation CreateWorkflow($object: workflows_insert_input!) {
    insert_workflows_one(object: $object) { id name }
  }
`;

export const UPDATE_WORKFLOW = `
  mutation UpdateWorkflow($id: uuid!, $set: workflows_set_input!) {
    update_workflows_by_pk(pk_columns: { id: $id }, _set: $set) { id name }
  }
`;

export const DELETE_WORKFLOW = `
  mutation DeleteWorkflow($id: uuid!) {
    delete_workflows_by_pk(id: $id) { id }
  }
`;

export const UPSERT_WORKFLOW_STEPS = `
  mutation UpsertWorkflowSteps($objects: [workflow_steps_insert_input!]!) {
    delete_workflow_steps(where: { workflow_id: { _eq: "" } }) { affected_rows }
    insert_workflow_steps(objects: $objects, on_conflict: {
      constraint: workflow_steps_pkey,
      update_columns: [step_order, name, type, config]
    }) { returning { id step_order name type } }
  }
`;

export const DELETE_WORKFLOW_STEPS = `
  mutation DeleteWorkflowSteps($workflow_id: uuid!) {
    delete_workflow_steps(where: { workflow_id: { _eq: $workflow_id } }) { affected_rows }
  }
`;

export const INSERT_WORKFLOW_STEPS = `
  mutation InsertWorkflowSteps($objects: [workflow_steps_insert_input!]!) {
    insert_workflow_steps(objects: $objects) {
      returning { id step_order name type }
    }
  }
`;

export const DELETE_WORKFLOW_TRIGGERS = `
  mutation DeleteWorkflowTriggers($workflow_id: uuid!) {
    delete_workflow_triggers(where: { workflow_id: { _eq: $workflow_id } }) { affected_rows }
  }
`;

export const INSERT_WORKFLOW_TRIGGERS = `
  mutation InsertWorkflowTriggers($objects: [workflow_triggers_insert_input!]!) {
    insert_workflow_triggers(objects: $objects) {
      returning { id trigger_type }
    }
  }
`;

export const TRIGGER_WORKFLOW_RUN = `
  mutation TriggerWorkflowRun($workflow_id: uuid!, $input_data: jsonb) {
    triggerWorkflowRun(workflow_id: $workflow_id, input_data: $input_data) {
      workflow_run_id
      status
    }
  }
`;

export const APPROVE_STEP = `
  mutation ApproveStep($step_run_id: uuid!) {
    approveStep(step_run_id: $step_run_id) {
      success
      message
    }
  }
`;

export const STEP_RUN_SUBSCRIPTION = `
  subscription StepRunProgress($workflow_run_id: uuid!) {
    step_runs(
      where: { workflow_run_id: { _eq: $workflow_run_id } }
      order_by: { step_order: asc }
    ) {
      id step_order status input output error
      attempt_count approved_by approved_at
      started_at completed_at
      workflow_step { name type }
    }
  }
`;

export const WORKFLOW_RUN_SUBSCRIPTION = `
  subscription WorkflowRunStatus($workflow_run_id: uuid!) {
    workflow_runs_by_pk(id: $workflow_run_id) {
      id status current_step_index started_at completed_at error
    }
  }
`;

export const GET_WORKFLOW_RUN = `
  query GetWorkflowRun($id: uuid!) {
    workflow_runs_by_pk(id: $id) {
      id status current_step_index started_at completed_at error trigger_type
      workflow { id name org_id }
      step_runs(order_by: { step_order: asc }) {
        id step_order status input output error attempt_count
        approved_by approved_at started_at completed_at
        workflow_step { id name type }
      }
    }
  }
`;

export const INSERT_ORG_MEMBER = `
  mutation InsertOrgMember($org_id: uuid!, $user_id: uuid!, $role: String!) {
    insert_org_members_one(object: { org_id: $org_id, user_id: $user_id, role: $role }) {
      id role
    }
  }
`;

export const INSERT_WEBHOOK_TOKEN = `
  mutation InsertWebhookToken($workflow_trigger_id: uuid!) {
    insert_webhook_tokens_one(object: { workflow_trigger_id: $workflow_trigger_id }) {
      id token
    }
  }
`;

export const GET_WEBHOOK_TOKENS = `
  query GetWebhookTokens($workflow_id: uuid!) {
    webhook_tokens(where: { workflow_trigger: { workflow_id: { _eq: $workflow_id } } }) {
      id token is_active created_at
      workflow_trigger { id trigger_type }
    }
  }
`;
