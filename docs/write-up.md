# Schema, Permissions & Approval Gate — Design Write-up

## Schema Design Reasoning

### Why These Tables?

The schema is designed around the core invariant: **every piece of data must be traceable back to an organization**, enabling both row-level isolation and business-level quota enforcement.

**`organizations` → `org_members`**: The `org_members` junction table with an explicit `role` column (not a Hasura role) allows one user to belong to multiple orgs with different roles. The `quota_calls_used` counter lives directly on `organizations` so it can be atomically incremented (`_inc`) without race conditions.

**`workflows` → `workflow_steps` + `workflow_triggers`**: Steps and triggers are separate tables (not JSONB arrays) so they can be queried, filtered, and permission-checked independently. Steps use a `step_order` integer for ordering, with a UNIQUE constraint on `(workflow_id, step_order)` to prevent gaps.

**`workflow_runs` → `step_runs`**: One `workflow_run` per execution, one `step_run` per step per execution. This is the correct normalization — it allows the GraphQL subscription to deliver granular per-step status updates in real time, rather than polling a single status field. The `paused` status on `workflow_runs` and `awaiting_approval` on `step_runs` are distinct states that together signal "paused at step X."

**`step_runs.approved_by` + `approved_at`**: Stored directly on the step_run for audit trail. This is preferable to a separate approvals table since each step can only be approved once.

**`org_usage_stats` view**: A Postgres view (not a computed field) is used because it aggregates across multiple joins. This is the single source of truth for quota metrics, avoiding stale counts.

---

## Permission Layer Architecture

### Layer 1 — Hasura Row-Level Org Scoping

Every table permission uses a filter pattern like:

```yaml
filter:
  org_id:
    _in:
      _select:
        columns: [org_id]
        table: org_members
        where:
          user_id: { _eq: X-Hasura-User-Id }
          role: { _in: [owner, editor] }
```

For nested tables (like `step_runs`), the filter traverses relationships:
```yaml
filter:
  workflow_run:
    workflow:
      org_id:
        _in: <same subquery>
```

**Why this works for cross-org isolation**: Hasura evaluates these filters for every query, including direct PK lookups. If a user in Org B tries `workflow_runs_by_pk(id: "SOME_ORG_A_UUID")`, the row filter adds a WHERE clause that returns zero rows — the query succeeds but returns `null`. There is no "403 Forbidden" to probe; the data simply doesn't exist from the caller's perspective.

**Editor restrictions**: Editors cannot insert `db_write` or `notify` steps (enforced via `check` constraint on insert: `type _nin: [db_write, notify]`). They also cannot create webhook/scheduled/db_event triggers — only manual triggers. This is enforced in the Hasura insert permission's `check` field.

### Layer 2 — Action Handler Code-Level Step Gating

Some decisions cannot be database permissions because they involve **runtime context** that changes during execution:

| Decision | Why it can't be a DB permission |
|----------|--------------------------------|
| `db_write` step execution | The Hasura Action handler runs as admin; the role of the *original caller* must be checked explicitly |
| `notify` step execution | Same — execution context is the action handler, not the user's session |
| `approveStep` | The approval happens mid-run, after the original trigger. A DB permission on `step_runs` UPDATE would allow any editor to UPDATE any step_run to 'completed' — bypassing the business logic that only approval_gate steps should be approvable |

**Implementation**:
```typescript
// In approveStep handler:
const member = await verifyOrgMembership(client, userId, orgId, ["owner", "editor"]);
// If this throws, we return 403 before touching any data
```

The `verifyOrgMembership` function queries `org_members` using the admin client (to bypass row-level permissions) but with an explicit `user_id = userId` filter. This gives us the correct role for that specific user-org pair at the time of the approval request.

---

## Approval Gate Pause/Resume Implementation

### The Pause

When the execution engine reaches an `approval_gate` step:

1. The `step_run.status` is set to `awaiting_approval`
2. The `workflow_run.status` is set to `paused`
3. The `triggerWorkflowRun` handler **returns immediately** with `{ status: "paused" }`

The run is now suspended in the database. No process is "sleeping" — the state is fully persisted and the HTTP request completes.

### The Live Subscription

The frontend subscribes to `step_runs` filtered by `workflow_run_id`. When the `step_run.status` changes to `awaiting_approval`, the subscription delivers the update and the UI renders the approval gate card with the "Approve & Continue" button.

```graphql
subscription StepRunProgress($workflow_run_id: uuid!) {
  step_runs(where: { workflow_run_id: { _eq: $workflow_run_id } }) {
    id step_order status approved_by approved_at
    workflow_step { name type }
  }
}
```

The subscription stays open continuously — no polling, no refresh. Hasura pushes deltas via WebSocket as step statuses change.

### The Resume

When the "Approve & Continue" button is clicked:

1. `approveStep` mutation fires → hits the Action handler
2. Handler verifies the approver's role (Layer 2 gate)
3. `step_run.approved_by`, `approved_at`, and `status = completed` are set
4. `workflow_run.status = running` is restored
5. The handler calls `executeContinueRun()` via `setImmediate()` (non-blocking, responds to client immediately)
6. The execution engine continues from the next step after the approval gate

The subscription delivers all these changes in real time, so the frontend shows the approval gate unlocking and subsequent steps beginning — all without any page refresh.

### Why `setImmediate` / Non-Blocking

The `approveStep` HTTP response returns `{ success: true }` before the remaining steps complete. This is intentional: long-running workflows (with LLM calls that take 5-30 seconds) would otherwise hold the HTTP connection open for too long. The actual step execution happens asynchronously, and progress is visible entirely through the subscription.

---

## Retry Logic

`llm_call` and `http_request` steps use exponential backoff:
- Max 2 retries (3 total attempts)
- Delay: 2s → 4s for llm_call, 1.5s → 3s for http_request
- On all retries exhausted: `step_run.status = failed`, `workflow_run.status = failed`
- The `attempt_count` is incremented on each try and visible in the live run view
