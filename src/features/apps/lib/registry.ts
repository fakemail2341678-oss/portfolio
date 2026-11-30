import type { LinkOptions } from "@tanstack/react-router";
import { CalendarCheckIcon, ClipboardListIcon, Link2Icon, type LucideIcon, NotebookTextIcon } from "lucide-react";
import { CHAAL_NAME } from "@/features/chaal/lib/brand"; // @chaal
import { chaalLinks } from "@/features/chaal/links"; // @chaal
import { KHARCHA_NAME } from "@/features/kharcha/lib/brand"; // @kharcha
import { kharchaLinks } from "@/features/kharcha/links"; // @kharcha
import { MARQUEE_NAME } from "@/features/marquee/lib/brand"; // @marquee
import { marqueeLinks } from "@/features/marquee/links"; // @marquee
import type { Permission } from "@/features/rbac/lib/permissions";
import { TASKLINE_NAME } from "@/features/taskline/lib/brand"; // @taskline
import { tasklineLinks } from "@/features/taskline/links"; // @taskline
import { m } from "@/paraglide/messages";

/**
 * The showcase apps (decision 0187), what pages show of them: the /apps gallery, the
 * app switcher, the sitemap and /admin/apps read this list. The server half
 * (src/server/apps/registry.ts) holds each app's guest data and usage.
 *
 * An app lives at /apps/<slug>: a landing there (indexable) that becomes the app once
 * the visitor has a session, its inner pages private. A portfolio project links to it
 * by naming the slug in its "App" field. (Expenses moved into Kharcha, decision 0289.)
 */
export const APP_SLUGS = ["notes", "links", "habits", "forms"] as const;
export type AppSlug = (typeof APP_SLUGS)[number];

export type AppEntry = {
	slug: AppSlug;
	name: () => string;
	/** One line, for cards and menus. */
	tagline: () => string;
	/** A paragraph, for the landing page and its description. */
	description: () => string;
	icon: LucideIcon;
	/** Its letter in the apps' frame: G then this opens it (decision 0322). H is the gallery's. */
	goKey: "N" | "L" | "B" | "F";
	/** Labels of the row counts in /admin/apps (the keys of its usage `rows`). */
	rows: Record<string, () => string>;
};

export const APPS: ReadonlyArray<AppEntry> = [
	{
		slug: "notes",
		name: m.notes_name,
		tagline: m.notes_tagline,
		description: m.notes_description,
		icon: NotebookTextIcon,
		goKey: "N",
		rows: { notes: m.notes_usage_notes, shared: m.notes_usage_shared, images: m.notes_usage_images },
	},
	{
		slug: "links",
		name: m.links_name,
		tagline: m.links_tagline,
		description: m.links_description,
		icon: Link2Icon,
		goKey: "L",
		rows: { links: m.links_usage_links, clicks: m.links_usage_clicks },
	},
	{
		slug: "habits",
		name: m.habits_name,
		tagline: m.habits_tagline,
		description: m.habits_description,
		icon: CalendarCheckIcon,
		goKey: "B",
		rows: { habits: m.habits_usage_habits, checkins: m.habits_usage_checkins },
	},
	{
		slug: "forms",
		name: m.forms_name,
		tagline: m.forms_tagline,
		description: m.forms_description,
		icon: ClipboardListIcon,
		goKey: "F",
		rows: { forms: m.forms_usage_forms, published: m.forms_usage_published, responses: m.forms_usage_responses },
	},
];

/**
 * A product of its own, listed beside the apps (PLAN 15.2, "The apps list"; decision 0322):
 * the /apps gallery, the app switcher and /admin/apps show it, and it keeps its own
 * address (/app/<name>) and its own frame. Each entry sits in its layer's markers, so a
 * stripped layer's card goes with it. Its sitemap line is its layer's (src/server/seo/sitemap.ts).
 */
export type ProductEntry = {
	id: "taskline" | "marquee" | "chaal" | "kharcha";
	/** A brand, the same in both languages (0208). */
	name: string;
	/** One line, for the switcher. */
	tagline: () => string;
	/** A paragraph, for the gallery's card. */
	description: () => string;
	/** Its square icon in public/<id>/: its look is scoped to its own pages, so cards show the file. */
	icon: string;
	/** Its landing, which a signed-in user leaves for its home. */
	link: LinkOptions;
	/** Its admin overview, and what opening it takes. */
	admin: { link: LinkOptions; permission: Permission };
};

export const PRODUCTS: ReadonlyArray<ProductEntry> = [
	// taskline:start
	{
		id: "taskline",
		name: TASKLINE_NAME,
		tagline: m.taskline_apps_tagline,
		description: m.taskline_apps_description,
		icon: "/taskline/icon.svg",
		link: tasklineLinks.landing(),
		admin: { link: { to: "/admin/taskline" }, permission: "taskline:read" },
	},
	// taskline:end
	// kharcha:start
	{
		id: "kharcha",
		name: KHARCHA_NAME,
		tagline: m.kharcha_apps_tagline,
		description: m.kharcha_apps_description,
		icon: "/kharcha/icon.svg",
		link: kharchaLinks.landing(),
		admin: { link: { to: "/admin/kharcha" }, permission: "kharcha:read" },
	},
	// kharcha:end
	// marquee:start
	{
		id: "marquee",
		name: MARQUEE_NAME,
		tagline: m.marquee_apps_tagline,
		description: m.marquee_apps_description,
		icon: "/marquee/icon.svg",
		link: marqueeLinks.home(),
		admin: { link: { to: "/admin/marquee" }, permission: "marquee:read" },
	},
	// marquee:end
	// chaal:start
	{
		id: "chaal",
		name: CHAAL_NAME,
		tagline: m.chaal_apps_tagline,
		description: m.chaal_apps_description,
		icon: "/chaal/icon.svg",
		link: chaalLinks.home(),
		admin: { link: { to: "/admin/chaal" }, permission: "chaal:read" },
	},
	// chaal:end
];

/** An app's landing: /apps/<slug>. */
export const appPath = <S extends AppSlug>(slug: S) => `/apps/${slug}` as const;

export const isAppSlug = (value: string | null | undefined): value is AppSlug =>
	APP_SLUGS.some((slug) => slug === value);

export const appBySlug = (slug: AppSlug): AppEntry => {
	const app = APPS.find((entry) => entry.slug === slug);
	if (!app) throw new Error(`Unknown app: ${slug}`);
	return app;
};
