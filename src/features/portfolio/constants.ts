// No imports on purpose: the Drizzle schema (loaded by drizzle-kit, which knows
// neither path aliases nor Paraglide) shares these values with the app.

export const DISCIPLINES = ["product", "frontend", "backend", "platform", "ai"] as const;
export type Discipline = (typeof DISCIPLINES)[number];

/** How a number is shown: `formatMetric` (lib/format-metric.ts) turns these into localized text. */
export const METRIC_FORMATS = ["number", "compact", "percent", "multiplier", "plus", "ms", "seconds"] as const;
export type MetricFormat = (typeof METRIC_FORMATS)[number];

/** Generative cover art (components/primitives/cover-art.tsx): a motif and a glyph, seeded by the art seed. */
export const COVER_MOTIFS = ["grid", "orbit", "waves", "blocks", "type", "terrain", "signal"] as const;
export type CoverMotif = (typeof COVER_MOTIFS)[number];

export const ARCHITECTURE_TIERS = ["client", "edge", "service", "data"] as const;
export type ArchitectureTier = (typeof ARCHITECTURE_TIERS)[number];

export const CODE_LANGUAGES = ["ts", "tsx", "sql", "bash", "css"] as const;

/**
 * The browser UI's colours on the portfolio's pages (the `_site` layout's `staticData`) and
 * of the app's manifest, which opens on its home: Himal's --hm-ground in each theme,
 * oklch(0.975 0.006 235) and oklch(0.195 0.03 252) in himal.css (decision 0468).
 */
export const PORTFOLIO_THEME_COLORS = { light: "#f3f7fa", dark: "#0b1622" } as const;

/**
 * The products' screens a "Screens" block can show (decision 0342): each is a
 * set of files in public/portfolio/screens/<id>/ that `pnpm portfolio:screens`
 * takes from the running products (e2e/screens/portfolio-screens.spec.ts).
 */
export const PORTFOLIO_SCREENS = [
	"taskline-board",
	"taskline-list",
	"taskline-task",
	"kharcha-thread",
	"kharcha-expense",
	"kharcha-spend",
	"chaal-home",
	"chaal-puzzle",
	"chaal-analysis",
	"marquee-home",
	"marquee-title",
	"marquee-search",
	"notes-list",
	"links-list",
	"habits-overview",
	"forms-builder",
] as const;
export type PortfolioScreen = (typeof PORTFOLIO_SCREENS)[number];

/**
 * The pages with a social card of their own (decision 0343): public/portfolio/og/<page>/<locale>.png,
 * rendered by `pnpm portfolio:og` (e2e/screens/portfolio-og.spec.ts).
 */
export const PORTFOLIO_OG_PAGES = ["home", "work", "about", "journal", "contact"] as const;
export type PortfolioOgPage = (typeof PORTFOLIO_OG_PAGES)[number];

/** The case studies with a card of their own (og/work/<slug>/): the owner's projects (scripts/lib/portfolio-data). */
export const PORTFOLIO_OG_PROJECTS = [
	"taskline",
	"kharcha",
	"chaal",
	"marquee",
	"notes",
	"links",
	"habits",
	"forms",
] as const;

export const AVAILABILITY_STATUSES = ["open", "limited", "closed"] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

/** Projects and journal posts: drafts are seen only in the admin and in previews. */
export const PORTFOLIO_STATUSES = ["draft", "published"] as const;
export type PortfolioStatus = (typeof PORTFOLIO_STATUSES)[number];

/** The profile is one row with this id. */
export const PROFILE_ID = "profile";

/** preferences table ids (useTablePreferences) of the admin lists. */
export const PROJECTS_TABLE_ID = "portfolio-projects";
export const POSTS_TABLE_ID = "portfolio-posts";
export const MESSAGES_TABLE_ID = "portfolio-messages";

/** The messages inbox's views: everything not archived, only unread, the archive, or all. */
export const MESSAGE_STATES_FILTER = ["inbox", "unread", "archived", "all"] as const;
export type MessageStateFilter = (typeof MESSAGE_STATES_FILTER)[number];

/** The longest question "Ask about my work" takes (decision 0378): the form's limit and the route's. */
export const ASK_QUESTION_MAX = 500;

/** The journal's Atom feed (decision 0497), at /feed.xml and its localized forms. */
export const JOURNAL_FEED_PATH = "/feed.xml";
