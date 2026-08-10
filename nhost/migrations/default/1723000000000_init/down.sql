-- Rollback migration
DROP VIEW IF EXISTS public.org_usage_stats;
DROP TRIGGER IF EXISTS set_workflows_updated_at ON public.workflows;
DROP TRIGGER IF EXISTS set_organizations_updated_at ON public.organizations;
DROP FUNCTION IF EXISTS public.set_updated_at();
DROP TABLE IF EXISTS public.step_runs CASCADE;
DROP TABLE IF EXISTS public.workflow_runs CASCADE;
DROP TABLE IF EXISTS public.webhook_tokens CASCADE;
DROP TABLE IF EXISTS public.workflow_triggers CASCADE;
DROP TABLE IF EXISTS public.workflow_steps CASCADE;
DROP TABLE IF EXISTS public.workflows CASCADE;
DROP TABLE IF EXISTS public.org_members CASCADE;
DROP TABLE IF EXISTS public.watched_events CASCADE;
DROP TABLE IF EXISTS public.organizations CASCADE;
