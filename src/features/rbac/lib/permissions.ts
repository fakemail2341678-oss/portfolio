/**
 * The permission catalog: every resource and the actions on it, in code.
 *
 * A permission is "<resource>:<action>" (e.g. "test-crud:publish"). Roles are
 * sets of these, edited by admins in the permission matrix; the server checks
 * them on every request (requirePermission). Adding a resource or action here
 * makes it appear in the matrix: also add its labels in ./labels.ts and the
 * messages files, then guard the server functions that need it.
 */
// learn:start catalog
export const PERMISSION_CATALOG = {
	/** update-own and delete-own: only the items the user created (an own-records scope, decision 0444). */
	"test-crud": ["read", "create", "update", "update-own", "publish", "delete", "delete-own"],
	// learn:end catalog
	/** ban also covers signing a user out everywhere (revoking their sessions). */
	users: ["read", "invite", "update", "ban"],
	/** create, update (rename) and delete custom roles; grant edits the permission matrix (0442). */
	roles: ["read", "create", "update", "delete", "grant"],
	/** Images go into an item through its own save (test-crud:create/update); uploading needs this too. */
	attachments: ["upload"],
	/** The audit log of admin actions (/admin/audit). */
	audit: ["read"],
	// portfolio:start
	/** The portfolio's content (/admin/portfolio): read covers draft previews, update reorders too, publish the status of projects and posts (0441). */
	portfolio: ["read", "create", "update", "delete", "publish"],
	/** The contact form's inbox: archive also marks read and unread (0442). */
	messages: ["read", "archive", "delete"],
	/** The media library (/admin/media): update describes an item (its alt text, 0442). */
	media: ["read", "upload", "update", "delete"],
	// portfolio:end
	// apps:start
	/** The showcase apps' usage (/admin/apps): who has data, and how much. Never the data itself. */
	apps: ["read"],
	/** Short links of every user (/admin/links): block, unblock and delete them (decision 0191). */
	links: ["moderate"],
	// apps:end
	// taskline:start
	/**
	 * Taskline (/app/taskline, decision 0204): read sees /admin/taskline and reads every team project;
	 * manage runs projects and members (lead rights everywhere); configure the workflows, fields,
	 * automations, templates and settings; time every timesheet.
	 */
	taskline: ["read", "manage", "configure", "time"],
	// taskline:end
	// marquee:start
	/**
	 * Marquee (/app/marquee, decision 0228): read sees /admin/marquee; curate the home page and collections;
	 * moderate takedowns and reports; configure the sources, settings and the player lab.
	 */
	marquee: ["read", "curate", "moderate", "configure"],
	// marquee:end
	// chaal:start
	/**
	 * Chaal (/app/chaal, decision 0254): read sees /admin/chaal; configure the switches, limits,
	 * scopes and the lab; moderate connections and blocks; curate the home page and featured content.
	 */
	chaal: ["read", "configure", "moderate", "curate"],
	// chaal:end
	// kharcha:start
	/**
	 * Kharcha (/app/kharcha, decision 0277): read sees /admin/kharcha's counts, never anyone's
	 * expenses; configure the limits, the currencies offered and the defaults.
	 */
	kharcha: ["read", "configure"],
	// kharcha:end
	// @new-feature:permissions
} as const;

// learn:start types
type Catalog = typeof PERMISSION_CATALOG;
export type Resource = keyof Catalog;
export type Permission = { [R in Resource]: `${R}:${Catalog[R][number]}` }[Resource];

export const RESOURCES = Object.keys(PERMISSION_CATALOG) as Resource[];

/** Every permission, in catalog order (the matrix's row order). */
export const ALL_PERMISSIONS: ReadonlyArray<Permission> = RESOURCES.flatMap((resource) =>
	PERMISSION_CATALOG[resource].map((action) => `${resource}:${action}` as Permission),
);

const KNOWN = new Set<string>(ALL_PERMISSIONS);
export const isPermission = (value: string): value is Permission => KNOWN.has(value);

export const permissionsOf = (resource: Resource): Permission[] =>
	ALL_PERMISSIONS.filter((permission) => permission.startsWith(`${resource}:`));
// learn:end types

/** System roles: `admin` holds every permission and can't be edited; `user` is everyone's baseline. */
export const SYSTEM_ROLE_KEYS = ["admin", "user"] as const;

// Checking a set of permissions (`hasAll`, `canEnterAdmin`) is shared code: src/lib/session.ts (decision 0318).
