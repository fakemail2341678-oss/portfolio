-- Task 112 (decision 0323): the inbox is a feed, newest first by cursor, found by pnpm db:explain.
-- IF NOT EXISTS: an index on a big table is built by hand first, concurrently (docs/guides/database.md).
CREATE INDEX IF NOT EXISTS "tl_notification_feed_idx" ON "tl_notification" USING btree ("user_id","created_at" DESC NULLS FIRST,"id" DESC NULLS FIRST);
