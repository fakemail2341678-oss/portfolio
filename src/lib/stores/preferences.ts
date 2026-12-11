import { createStore } from "@tanstack/react-store";
import { z } from "zod";

/**
 * UI preferences (theme, Graphite presets, text size and motion, admin sidebar, table settings) in one TanStack Store.
 *
 * Persistence is cookies, not localStorage: the server reads them on every
 * request, so SSR renders the user's real theme / sidebar / page size and the
 * first client render matches it (no flash, no hydration mismatch). One store is
 * created per router (per request on the server, once in the browser) from the
 * cookies, see src/router.tsx. Cookie values are untrusted input and are parsed
 * with Zod; anything invalid falls back to the defaults.
 */

export const THEMES = ["light", "dark", "system"] as const;
/** One of THEMES. */
export type ThemePreference = (typeof THEMES)[number];

/** Graphite presets (src/styles/app.css): set on <html> as data-accent, data-radius and data-density. */
export const ACCENTS = ["indigo", "violet", "emerald", "amber", "rose"] as const;
/** One of ACCENTS. */
export type AccentPreference = (typeof ACCENTS)[number];
/** The corner radii a user can pick. */
export const RADII = ["sharp", "default", "round"] as const;
/** One of RADII. */
export type RadiusPreference = (typeof RADII)[number];
/** The densities a user can pick. */
export const DENSITIES = ["comfortable", "compact"] as const;
/** One of DENSITIES. */
export type DensityPreference = (typeof DENSITIES)[number];

/**
 * Text sizes, on <html data-text-size>: the root font size, so everything set in rem grows with
 * it, on top of the browser's own setting (app.css; decision 0477).
 */
export const TEXT_SIZES = ["default", "large", "larger"] as const;
/** One of TEXT_SIZES. */
export type TextSizePreference = (typeof TEXT_SIZES)[number];
/** Motion, on <html data-motion>: "system" follows the device's reduced-motion setting, "reduce" always reduces. */
export const MOTIONS = ["system", "reduce"] as const;
/** One of MOTIONS. */
export type MotionPreference = (typeof MOTIONS)[number];

/** The cookie each preference is kept in, so the server renders with it. */
export const PREFERENCE_COOKIES = {
	theme: "theme",
	accent: "accent",
	radius: "radius",
	density: "density",
	textSize: "text-size",
	motion: "motion",
	sidebar: "sidebar",
	tables: "table-prefs",
	analytics: "analytics-consent",
	singleKeys: "single-keys",
} as const;

/** Analytics consent. "unset" shows the banner; nothing is tracked unless "granted". */
export const ANALYTICS_CONSENT = ["unset", "granted", "denied"] as const;
/** One of ANALYTICS_CONSENT. */
export type AnalyticsConsent = (typeof ANALYTICS_CONSENT)[number];

/** The page sizes a table offers. */
export const PAGE_SIZES = [10, 20, 50, 100] as const;

const tablePreferencesSchema = z.object({
	pageSize: z
		.number()
		.refine((value) => (PAGE_SIZES as ReadonlyArray<number>).includes(value))
		.optional(),
	hiddenColumns: z.array(z.string().max(64)).max(50).optional(),
	/** Columns hidden until asked for (a column's `defaultHidden`) that the user showed. */
	shownColumns: z.array(z.string().max(64)).max(50).optional(),
	/** This table's row density; unset follows the site's density preset. */
	density: z.enum(DENSITIES).optional(),
});
/** One table's saved preferences: page size, which columns are hidden or shown, and row density. */
export type TablePreferences = z.infer<typeof tablePreferencesSchema>;

const tablesSchema = z.record(z.string().regex(/^[\w-]{1,64}$/), tablePreferencesSchema);

/** Every preference the user can set. */
export type Preferences = {
	theme: ThemePreference;
	accent: AccentPreference;
	radius: RadiusPreference;
	density: DensityPreference;
	textSize: TextSizePreference;
	motion: MotionPreference;
	sidebarCollapsed: boolean;
	tables: Record<string, TablePreferences>;
	analyticsConsent: AnalyticsConsent;
	/** Shortcuts of character keys alone (`C`, `?`, `G H`) answer (WCAG 2.1.4, decision 0311). */
	singleKeys: boolean;
};

