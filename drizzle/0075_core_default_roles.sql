-- Default roles (decision 0443): Editor, Viewer and Moderator, so a new install has presets to
-- assign. They are ordinary custom roles: admins rename them, change their permissions in the
-- matrix or delete them. A database that already has a role with one of these keys or names keeps
-- its own: that role is skipped, and only the roles made here get their permissions. A permission
-- whose layer a project has stripped stays as an inert row (resolution skips unknown names).
-- The same lists are DEFAULT_ROLES in scripts/seed/core.ts (tests/server/rbac-default-roles.test.ts).
WITH "created" AS (
	INSERT INTO "role" ("key", "name", "description")
	VALUES
		('editor', 'Editor', 'Writes and publishes content.'),
		('viewer', 'Viewer', 'Sees the admin area without changing anything.'),
		('moderator', 'Moderator', 'Answers the inbox and acts on what visitors share or report.')
	ON CONFLICT DO NOTHING
	RETURNING "id", "key"
)
INSERT INTO "role_permission" ("role_id", "permission")
SELECT "created"."id", "preset"."permission"
FROM "created"
JOIN (VALUES
	('editor', 'test-crud:read'),
	('editor', 'test-crud:create'),
	('editor', 'test-crud:update'),
	('editor', 'test-crud:publish'),
	('editor', 'attachments:upload'),
	('editor', 'portfolio:read'),
	('editor', 'portfolio:create'),
	('editor', 'portfolio:update'),
	('editor', 'portfolio:delete'),
	('editor', 'portfolio:publish'),
	('editor', 'media:read'),
	('editor', 'media:upload'),
	('editor', 'media:update'),
	('editor', 'media:delete'),
	('viewer', 'test-crud:read'),
	('viewer', 'users:read'),
	('viewer', 'roles:read'),
	('viewer', 'portfolio:read'),
	('viewer', 'media:read'),
	('moderator', 'messages:read'),
	('moderator', 'messages:archive'),
	('moderator', 'messages:delete'),
	('moderator', 'links:moderate'),
	('moderator', 'marquee:read'),
	('moderator', 'marquee:moderate'),
	('moderator', 'chaal:read'),
	('moderator', 'chaal:moderate')
) AS "preset"("key", "permission") ON "preset"."key" = "created"."key"
ON CONFLICT DO NOTHING;
