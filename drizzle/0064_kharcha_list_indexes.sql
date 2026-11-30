-- Task 104a (decision 0303): the admin's top senders read the last month's invites, found by pnpm db:explain.
-- IF NOT EXISTS: an index on a big table is built by hand first, concurrently (docs/guides/database.md).
CREATE INDEX IF NOT EXISTS "kh_invite_created_idx" ON "kh_invite" USING btree ("created_at");
