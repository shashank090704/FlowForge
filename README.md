# FlowForge — Workflow Builder

A full-stack workflow automation builder for creating multi-step AI agent workflows with real-time tracking, built using Next.js, Nhost, Hasura GraphQL, and PostgreSQL.

## Features

- **Visual Workflow Builder**: Create, edit, and configure multi-step execution workflows.
- **Multiple Step Types**:
  - LLM Prompt Calls (powered by Google Gemini)
  - HTTP Webhooks & Requests
  - Database Writes
  - Slack & Email Notifications
  - Conditional If/Else Branching
  - Human-in-the-loop Approval Gates
- **Multi-Trigger Execution**:
  - Manual triggers (one-click run)
  - Webhook endpoints
  - Scheduled Cron jobs
  - PostgreSQL Database Event triggers
- **Multi-Tenant & RBAC**: Organization switching with role-based access (Owner, Editor, Viewer).
- **Real-Time Monitoring**: Live step-by-step progress tracking via WebSocket subscriptions.
- **Usage & Quota Tracking**: Monthly API call usage metering per organization.

---

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React, TypeScript, Lucide Icons, Vanilla CSS
- **Backend & Auth**: Nhost (Authentication & Storage)
- **Database & GraphQL**: PostgreSQL, Hasura GraphQL Engine (Real-time Subscriptions & Actions)
- **Serverless Functions**: Nhost Node.js Functions
- **LLM Integration**: Google Gemini API (`gemini-1.5-flash`)

---

## Getting Started

### Prerequisites

- Node.js 18+ installed
- An [Nhost](https://nhost.io) account and project setup

### 1. Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/shashank090704/FlowForge.git
cd FlowForge
npm install
```

### 2. Environment Variables

Create a `.env.local` file in the root directory:

```bash
cp .env.example .env.local
```

Fill in your Nhost credentials:

```env
NEXT_PUBLIC_NHOST_SUBDOMAIN=your-nhost-subdomain
NEXT_PUBLIC_NHOST_REGION=eu-central-1
NEXT_PUBLIC_NHOST_FUNCTIONS_URL=https://your-nhost-subdomain.functions.eu-central-1.nhost.run/v1
```

### 3. Database & Nhost Setup

1. Run the database migration script found in `nhost/migrations/default/1723000000000_init/up.sql` using the Nhost SQL editor or Hasura console.
2. Configure Hasura tracked tables, relationships, and actions (`triggerWorkflowRun` and `approveStep`).
3. Set your serverless environment variables in the Nhost dashboard (`GEMINI_API_KEY`, `HASURA_GRAPHQL_ADMIN_SECRET`, etc.).

### 4. Running Locally

Start the local development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Project Structure

```text
├── app/                  # Next.js App Router pages
│   ├── dashboard/        # Workflow list, editor, run monitor & settings
│   ├── login/            # Sign in page
│   ├── signup/           # Sign up page
│   ├── globals.css       # Design system & dark mode styles
│   └── providers.tsx     # Nhost & React providers
├── components/           # UI components & workflow builder modules
├── contexts/             # Organization context manager
├── lib/                  # GraphQL client, Nhost instance, types & WebSocket setup
├── nhost/                # Database migrations & serverless functions
└── public/               # Public assets & logo
```

---

## Deployment

Deploy the Next.js frontend easily on **Vercel**:

1. Push your repository to GitHub.
2. Import the repository into Vercel.
3. Configure the environment variables (`NEXT_PUBLIC_NHOST_SUBDOMAIN`, `NEXT_PUBLIC_NHOST_REGION`, `NEXT_PUBLIC_NHOST_FUNCTIONS_URL`).
4. Click **Deploy**.

Make sure to add your deployed Vercel domain to **Allowed Redirect URLs** in your Nhost Auth settings.
