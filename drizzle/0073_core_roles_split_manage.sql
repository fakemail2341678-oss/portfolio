-- roles:manage splits into roles:create, roles:update, roles:delete and roles:grant (decision 0442).
-- Every role that holds the old grant gets the four new ones. The old rows stay, so the release
-- still running during the deploy keeps its checks; the code skips a permission it no longer knows.
INSERT INTO "role_permission" ("role_id", "permission")
SELECT "role_id", "split"."permission"
FROM "role_permission"
CROSS JOIN (VALUES ('roles:create'), ('roles:update'), ('roles:delete'), ('roles:grant')) AS "split"("permission")
WHERE "role_permission"."permission" = 'roles:manage'
ON CONFLICT DO NOTHING;
