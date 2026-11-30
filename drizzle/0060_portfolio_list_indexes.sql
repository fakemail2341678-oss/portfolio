-- Task 104a (decision 0303): the indexes the portfolio's admin lists need, found by pnpm db:explain.
-- IF NOT EXISTS: an index on a big table is built by hand first, concurrently (docs/guides/database.md).
CREATE INDEX IF NOT EXISTS "portfolio_contact_message_recent_idx" ON "portfolio_contact_message" USING btree ("created_at" DESC NULLS FIRST,"id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "portfolio_post_list_idx" ON "portfolio_post" USING btree ((coalesce("published_at", 'infinity'::timestamptz)) desc nulls first,"id");--> statement-breakpoint
-- Replaced by portfolio_contact_message_recent_idx, which orders a page.
DROP INDEX IF EXISTS "portfolio_contact_message_inbox_idx";
