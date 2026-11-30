-- Task 104a (decision 0303): the admin's blocks in pages of `created_at desc, id`, found by pnpm db:explain.
-- IF NOT EXISTS: an index on a big table is built by hand first, concurrently (docs/guides/database.md).
CREATE INDEX IF NOT EXISTS "ch_block_recent_idx" ON "ch_block" USING btree ("created_at" DESC NULLS FIRST,"id");
