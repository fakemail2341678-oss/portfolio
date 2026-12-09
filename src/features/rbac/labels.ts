import { m } from "@/paraglide/messages";
import type { Permission, Resource } from "./lib/permissions";

/** Localized names, called at render time. Every catalog entry must have one (a test checks). */
export const RESOURCE_LABELS: Record<Resource, () => string> = {
	"test-crud": m.perm_resource_test_crud,
	users: m.perm_resource_users,
	roles: m.perm_resource_roles,
	attachments: m.perm_resource_attachments,
	audit: m.perm_resource_audit,
	portfolio: m.perm_resource_portfolio, // @portfolio
	messages: m.perm_resource_messages, // @portfolio
	media: m.perm_resource_media, // @portfolio
	apps: m.perm_resource_apps, // @apps
	links: m.perm_resource_links, // @apps
	taskline: m.perm_resource_taskline, // @taskline
	marquee: m.perm_resource_marquee, // @marquee
	chaal: m.perm_resource_chaal, // @chaal
	kharcha: m.perm_resource_kharcha, // @kharcha
	// @new-feature:resource-labels
};

export const PERMISSION_LABELS: Record<Permission, () => string> = {
	"test-crud:read": m.perm_test_crud_read,
	"test-crud:create": m.perm_test_crud_create,
	"test-crud:update": m.perm_test_crud_update,
	"test-crud:update-own": m.perm_test_crud_update_own,
	"test-crud:publish": m.perm_test_crud_publish,
	"test-crud:delete": m.perm_test_crud_delete,
	"test-crud:delete-own": m.perm_test_crud_delete_own,
	"users:read": m.perm_users_read,
	"users:invite": m.perm_users_invite,
	"users:update": m.perm_users_update,
	"users:ban": m.perm_users_ban,
	"roles:read": m.perm_roles_read,
	"roles:create": m.perm_roles_create,
	"roles:update": m.perm_roles_update,
	"roles:delete": m.perm_roles_delete,
	"roles:grant": m.perm_roles_grant,
	"attachments:upload": m.perm_attachments_upload,
	"audit:read": m.perm_audit_read,
	// portfolio:start
	"portfolio:read": m.perm_portfolio_read,
	"portfolio:create": m.perm_portfolio_create,
	"portfolio:update": m.perm_portfolio_update,
	"portfolio:delete": m.perm_portfolio_delete,
	"portfolio:publish": m.perm_portfolio_publish,
	"messages:read": m.perm_messages_read,
	"messages:archive": m.perm_messages_archive,
	"messages:delete": m.perm_messages_delete,
	"media:read": m.perm_media_read,
	"media:upload": m.perm_media_upload,
	"media:update": m.perm_media_update,
	"media:delete": m.perm_media_delete,
	// portfolio:end
	"apps:read": m.perm_apps_read, // @apps
	"links:moderate": m.perm_links_moderate, // @apps
	// taskline:start
	"taskline:read": m.perm_taskline_read,
	"taskline:manage": m.perm_taskline_manage,
	"taskline:configure": m.perm_taskline_configure,
	"taskline:time": m.perm_taskline_time,
	// taskline:end
	// marquee:start
	"marquee:read": m.perm_marquee_read,
	"marquee:curate": m.perm_marquee_curate,
	"marquee:moderate": m.perm_marquee_moderate,
	"marquee:configure": m.perm_marquee_configure,
	// marquee:end
	// chaal:start
	"chaal:read": m.perm_chaal_read,
	"chaal:configure": m.perm_chaal_configure,
	"chaal:moderate": m.perm_chaal_moderate,
	"chaal:curate": m.perm_chaal_curate,
	// chaal:end
	// kharcha:start
	"kharcha:read": m.perm_kharcha_read,
	"kharcha:configure": m.perm_kharcha_configure,
	// kharcha:end
	// @new-feature:permission-labels
};

/** A role's display name: system roles are localized, custom roles use their own name. */
export const roleLabel = (role: { key: string; name: string }) =>
	role.key === "admin" ? m.role_admin_name() : role.key === "user" ? m.role_user_name() : role.name;

export const roleDescription = (role: { key: string; description: string }) =>
	role.key === "admin"
		? m.role_admin_description()
		: role.key === "user"
			? m.role_user_description()
			: role.description;
