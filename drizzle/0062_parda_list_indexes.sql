-- Task 104a (decision 0303): the admin's takedowns in pages of `created_at desc, id`, found by pnpm db:explain.
-- IF NOT EXISTS: an index on a big table is built by hand first, concurrently (docs/guides/database.md).
CREATE INDEX IF NOT EXISTS "pd_blocked_title_recent_idx" ON "pd_blocked_title" USING btree ("created_at" DESC NULLS FIRST,"id");