/** The preferences of a visitor who set none. */
export const DEFAULT_PREFERENCES: Preferences = {
	theme: "system",
	accent: "indigo",
	radius: "default",
	density: "comfortable",
	textSize: "default",
	motion: "system",
	sidebarCollapsed: false,
	tables: {},
	analyticsConsent: "unset",
	singleKeys: true,
};

const parseJson = (text: string | undefined): unknown => {
	if (!text) return undefined;
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
};

/** Preferences from decoded cookie values (server: getCookies(); browser: parseCookieHeader(document.cookie)). */
// learn:start parse
export const parsePreferences = (cookies: Readonly<Record<string, string | undefined>>): Preferences => {
	const theme = z.enum(THEMES).safeParse(cookies[PREFERENCE_COOKIES.theme]);
	const accent = z.enum(ACCENTS).safeParse(cookies[PREFERENCE_COOKIES.accent]);
	const radius = z.enum(RADII).safeParse(cookies[PREFERENCE_COOKIES.radius]);
	const density = z.enum(DENSITIES).safeParse(cookies[PREFERENCE_COOKIES.density]);
	const textSize = z.enum(TEXT_SIZES).safeParse(cookies[PREFERENCE_COOKIES.textSize]);
	const motion = z.enum(MOTIONS).safeParse(cookies[PREFERENCE_COOKIES.motion]);
	const tables = tablesSchema.safeParse(parseJson(cookies[PREFERENCE_COOKIES.tables]));
	const consent = z.enum(["granted", "denied"]).safeParse(cookies[PREFERENCE_COOKIES.analytics]);
	return {
		theme: theme.success ? theme.data : DEFAULT_PREFERENCES.theme,
		accent: accent.success ? accent.data : DEFAULT_PREFERENCES.accent,
		radius: radius.success ? radius.data : DEFAULT_PREFERENCES.radius,
		density: density.success ? density.data : DEFAULT_PREFERENCES.density,
		textSize: textSize.success ? textSize.data : DEFAULT_PREFERENCES.textSize,
		motion: motion.success ? motion.data : DEFAULT_PREFERENCES.motion,
		sidebarCollapsed: cookies[PREFERENCE_COOKIES.sidebar] === "collapsed",
		tables: tables.success ? tables.data : DEFAULT_PREFERENCES.tables,
		analyticsConsent: consent.success ? consent.data : "unset",
		singleKeys: cookies[PREFERENCE_COOKIES.singleKeys] !== "off",
	};
};
// learn:end parse

