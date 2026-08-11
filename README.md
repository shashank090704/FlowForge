# FlowForge — AI Agent Workflow Builder

A full-stack mini-n8n for chaining AI agent steps, built with **nhost + Hasura + PostgreSQL + Next.js 14 + Google Gemini**.

## Live Demo

- **Frontend**: [Deployed on Vercel] — *add URL after deployment*
- **Hasura Console**: via nhost dashboard

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Database | PostgreSQL (via nhost) |
| GraphQL | Hasura GraphQL Engine |
| Auth | nhost Auth (email/password) |
| Functions | nhost Serverless Functions (Node.js) |
| Frontend | Next.js 14 (App Router) + TypeScript |
| LLM | Google Gemini API (gemini-1.5-flash) |
| Notifications | Slack Webhooks + Resend (email) |
| Subscriptions | graphql-ws (WebSocket) |
| Hosting | Vercel (frontend), nhost (backend) |

---

## Setup & Running Locally

### Prerequisites

- Node.js 20+
- [nhost CLI](https://docs.nhost.io/cli) (`npm install -g nhost`)
- A [nhost](https://nhost.io) account with a project created
- [Google AI Studio](https://aistudio.google.com/) API key (free)
- Optional: Resend API key (free tier), Slack webhook URL

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/ai-workflow-builder
cd ai-workflow-builder
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

Required:
```
NEXT_PUBLIC_NHOST_SUBDOMAIN=your-nhost-subdomain
NEXT_PUBLIC_NHOST_REGION=eu-central-1
```

For nhost Functions (set in nhost dashboard → Environment Variables):
```
GEMINI_API_KEY=your-gemini-api-key
HASURA_GRAPHQL_ADMIN_SECRET=your-hasura-admin-secret
NHOST_ADMIN_SECRET=your-hasura-admin-secret
NHOST_GRAPHQL_URL=https://YOUR_SUBDOMAIN.hasura.REGION.nhost.run/v1/graphql
NHOST_FUNCTIONS_URL=https://YOUR_SUBDOMAIN.functions.REGION.nhost.run/v1
HASURA_EVENT_SECRET=your-random-secret-string
RESEND_API_KEY=your-resend-key           # optional
SLACK_WEBHOOK_URL=your-slack-webhook     # optional
NOTIFY_EMAIL=your@email.com             # optional
```

### 3. Deploy Database Schema

```bash
# Apply migrations in nhost cloud dashboard > Database > SQL
# Or using nhost CLI:
nhost up
```

Run the migration SQL in `nhost/migrations/default/1723000000000_init/up.sql` via:
- Hasura Console → Data → SQL
- nhost dashboard → Postgres → SQL Editor

### 4. Configure Hasura

In the Hasura Console:
1. **Tables**: Track all tables (organizations, org_members, workflows, workflow_steps, etc.)
2. **Relationships**: Apply the relationships from `nhost/metadata/databases/databases.yaml`
3. **Permissions**: Apply the permission rules (see `nhost/metadata/databases/databases.yaml`)
4. **Actions**: Create `triggerWorkflowRun` and `approveStep` actions (see `nhost/metadata/actions.yaml`)
5. **Event Triggers**: Set up `db_event_workflow_trigger` on `watched_events` table
6. **Cron Triggers**: Add `scheduled_workflow_runner` every `*/5 * * * *`

### 5. Seed Initial Data

Run this SQL to create a demo organization and add yourself:

```sql
-- Create demo organizations
INSERT INTO public.organizations (name, slug, quota_calls_allowed)
VALUES 
  ('Org Alpha', 'org-alpha', 500),
  ('Org Beta', 'org-beta', 500);

-- After signing up, add yourself as owner of Org Alpha:
-- (replace USER_UUID with your actual user ID from auth.users)
INSERT INTO public.org_members (org_id, user_id, role)
VALUES (
  (SELECT id FROM organizations WHERE slug = 'org-alpha'),
  'YOUR-USER-UUID',
  'owner'
);
```

### 6. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Feature Overview

### Step Types

| Type | Description | Permission |
|------|-------------|-----------|
| `llm_call` | Calls Google Gemini with a prompt template | owner, editor |
| `http_request` | Generic HTTP call with retry | owner, editor |
| `conditional_branch` | If/else routing based on previous output | owner, editor |
| `approval_gate` | Pauses run until manually approved | owner, editor (to approve) |
| `db_write` | Saves result to `watched_events` table | **owner only** |
| `notify` | Sends Slack + email notifications | **owner only** |

### Trigger Types

| Type | Description |
|------|-------------|
| `manual` | User clicks Run in the UI |
| `webhook` | POST to `/functions/webhookTrigger?token=TOKEN` |
| `scheduled` | Hasura cron event every 5 minutes |
| `db_event` | Row insert in `watched_events` fires all active db_event triggers |

### Permission Layers

**Layer 1 — Hasura Row-Level**: Every table has row filters through `org_members` JOIN, so users only see their org's data even if they guess another org's UUID directly.

**Layer 2 — Action Handler Code**: `triggerWorkflowRun` verifies org membership before execution. `approveStep` verifies the approver's role is owner/editor before resuming — this cannot be a database permission since it's a mid-execution decision.

---

## API Reference

### Actions (GraphQL Mutations)

```graphql
# Start a workflow run (owner/editor only)
mutation {
  triggerWorkflowRun(workflow_id: "uuid", input_data: {}) {
    workflow_run_id
    status
  }
}

# Approve a paused approval_gate step (owner/editor only)
mutation {
  approveStep(step_run_id: "uuid") {
    success
    message
  }
}
```

### Webhook Trigger

```bash
curl -X POST \
  "https://YOUR_SUBDOMAIN.functions.REGION.nhost.run/v1/webhookTrigger?token=YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"custom_input": "value"}'
```

---

## Project Structure

```
├── app/                    # Next.js 14 App Router
│   ├── login/              # Auth pages
│   ├── signup/
│   └── dashboard/          # Protected dashboard
│       ├── page.tsx        # Overview
│       ├── workflows/      # Workflow CRUD + runs
│       └── settings/       # Org settings + quota
├── components/             # React components
│   ├── workflow/           # WorkflowBuilder, StepCard, TriggerConfig
│   └── ui/                 # QuotaIndicator, OrgSwitcher
├── contexts/               # OrgContext
├── lib/                    # nhost client, GraphQL ops, types, WS client
└── nhost/
    ├── migrations/         # PostgreSQL migrations
    ├── metadata/           # Hasura metadata (YAML)
    └── functions/          # Serverless function handlers
```

---

## API Keys

- **Google Gemini**: Get a free API key at [aistudio.google.com](https://aistudio.google.com)
- **Resend**: Free tier at [resend.com](https://resend.com) (100 emails/day)
- **Slack**: Create an incoming webhook at [api.slack.com](https://api.slack.com/messaging/webhooks)

If you cannot get API keys, the LLM call will gracefully error with a descriptive message. You can set `GEMINI_API_KEY=stub` to enable a stub mode (see `triggerWorkflowRun.ts`).
