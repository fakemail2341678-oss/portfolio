import { useRouter } from "@tanstack/react-router";
import { useSelector } from "@tanstack/react-store";
import type { DensityPreference, Preferences, TablePreferences } from "./preferences";

/** The router's preferences store (one per request on the server, one per tab in the browser). */
// learn:start hooks
export const usePreferencesStore = () => useRouter().options.context.preferences;

/** Subscribes to a slice of the preferences; re-renders only when that slice changes. */
export const usePreferences = <T>(selector: (preferences: Preferences) => T) =>
	useSelector(usePreferencesStore(), selector);

/** The theme preference and its setter. */
export const useTheme = () => {
	const store = usePreferencesStore();
	return { theme: usePreferences((state) => state.theme), setTheme: store.actions.setTheme };
};
// learn:end hooks

/** The theme and the Graphite presets (accent, radius, density), with their setters. */
export const useAppearance = () => {
	const { actions } = usePreferencesStore();
	return {
		theme: usePreferences((state) => state.theme),
		accent: usePreferences((state) => state.accent),
		radius: usePreferences((state) => state.radius),
		density: usePreferences((state) => state.density),
		setTheme: actions.setTheme,
		setAccent: actions.setAccent,
		setRadius: actions.setRadius,
		setDensity: actions.setDensity,
	};
};

/** Text size and motion (every signed-in user's, on the account page), with their setters. */
export const useDisplay = () => {
	const { actions } = usePreferencesStore();
	return {
		textSize: usePreferences((state) => state.textSize),
		motion: usePreferences((state) => state.motion),
		setTextSize: actions.setTextSize,
		setMotion: actions.setMotion,
	};
};

/** Whether the sidebar is open, and its setter. */
export const useSidebar = () => {
	const store = usePreferencesStore();
	const collapsed = usePreferences((state) => state.sidebarCollapsed);
	return {
		collapsed,
		setCollapsed: store.actions.setSidebarCollapsed,
		toggle: () => store.actions.setSidebarCollapsed(!collapsed),
	};
};

const NO_TABLE: TablePreferences = {};

/**
 * Persisted settings for one table (Test CRUD admin list and future tables).
 * `defaults.pageSize` applies until the user picks one.
 */
export const useTablePreferences = (tableId: string, defaults: { pageSize: number } = { pageSize: 20 }) => {
	const store = usePreferencesStore();
	const table = usePreferences((state) => state.tables[tableId] ?? NO_TABLE);
	const siteDensity = usePreferences((state) => state.density);
	const hiddenColumns = table.hiddenColumns ?? [];
	const shownColumns = table.shownColumns ?? [];
	return {
		pageSize: table.pageSize ?? defaults.pageSize,
		/** The rows' density: the table's own choice, or the site's preset. */
		density: table.density ?? siteDensity,
		setDensity: (density: DensityPreference) => store.actions.setTableDensity(tableId, density),
		hiddenColumns,
		/** A column the user hid is hidden, one they showed is shown; otherwise it's visible unless `defaultHidden`. */
		isColumnVisible: (column: string, defaultHidden = false) =>
			hiddenColumns.includes(column) ? false : shownColumns.includes(column) ? true : !defaultHidden,
		setPageSize: (pageSize: number) => store.actions.setTablePageSize(tableId, pageSize),
		setColumnVisible: (column: string, visible: boolean, defaultHidden = false) =>
			store.actions.setColumnVisible(tableId, column, visible, defaultHidden),
	};
};