/** "a=1; b=x%20y" -> { a: "1", b: "x y" }. Malformed encodings are kept raw. */
export const parseCookieHeader = (header: string): Record<string, string> => {
	const cookies: Record<string, string> = {};
	for (const part of header.split(";")) {
		const index = part.indexOf("=");
		if (index < 0) continue;
		const name = part.slice(0, index).trim();
		const raw = part.slice(index + 1).trim();
		if (!name || name in cookies) continue;
		try {
			cookies[name] = decodeURIComponent(raw);
		} catch {
			cookies[name] = raw;
		}
	}
	return cookies;
};

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Writes a preference cookie (browser only; readable by the server on the next request). */
// learn:start cookie
export const writePreferenceCookie = (name: string, value: string) => {
	if (typeof document === "undefined") return;
	const secure = window.location.protocol === "https:" ? "; Secure" : "";
	// biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not available in Firefox/Safari; these are non-sensitive UI preferences.
	document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${ONE_YEAR}; SameSite=Lax${secure}`;
};
// learn:end cookie

/** Deletes a preference cookie (browser only). */
export const clearPreferenceCookie = (name: string) => {
	if (typeof document === "undefined") return;
	// biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not available in Firefox/Safari; these are non-sensitive UI preferences.
	document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
};

/**
 * How big the tables' cookie may get, encoded: a browser drops a cookie over 4 KB without a
 * word, and every later change would then be lost on reload.
 */
const TABLES_COOKIE_BUDGET = 3_500;

/**
 * The tables' preferences with one table's changed, that table last (the most recent). Past the
 * budget the tables changed longest ago are forgotten: some ids are made per record (a form's
 * responses), so the list would otherwise only grow.
 */
const withTable = (
	tables: Preferences["tables"],
	tableId: string,
	update: (current: TablePreferences) => TablePreferences,
): Preferences["tables"] => {
	const { [tableId]: current, ...others } = tables;
	let entries = [...Object.entries(others), [tableId, update(current ?? {})] as const];
	const size = () => encodeURIComponent(JSON.stringify(Object.fromEntries(entries))).length;
	while (entries.length > 1 && size() > TABLES_COOKIE_BUDGET) entries = entries.slice(1);
	return Object.fromEntries(entries);
};

/** A preferences store; its actions update state and persist the matching cookie. */
// learn:start store
export const createPreferencesStore = (initial: Preferences) =>
	createStore(initial, ({ setState, get }) => {
		const persistTables = () => writePreferenceCookie(PREFERENCE_COOKIES.tables, JSON.stringify(get().tables));
		return {
			setTheme: (theme: ThemePreference) => {
				setState((state) => ({ ...state, theme }));
				writePreferenceCookie(PREFERENCE_COOKIES.theme, theme);
			},
			setAccent: (accent: AccentPreference) => {
				setState((state) => ({ ...state, accent }));
				writePreferenceCookie(PREFERENCE_COOKIES.accent, accent);
			},
			setRadius: (radius: RadiusPreference) => {
				setState((state) => ({ ...state, radius }));
				writePreferenceCookie(PREFERENCE_COOKIES.radius, radius);
			},
			setDensity: (density: DensityPreference) => {
				setState((state) => ({ ...state, density }));
				writePreferenceCookie(PREFERENCE_COOKIES.density, density);
			},
			setTextSize: (textSize: TextSizePreference) => {
				setState((state) => ({ ...state, textSize }));
				writePreferenceCookie(PREFERENCE_COOKIES.textSize, textSize);
			},
			setMotion: (motion: MotionPreference) => {
				setState((state) => ({ ...state, motion }));
				writePreferenceCookie(PREFERENCE_COOKIES.motion, motion);
			},
			setSidebarCollapsed: (sidebarCollapsed: boolean) => {
				setState((state) => ({ ...state, sidebarCollapsed }));
				writePreferenceCookie(PREFERENCE_COOKIES.sidebar, sidebarCollapsed ? "collapsed" : "open");
			},
			/** "unset" brings the banner back (cookie removed); the choice itself is remembered for a year. */
			setAnalyticsConsent: (analyticsConsent: AnalyticsConsent) => {
				setState((state) => ({ ...state, analyticsConsent }));
				if (analyticsConsent === "unset") clearPreferenceCookie(PREFERENCE_COOKIES.analytics);
				else writePreferenceCookie(PREFERENCE_COOKIES.analytics, analyticsConsent);
			},
			/** Single-key shortcuts on or off; only "off" is stored, so the default can change. */
			setSingleKeys: (singleKeys: boolean) => {
				setState((state) => ({ ...state, singleKeys }));
				if (singleKeys) clearPreferenceCookie(PREFERENCE_COOKIES.singleKeys);
				else writePreferenceCookie(PREFERENCE_COOKIES.singleKeys, "off");
			},
			/** One table's rows, compact or comfortable, whatever the site's preset (decision 0310). */
			setTableDensity: (tableId: string, density: DensityPreference) => {
				setState((state) => ({ ...state, tables: withTable(state.tables, tableId, (t) => ({ ...t, density })) }));
				persistTables();
			},
			setTablePageSize: (tableId: string, pageSize: number) => {
				setState((state) => ({ ...state, tables: withTable(state.tables, tableId, (t) => ({ ...t, pageSize })) }));
				persistTables();
			},
			/** A `defaultHidden` column is remembered as shown, the others as hidden (only what differs from the default). */
			setColumnVisible: (tableId: string, column: string, visible: boolean, defaultHidden = false) => {
				setState((state) => ({
					...state,
					tables: withTable(state.tables, tableId, (t) => {
						const hidden = new Set(t.hiddenColumns ?? []);
						const shown = new Set(t.shownColumns ?? []);
						if (visible) hidden.delete(column);
						else if (!defaultHidden) hidden.add(column);
						if (visible && defaultHidden) shown.add(column);
						else shown.delete(column);
						const next = { ...t, hiddenColumns: [...hidden] };
						return shown.size > 0 || t.shownColumns ? { ...next, shownColumns: [...shown].slice(-50) } : next;
					}),
				}));
				persistTables();
			},
		};
	});
// learn:end store

/** The preferences store's type. */
export type PreferencesStore = ReturnType<typeof createPreferencesStore>;
