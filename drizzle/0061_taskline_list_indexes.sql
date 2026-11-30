-- Task 104a (decision 0303): the team's activity in pages of `at desc, id`, found by pnpm db:explain.
-- IF NOT EXISTS: an index on a big table is built by hand first, concurrently (docs/guides/database.md).
CREATE INDEX IF NOT EXISTS "tl_activity_workspace_recent_idx" ON "tl_activity" USING btree ("workspace_id","at" DESC NULLS FIRST,"id");--> statement-breakpoint
-- Replaced by tl_activity_workspace_recent_idx: built DESC NULLS LAST, which the page's `at desc` can't use.
DROP INDEX IF EXISTS "tl_activity_workspace_idx";
