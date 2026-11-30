import { type ActiveOptions, linkOptions } from "@tanstack/react-router";
import {
	BanIcon, // @marquee
	BriefcaseIcon, // @portfolio
	ChartColumnIcon, // @taskline
	ChartNoAxesColumnIcon, // @marquee
	ChartNoAxesCombinedIcon, // @chaal
	ClapperboardIcon, // @marquee
	CrownIcon, // @chaal
	DatabaseIcon,
	FlagIcon, // @marquee
	FlaskConicalIcon, // @marquee
	FlaskRoundIcon, // @chaal
	FolderKanbanIcon, // @portfolio
	GalleryHorizontalIcon, // @marquee
	GaugeIcon, // @taskline
	HeartPulseIcon, // @chaal
	HistoryIcon, // @taskline
	ImagesIcon, // @portfolio
	InboxIcon, // @portfolio
	KeyRoundIcon,
	LayersIcon, // @marquee
	LayoutGridIcon, // @apps
	LayoutTemplateIcon, // @taskline
	Link2Icon, // @apps
	ListChecksIcon, // @taskline
	type LucideIcon,
	MailWarningIcon, // @kharcha
	NotebookPenIcon, // @portfolio
	PaletteIcon,
	PlugIcon, // @chaal
	QuoteIcon, // @portfolio
	ReceiptTextIcon, // @kharcha
	RowsIcon, // @marquee
	ScrollTextIcon,
	ServerIcon, // @marquee
	Settings2Icon, // @chaal
	SettingsIcon, // @taskline
	ShieldCheckIcon,
	SlidersHorizontalIcon, // @marquee
	SlidersVerticalIcon, // @kharcha
	SquareKanbanIcon, // @taskline
	StarIcon, // @chaal
	TablePropertiesIcon, // @taskline
	TimerIcon, // @taskline
	UserRoundIcon, // @portfolio
	UsersIcon,
	UsersRoundIcon, // @taskline
	WalletIcon, // @kharcha
	WorkflowIcon, // @portfolio
	WrenchIcon, // @portfolio
	ZapIcon, // @taskline
} from "lucide-react";
import { CHAAL_NAME } from "@/features/chaal/lib/brand"; // @chaal
import { KHARCHA_NAME } from "@/features/kharcha/lib/brand"; // @kharcha
import { MARQUEE_NAME } from "@/features/marquee/lib/brand"; // @marquee
import type { Permission } from "@/features/rbac/lib/permissions";
import { TASKLINE_NAME } from "@/features/taskline/lib/brand"; // @taskline
import { m } from "@/paraglide/messages";
import type { FileRouteTypes } from "@/routeTree.gen";

/** Every admin page without a path param: what a section can link to. */
export type AdminPath = Exclude<Extract<FileRouteTypes["to"], `/admin/${string}`>, `${string}$${string}`>;

/**
 * Sidebar groups, in order (decision 0320): the site's content, then each product, the
 * showcase apps, the features made with `pnpm new:feature` (Test CRUD is the first),
 * people and access, and the area's own pages. The dashboard sits above them all.
 */
export const ADMIN_GROUPS = [
	"portfolio",
	"taskline", // @taskline
	"marquee", // @marquee
	"chaal", // @chaal
	"kharcha", // @kharcha
	"apps",
	"content",
	"access",
	"system",
] as const;
export type AdminGroup = (typeof ADMIN_GROUPS)[number];

export const ADMIN_GROUP_LABELS: Record<AdminGroup, () => string> = {
	portfolio: m.admin_group_portfolio,
	taskline: () => TASKLINE_NAME, // @taskline
	marquee: () => MARQUEE_NAME, // @marquee
	chaal: () => CHAAL_NAME, // @chaal
	kharcha: () => KHARCHA_NAME, // @kharcha
	apps: m.admin_group_apps,
	content: m.admin_group_content,
	access: m.admin_group_access,
	system: m.admin_group_system,
};

/**
 * The products (decision 0320): each is one entry of the sidebar's Products group, named
 * and drawn by these, that links to its first section (the overview) and opens to the rest.
 */
