import type { AppSlug } from "./lib/registry";

/** /admin/apps (decision 0187): guests now, and per app who has data and how many rows. */
export type AppsUsage = {
	/** Guest sessions alive now (each is deleted a week after it started). */
	guests: number;
	/** Accounts with data in any app, each counted once. */
	accounts: number;
	/** Per app; `parts` count rows that are something (shared, published), not added to `rows`. */
	apps: Array<{
		slug: AppSlug;
		accounts: number;
		guests: number;
		rows: Record<string, number>;
		parts?: Record<string, number>;
	}>;
	generatedAt: string;
};
