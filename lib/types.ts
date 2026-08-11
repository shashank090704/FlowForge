export type StepType =
  | "llm_call"
  | "http_request"
  | "db_write"
  | "notify"
  | "conditional_branch"
  | "approval_gate";

export type TriggerType = "manual" | "webhook" | "scheduled" | "db_event";

export type OrgRole = "owner" | "editor" | "viewer";

export type RunStatus =
  | "pending"
  | "running"
  | "paused"
  | "completed"
  | "failed";

export type StepStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped"
  | "awaiting_approval";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  quota_calls_allowed: number;
  quota_calls_used: number;
  quota_period_start: string;
}

export interface OrgMember {
  id: string;
  org_id: string;
  user_id: string;
  role: OrgRole;
  created_at: string;
  organization?: Organization;
  user?: { id: string; displayName: string; email: string };
}

export interface WorkflowStep {
  id: string;
  workflow_id: string;
  step_order: number;
  name: string;
  type: StepType;
  config: Record<string, any>;
  created_at: string;
}

export interface WorkflowTrigger {
  id: string;
  workflow_id: string;
  trigger_type: TriggerType;
  config: Record<string, any>;
  is_active: boolean;
  created_at: string;
}

export interface Workflow {
  id: string;
  org_id: string;
  name: string;
  description?: string;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
  workflow_steps?: WorkflowStep[];
  workflow_triggers?: WorkflowTrigger[];
  workflow_runs?: WorkflowRun[];
}

export interface StepRun {
  id: string;
  workflow_run_id: string;
  workflow_step_id: string;
  step_order: number;
  status: StepStatus;
  input?: any;
  output?: any;
  error?: string;
  attempt_count: number;
  approved_by?: string;
  approved_at?: string;
  started_at?: string;
  completed_at?: string;
  workflow_step?: { id: string; name: string; type: StepType };
}

export interface WorkflowRun {
  id: string;
  workflow_id: string;
  triggered_by?: string;
  trigger_type: string;
  status: RunStatus;
  input_data?: any;
  error?: string;
  current_step_index: number;
  started_at: string;
  completed_at?: string;
  step_runs?: StepRun[];
  workflow?: { id: string; name: string; org_id: string };
}

export interface OrgUsageStats {
  org_id: string;
  org_name: string;
  quota_calls_allowed: number;
  quota_calls_used: number;
  quota_usage_percent: number;
  quota_period_start: string;
  runs_this_month: number;
  avg_run_duration_seconds: number | null;
}