export const ADMIN_PRODUCT_ICONS: Partial<Record<AdminGroup, LucideIcon>> = {
	taskline: SquareKanbanIcon, // @taskline
	marquee: ClapperboardIcon, // @marquee
	chaal: CrownIcon, // @chaal
	kharcha: WalletIcon, // @kharcha
};

/**
 * The admin area's sections, in sidebar order within their group. The sidebar, the
 * command palette and the dashboard show only those whose `permission` the user
 * holds; each route also checks it in `beforeLoad`, and each server function checks
 * its own.
 */
export type AdminSection = {
	/** The link (a typed `linkOptions` object, spread in): where it goes and when it counts as current. */
	to: AdminPath;
	activeOptions?: ActiveOptions;
	label: () => string;
	description: () => string;
	icon: LucideIcon;
	/** What opening it takes; null for personal pages any admin-area user may open. */
	permission: Permission | null;
	group: AdminGroup;
	/** Extra words the command palette matches (space-separated, localized). */
	keywords?: () => string;
	/** A tab of the section before it (Permissions beside Roles): the palette lists it, the sidebar doesn't. */
	tab?: true;
};

export const ADMIN_SECTIONS: ReadonlyArray<AdminSection> = [
	{
		...linkOptions({ to: "/admin/test-crud" }),
		label: m.admin_nav_test_crud,
		description: m.test_crud_admin_description,
		icon: DatabaseIcon,
		permission: "test-crud:read",
		group: "content",
		keywords: m.admin_keywords_test_crud,
	},
	// portfolio:start
	{
		...linkOptions({ to: "/admin/portfolio/profile" }),
		label: m.admin_nav_portfolio_profile,
		description: m.portfolio_admin_profile_description,
		icon: UserRoundIcon,
		permission: "portfolio:read",
		group: "portfolio",
		keywords: m.admin_keywords_portfolio_profile,
	},
	{
		...linkOptions({ to: "/admin/portfolio/projects" }),
		label: m.admin_nav_portfolio_projects,
		description: m.portfolio_admin_projects_description,
		icon: FolderKanbanIcon,
		permission: "portfolio:read",
		group: "portfolio",
		keywords: m.admin_keywords_portfolio_projects,
	},
	{
		...linkOptions({ to: "/admin/portfolio/journal" }),
		label: m.admin_nav_portfolio_posts,
		description: m.portfolio_admin_posts_description,
		icon: NotebookPenIcon,
		permission: "portfolio:read",
		group: "portfolio",
		keywords: m.admin_keywords_portfolio_posts,
	},
	{
		...linkOptions({ to: "/admin/portfolio/experience" }),
		label: m.admin_nav_portfolio_experience,
		description: m.portfolio_admin_experience_description,
		icon: BriefcaseIcon,
		permission: "portfolio:read",
		group: "portfolio",
		keywords: m.admin_keywords_portfolio_experience,
	},
	{
		...linkOptions({ to: "/admin/portfolio/skills" }),
		label: m.admin_nav_portfolio_skills,
		description: m.portfolio_admin_skills_description,
		icon: WrenchIcon,
		permission: "portfolio:read",
		group: "portfolio",
		keywords: m.admin_keywords_portfolio_skills,
	},
	{
		...linkOptions({ to: "/admin/portfolio/process" }),
		label: m.admin_nav_portfolio_process,
		description: m.portfolio_admin_process_description,
		icon: WorkflowIcon,
		permission: "portfolio:read",
		group: "portfolio",
		keywords: m.admin_keywords_portfolio_process,
	},
	{
		...linkOptions({ to: "/admin/portfolio/testimonials" }),
		label: m.admin_nav_portfolio_testimonials,
		description: m.portfolio_admin_testimonials_description,
		icon: QuoteIcon,
		permission: "portfolio:read",
		group: "portfolio",
		keywords: m.admin_keywords_portfolio_testimonials,
	},
	{
		...linkOptions({ to: "/admin/portfolio/messages" }),
		label: m.admin_nav_messages,
		description: m.messages_description,
		icon: InboxIcon,
		permission: "messages:read",
		group: "portfolio",
		keywords: m.admin_keywords_messages,
	},
	{
		...linkOptions({ to: "/admin/media" }),
		label: m.admin_nav_media,
		description: m.media_description,
		icon: ImagesIcon,
		permission: "media:read",
		group: "portfolio",
		keywords: m.admin_keywords_media,
	},
	// portfolio:end
	// apps:start
	{
		...linkOptions({ to: "/admin/apps" }),
		label: m.admin_nav_apps,
		description: m.apps_usage_description,
		icon: LayoutGridIcon,
		permission: "apps:read",
		group: "apps",
		keywords: m.admin_keywords_apps,
	},
	{
		...linkOptions({ to: "/admin/links" }),
		label: m.admin_nav_links,
		description: m.links_moderation_description,
		icon: Link2Icon,
		permission: "links:moderate",
		group: "apps",
		keywords: m.admin_keywords_links,
	},
	// apps:end
	// taskline:start
	{
		// Only on this exact path: the other Taskline sections are under it.
		...linkOptions({ to: "/admin/taskline", activeOptions: { exact: true } }),
		label: m.admin_nav_taskline,
		description: m.taskline_admin_overview_description,
		icon: GaugeIcon,
		permission: "taskline:read",
		group: "taskline",
		keywords: m.admin_keywords_taskline,
	},
	{
		...linkOptions({ to: "/admin/taskline/projects" }),
		label: m.admin_nav_taskline_projects,
		description: m.taskline_admin_projects_description,
		icon: SquareKanbanIcon,
		permission: "taskline:read",
		group: "taskline",
		keywords: m.admin_keywords_taskline_projects,
	},
	{
		...linkOptions({ to: "/admin/taskline/members" }),
		label: m.admin_nav_taskline_members,
		description: m.taskline_admin_members_description,
		icon: UsersRoundIcon,
		permission: "taskline:read",
		group: "taskline",
		keywords: m.admin_keywords_taskline_members,
	},
	{
		...linkOptions({ to: "/admin/taskline/workflows" }),
		label: m.admin_nav_taskline_workflows,
		description: m.taskline_admin_workflows_description,
		icon: ListChecksIcon,
		permission: "taskline:configure",
		group: "taskline",
		keywords: m.admin_keywords_taskline_workflows,
	},
	{
		...linkOptions({ to: "/admin/taskline/fields" }),
		label: m.admin_nav_taskline_fields,
		description: m.taskline_admin_fields_description,
		icon: TablePropertiesIcon,
		permission: "taskline:configure",
		group: "taskline",
		keywords: m.admin_keywords_taskline_fields,
	},
	{
		...linkOptions({ to: "/admin/taskline/automations" }),
		label: m.admin_nav_taskline_automations,
		description: m.taskline_admin_automations_description,
		icon: ZapIcon,
		permission: "taskline:configure",
		group: "taskline",
		keywords: m.admin_keywords_taskline_automations,
	},
	{
		...linkOptions({ to: "/admin/taskline/templates" }),
		label: m.admin_nav_taskline_templates,
		description: m.taskline_admin_templates_description,
		icon: LayoutTemplateIcon,
		permission: "taskline:configure",
		group: "taskline",
		keywords: m.admin_keywords_taskline_templates,
	},
	{
		...linkOptions({ to: "/admin/taskline/reports" }),
		label: m.admin_nav_taskline_reports,
		description: m.taskline_admin_reports_description,
		icon: ChartColumnIcon,
		permission: "taskline:read",
		group: "taskline",
		keywords: m.admin_keywords_taskline_reports,
	},
	{
		...linkOptions({ to: "/admin/taskline/activity" }),
		label: m.admin_nav_taskline_activity,
		description: m.taskline_admin_activity_description,
		icon: HistoryIcon,
		permission: "taskline:read",
		group: "taskline",
	},
	{
		...linkOptions({ to: "/admin/taskline/timesheets" }),
		label: m.admin_nav_taskline_timesheets,
		description: m.taskline_admin_timesheets_description,
		icon: TimerIcon,
		permission: "taskline:time",
		group: "taskline",
		keywords: m.admin_keywords_taskline_timesheets,
	},
	{
		...linkOptions({ to: "/admin/taskline/settings" }),
		label: m.admin_nav_taskline_settings,
		description: m.taskline_admin_settings_description,
		icon: SettingsIcon,
		permission: "taskline:configure",
		group: "taskline",
		keywords: m.admin_keywords_taskline_settings,
	},
	// taskline:end
	// marquee:start
	{
		// Only on this exact path: the other Marquee sections are under it.
		...linkOptions({ to: "/admin/marquee", activeOptions: { exact: true } }),
		label: m.admin_nav_marquee_overview,
		description: m.marquee_admin_overview_description,
		// Its own icon: a line marker belongs to one layer, and Taskline's ChartColumnIcon goes with it (0244).
		icon: ChartNoAxesColumnIcon,
		permission: "marquee:read",
		group: "marquee",
		keywords: m.admin_keywords_marquee_overview,
	},
	{
		...linkOptions({ to: "/admin/marquee/billboard" }),
		label: m.admin_nav_marquee_billboard,
		description: m.marquee_admin_billboard_description,
		icon: GalleryHorizontalIcon,
		permission: "marquee:read",
		group: "marquee",
		keywords: m.admin_keywords_marquee_billboard,
	},
	{
		...linkOptions({ to: "/admin/marquee/collections" }),
		label: m.admin_nav_marquee_collections,
		description: m.marquee_admin_collections_description,
		icon: LayersIcon,
		permission: "marquee:read",
		group: "marquee",
		keywords: m.admin_keywords_marquee_collections,
	},
	{
		...linkOptions({ to: "/admin/marquee/layout" }),
		label: m.admin_nav_marquee_layout,
		description: m.marquee_admin_layout_description,
		icon: RowsIcon,
		permission: "marquee:read",
		group: "marquee",
		keywords: m.admin_keywords_marquee_layout,
	},
	{
		...linkOptions({ to: "/admin/marquee/sources" }),
		label: m.admin_nav_marquee_sources,
		description: m.marquee_admin_sources_description,
		icon: ServerIcon,
		permission: "marquee:read",
		group: "marquee",
		keywords: m.admin_keywords_marquee_sources,
	},
	{
		...linkOptions({ to: "/admin/marquee/titles" }),
		label: m.admin_nav_marquee_titles,
		description: m.marquee_admin_takedowns_description,
		icon: BanIcon,
		permission: "marquee:read",
		group: "marquee",
		keywords: m.admin_keywords_marquee_titles,
	},
	{
		...linkOptions({ to: "/admin/marquee/reports" }),
		label: m.admin_nav_marquee_reports,
		description: m.marquee_admin_reports_description,
		icon: FlagIcon,
		permission: "marquee:read",
		group: "marquee",
		keywords: m.admin_keywords_marquee_reports,
	},
	{
		...linkOptions({ to: "/admin/marquee/settings" }),
		label: m.admin_nav_marquee_settings,
		description: m.marquee_admin_settings_description,
		icon: SlidersHorizontalIcon,
		permission: "marquee:read",
		group: "marquee",
		keywords: m.admin_keywords_marquee_settings,
	},
	{
		...linkOptions({ to: "/admin/marquee/player-lab" }),
		label: m.admin_nav_marquee_player_lab,
		description: m.marquee_lab_description,
		icon: FlaskConicalIcon,
		permission: "marquee:configure",
		group: "marquee",
		keywords: m.admin_keywords_marquee_player_lab,
	},
	// marquee:end
	// chaal:start
	{
		// Only on this exact path: the other Chaal sections are under it.
		...linkOptions({ to: "/admin/chaal", activeOptions: { exact: true } }),
		label: m.admin_nav_chaal_overview,
		description: m.chaal_admin_overview_description,
		icon: ChartNoAxesCombinedIcon,
		permission: "chaal:read",
		group: "chaal",
		keywords: m.admin_keywords_chaal_overview,
	},
	{
		...linkOptions({ to: "/admin/chaal/curation" }),
		label: m.admin_nav_chaal_curation,
		description: m.chaal_admin_curation_description,
		icon: StarIcon,
		permission: "chaal:read",
		group: "chaal",
		keywords: m.admin_keywords_chaal_curation,
	},
	{
		...linkOptions({ to: "/admin/chaal/settings" }),
		label: m.admin_nav_chaal_settings,
		description: m.chaal_admin_settings_description,
		icon: Settings2Icon,
		permission: "chaal:read",
		group: "chaal",
		keywords: m.admin_keywords_chaal_settings,
	},
	{
		// Connections and blocks, two tabs of one section (Task 79).
		...linkOptions({ to: "/admin/chaal/connections" }),
		label: m.admin_nav_chaal_connections,
		description: m.chaal_admin_connections_description,
		icon: PlugIcon,
		permission: "chaal:read",
		group: "chaal",
		keywords: m.admin_keywords_chaal_connections,
	},
	{
		...linkOptions({ to: "/admin/chaal/health" }),
		label: m.admin_nav_chaal_health,
		description: m.chaal_admin_health_description,
		icon: HeartPulseIcon,
		permission: "chaal:read",
		group: "chaal",
		keywords: m.admin_keywords_chaal_health,
	},
	{
		// Task 71's lab (decision 0254): connect Lichess, see the account and scopes, time the event stream.
		...linkOptions({ to: "/admin/chaal/lab" }),
		label: m.admin_nav_chaal_lab,
		description: m.chaal_lab_description,
		icon: FlaskRoundIcon,
		permission: "chaal:configure",
		group: "chaal",
		keywords: m.admin_keywords_chaal_lab,
	},
	// chaal:end
	// kharcha:start
	{
		// Only on this exact path: the other Kharcha sections are under it.
		...linkOptions({ to: "/admin/kharcha", activeOptions: { exact: true } }),
		label: m.admin_nav_kharcha_overview,
		description: m.kharcha_admin_overview_description,
		icon: ReceiptTextIcon,
		permission: "kharcha:read",
		group: "kharcha",
		keywords: m.admin_keywords_kharcha_overview,
	},
	{
		...linkOptions({ to: "/admin/kharcha/settings" }),
		label: m.admin_nav_kharcha_settings,
		description: m.kharcha_admin_settings_description,
		icon: SlidersVerticalIcon,
		permission: "kharcha:read",
		group: "kharcha",
		keywords: m.admin_keywords_kharcha_settings,
	},
	{
		...linkOptions({ to: "/admin/kharcha/senders" }),
		label: m.admin_nav_kharcha_senders,
		description: m.kharcha_admin_senders_description,
		icon: MailWarningIcon,
		permission: "kharcha:read",
		group: "kharcha",
		keywords: m.admin_keywords_kharcha_senders,
	},
	// kharcha:end
	{
		...linkOptions({ to: "/admin/users" }),
		label: m.admin_nav_users,
		description: m.users_description,
		icon: UsersIcon,
		permission: "users:read",
		group: "access",
		keywords: m.admin_keywords_users,
	},
	{
		// Current on its tab too (Permissions, under it).
		...linkOptions({ to: "/admin/roles" }),
		label: m.admin_nav_roles,
		description: m.roles_description,
		icon: ShieldCheckIcon,
		permission: "roles:read",
		group: "access",
	},
	{
		...linkOptions({ to: "/admin/roles/permissions" }),
		label: m.admin_nav_permissions,
		description: m.matrix_description,
		icon: KeyRoundIcon,
		permission: "roles:read",
		group: "access",
		tab: true,
	},
	{
		...linkOptions({ to: "/admin/audit" }),
		label: m.admin_nav_audit,
		description: m.audit_description,
		icon: ScrollTextIcon,
		permission: "audit:read",
		group: "system",
		keywords: m.admin_keywords_audit,
	},
	{
		...linkOptions({ to: "/admin/settings/appearance" }),
		label: m.admin_nav_appearance,
		description: m.appearance_description,
		icon: PaletteIcon,
		permission: null,
		group: "system",
		keywords: m.admin_keywords_appearance,
	},
	// @new-feature:admin-sections
];

/**
 * The sections a user holding `permissions` may open, in order. A product's pages sit under its
 * overview (its first section), whose layout asks for the overview's permission too: without it
 * none of them opens (`/admin/taskline/timesheets` needs taskline:read as well as taskline:time).
 */
export const permittedSections = (permissions: ReadonlyArray<Permission>) => {
	const may = (permission: Permission | null) => permission === null || permissions.includes(permission);
	const overview = (group: AdminGroup) =>
		ADMIN_PRODUCT_ICONS[group] ? ADMIN_SECTIONS.find((section) => section.group === group) : undefined;
	return ADMIN_SECTIONS.filter(
		(section) => may(section.permission) && may(overview(section.group)?.permission ?? null),
	);
};
