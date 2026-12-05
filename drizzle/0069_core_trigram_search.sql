-- Typo-tolerant search (decision 0377). pg_trgm is a trusted extension (Postgres 13 on), so the
-- database's owner creates it: Neon's role and Coolify's do. PGlite loads it in scripts/lib/pglite.ts.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
-- array_to_string is stable (it formats any element type); for text[] it can't change, and a
-- generated column (and its index) needs an immutable expression: portfolio_post.tags_text below.
CREATE OR REPLACE FUNCTION array_words(words text[]) RETURNS text
	LANGUAGE sql IMMUTABLE PARALLEL SAFE
	RETURN array_to_string(words, ' ');--> statement-breakpoint
-- The user's indexes live here, not in src/server/db/schema/auth.ts (pnpm auth:schema writes that file).
CREATE INDEX "user_name_trgm_idx" ON "user" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "user_email_trgm_idx" ON "user" USING gin ("email" gin_trgm_ops);--> statement-breakpoint
ALTER TABLE "portfolio_post" ADD COLUMN "tags_text" text GENERATED ALWAYS AS (array_words(tags)) STORED;--> statement-breakpoint
CREATE INDEX "attachment_alt_en_trgm_idx" ON "attachment" USING gin (("alt"->>'en') gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "attachment_alt_ne_trgm_idx" ON "attachment" USING gin (("alt"->>'ne') gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "attachment_public_id_trgm_idx" ON "attachment" USING gin ("public_id" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "audit_event_target_label_trgm_idx" ON "audit_event" USING gin ("target_label" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "audit_event_target_id_trgm_idx" ON "audit_event" USING gin ("target_id" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "audit_event_request_id_trgm_idx" ON "audit_event" USING gin ("request_id" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "ch_block_reason_trgm_idx" ON "ch_block" USING gin ("reason" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "ch_block_lichess_id_trgm_idx" ON "ch_block" USING gin ("lichess_id" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "kh_expense_title_trgm_idx" ON "kh_expense" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "kh_expense_merchant_trgm_idx" ON "kh_expense" USING gin ("merchant" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "portfolio_contact_message_name_trgm_idx" ON "portfolio_contact_message" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "portfolio_contact_message_email_trgm_idx" ON "portfolio_contact_message" USING gin ("email" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "portfolio_contact_message_message_trgm_idx" ON "portfolio_contact_message" USING gin ("message" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "portfolio_post_title_en_trgm_idx" ON "portfolio_post" USING gin (("title"->>'en') gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "portfolio_post_title_ne_trgm_idx" ON "portfolio_post" USING gin (("title"->>'ne') gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "portfolio_post_slug_trgm_idx" ON "portfolio_post" USING gin ("slug" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "portfolio_post_tags_trgm_idx" ON "portfolio_post" USING gin ("tags_text" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "tl_task_title_trgm_idx" ON "tl_task" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "test_crud_title_trgm_idx" ON "test_crud" USING gin ("title" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "test_crud_slug_trgm_idx" ON "test_crud" USING gin ("slug" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "test_crud_summary_trgm_idx" ON "test_crud" USING gin ("summary" gin_trgm_ops);