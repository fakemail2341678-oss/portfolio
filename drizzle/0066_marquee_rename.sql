-- Parda is renamed Marquee (decision 0345): the values the database keeps under the old name.
-- The player's own adapter, and its sources' templates on the player's routes.
ALTER TABLE "pd_source" DROP CONSTRAINT "pd_source_adapter_valid";--> statement-breakpoint
UPDATE "pd_source" SET "adapter" = 'marquee' WHERE "adapter" = 'parda';--> statement-breakpoint
UPDATE "pd_source" SET
	"movie_template" = replace("movie_template", '/parda/api/', '/marquee/api/'),
	"tv_template" = replace("tv_template", '/parda/api/', '/marquee/api/')
WHERE "movie_template" LIKE '%/parda/api/%' OR "tv_template" LIKE '%/parda/api/%';--> statement-breakpoint
ALTER TABLE "pd_source" ADD CONSTRAINT "pd_source_adapter_valid" CHECK ("pd_source"."adapter" in ('marquee', 'viduki', 'none'));--> statement-breakpoint
-- Roles' grants: parda:read becomes marquee:read, and so on.
UPDATE "role_permission" SET "permission" = 'marquee:' || substr("permission", 7) WHERE "permission" LIKE 'parda:%';--> statement-breakpoint
-- The audit log's actions and targets, so their labels still show.
UPDATE "audit_event" SET "action" = 'marquee.' || substr("action", 7) WHERE "action" LIKE 'parda.%';--> statement-breakpoint
UPDATE "audit_event" SET "target_type" = 'marquee-' || substr("target_type", 7) WHERE "target_type" LIKE 'parda-%';--> statement-breakpoint
-- The portfolio's case study: its slug, its screens' ids and its text.
UPDATE "portfolio_project" SET
	"slug" = 'marquee',
	"title" = replace("title", 'Parda', 'Marquee'),
	"glyph" = CASE WHEN "glyph" = 'P' THEN 'M' ELSE "glyph" END,
	"client" = replace(replace(replace("client"::text, 'Parda', 'Marquee'), 'पर्दा', 'मार्की'), '/app/parda', '/app/marquee')::jsonb,
	"role" = replace(replace("role"::text, 'Parda', 'Marquee'), 'पर्दा', 'मार्की')::jsonb,
	"duration" = replace(replace("duration"::text, 'Parda', 'Marquee'), 'पर्दा', 'मार्की')::jsonb,
	"summary" = replace(replace("summary"::text, 'Parda', 'Marquee'), 'पर्दा', 'मार्की')::jsonb,
	"links" = replace(replace(replace("links"::text, 'Parda', 'Marquee'), 'पर्दा', 'मार्की'), '/app/parda', '/app/marquee')::jsonb,
	"metrics" = replace(replace("metrics"::text, 'Parda', 'Marquee'), 'पर्दा', 'मार्की')::jsonb,
	"blocks" = replace(replace(replace(replace("blocks"::text, 'Parda', 'Marquee'), 'पर्दा', 'मार्की'), '"parda-', '"marquee-'), '/app/parda', '/app/marquee')::jsonb
WHERE "slug" = 'parda';
