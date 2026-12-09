-- portfolio:write splits into portfolio:create, portfolio:update and portfolio:delete (decision 0441).
-- Every role that holds the old grant gets the three new ones. The old rows stay, so the release
-- still running during the deploy keeps its checks; the code skips a permission it no longer knows.
INSERT INTO "role_permission" ("role_id", "permission")
SELECT "role_id", "split"."permission"
FROM "role_permission"
CROSS JOIN (VALUES ('portfolio:create'), ('portfolio:update'), ('portfolio:delete')) AS "split"("permission")
WHERE "role_permission"."permission" = 'portfolio:write'
ON CONFLICT DO NOTHING;
