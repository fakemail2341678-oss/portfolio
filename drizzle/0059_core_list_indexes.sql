-- Task 104a (decision 0303): the indexes the core's lists need, found by pnpm db:explain on the volume seed.
-- IF NOT EXISTS: an index on a big table is built by hand first, concurrently (docs/guides/database.md).
CREATE INDEX IF NOT EXISTS "attachment_library_idx" ON "attachment" USING btree ("entity_type","created_at" DESC NULLS FIRST,"id") WHERE "attachment"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_event_recent_idx" ON "audit_event" USING btree ("created_at" DESC NULLS FIRST,"id");--> statement-breakpoint
-- Replaced by audit_event_recent_idx: built DESC NULLS LAST, which the log's `created_at desc` can't use.
DROP INDEX IF EXISTS "audit_event_created_idx";--> statement-breakpoint
-- The admin's users list (`created_at desc, id`). Written here, not in src/server/db/schema/auth.ts:
-- `pnpm auth:schema` writes that file again from Better Auth's config, and would drop it.
CREATE INDEX IF NOT EXISTS "user_created_idx" ON "user" USING btree ("created_at" DESC NULLS FIRST,"id");
