-- ============================================================
-- SEED DATA — Run this after applying the migration
-- Creates demo orgs; you'll add yourself via org_members
-- ============================================================

-- Two demo organizations
INSERT INTO public.organizations (id, name, slug, quota_calls_allowed, quota_calls_used)
VALUES 
  ('11111111-1111-1111-1111-111111111111', 'Org Alpha', 'org-alpha', 500, 0),
  ('22222222-2222-2222-2222-222222222222', 'Org Beta', 'org-beta', 500, 0)
ON CONFLICT (slug) DO NOTHING;

-- ── AFTER signing up users, run this to add org members ──────
-- Replace the UUIDs with real user IDs from auth.users table.
-- You can find user IDs in: Hasura Console → Data → auth.users

-- Example (uncomment and replace UUIDs):
-- INSERT INTO public.org_members (org_id, user_id, role)
-- VALUES
--   -- Org Alpha: owner + editor + viewer
--   ('11111111-1111-1111-1111-111111111111', 'OWNER_USER_UUID', 'owner'),
--   ('11111111-1111-1111-1111-111111111111', 'EDITOR_USER_UUID', 'editor'),
--   ('11111111-1111-1111-1111-111111111111', 'VIEWER_USER_UUID', 'viewer'),
--   -- Org Beta: separate owner (proves cross-org isolation)
--   ('22222222-2222-2222-2222-222222222222', 'ORG_B_OWNER_UUID', 'owner');

-- ── Optional: Pre-create a demo workflow for testing ─────────
-- (Run after adding org members, replace org_id and created_by)
-- INSERT INTO public.workflows (org_id, name, description, created_by)
-- VALUES (
--   '11111111-1111-1111-1111-111111111111',
--   'Demo Workflow — AI Analysis Pipeline',
--   'A demo workflow: LLM call → branch → HTTP → approval → notify',
--   'OWNER_USER_UUID'
-- );
