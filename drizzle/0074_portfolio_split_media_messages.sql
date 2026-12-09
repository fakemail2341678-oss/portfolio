-- media:write splits into media:upload, media:update and media:delete, and messages:manage into
-- messages:archive and messages:delete (decision 0442). Every role that holds an old grant gets its
-- new ones. The old rows stay, so the release still running during the deploy keeps its checks.
INSERT INTO "role_permission" ("role_id", "permission")
SELECT "role_id", "split"."permission"
FROM "role_permission"
JOIN (VALUES
	('media:write', 'media:upload'),
	('media:write', 'media:update'),
	('media:write', 'media:delete'),
	('messages:manage', 'messages:archive'),
	('messages:manage', 'messages:delete')
) AS "split"("old", "permission") ON "split"."old" = "role_permission"."permission"
ON CONFLICT DO NOTHING;
