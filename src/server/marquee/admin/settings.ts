import "@tanstack/react-start/server-only";
import { eq, sql } from "drizzle-orm";
import type { AdminSettings, SettingsInput } from "@/features/marquee/admin/schema";
import { locales } from "@/paraglide/runtime";
import { changes } from "@/server/audit/record";
import { notFound, saveVersioned, singletonRow, withAudit } from "@/server/db/crud";
import { pdSettings } from "@/server/db/schema";
import type { Db, Tx } from "@/server/db/types";
import type { MarqueeAdminServices } from "./context";

/**
 * /admin/marquee/settings (PLAN Task 65, decision 0237): the one `pd_settings` row. The form
 * saves region, languages, the kids' cap and the banner from the version it opened at; the
 * kill switch and the purge are their own writes, so they never make an open form stale.
 */

const WHAT = "Marquee settings";
const ID = 1;

type Row = typeof pdSettings.$inferSelect;

const isLocale = (value: string): value is (typeof locales)[number] =>
	(locales as ReadonlyArray<string>).includes(value);

const toAdmin = (row: Row): AdminSettings => ({
	region: row.region,
	languages: row.languages.filter(isLocale),
	kidsCap: row.kidsCap,
	banner: row.banner ?? { en: "", ne: "" },
	playbackEnabled: row.playbackEnabled,
	adsEnabled: row.adsEnabled,
	cacheEpoch: row.cacheEpoch,
	sourceOrder: row.sourceOrder,
	updatedAt: String(row.version),
});

/** The row, made with its defaults if a database lost it (the migration inserts it). */
const settingsRow = (db: Db | Tx): Promise<Row> => singletonRow(db, pdSettings, ID, WHAT);

export const getSettings = async ({ db }: { db: Db }): Promise<AdminSettings> => toAdmin(await settingsRow(db));

const summary = (row: Row) => ({
	region: row.region,
	languages: row.languages,
	kidsCap: row.kidsCap,
	banner: row.banner?.en ?? "",
	bannerNe: row.banner?.ne ?? "",
});
const TARGET = { type: "marquee-settings" as const, id: "settings" };

export async function updateSettings(
	{ db, actor, controls }: MarqueeAdminServices,
	{ updatedAt, ...input }: SettingsInput,
): Promise<AdminSettings> {
	const saved = await withAudit(db, actor, async (tx, audit) => {
		const before = await settingsRow(tx);
		const banner = input.banner.en || input.banner.ne ? input.banner : null;
		const row = await saveVersioned(tx, pdSettings, {
			id: ID,
			version: Number(updatedAt),
			set: {
				region: input.region,
				// Kept in the app's order, so the first is predictable.
				languages: locales.filter((locale) => input.languages.includes(locale)),
				kidsCap: input.kidsCap,
				banner,
			},
			what: WHAT,
		});
		const changed = changes(summary(before), summary(row), ["region", "languages", "kidsCap", "banner", "bannerNe"]);
		if (changed) audit({ action: "marquee.settings.update", target: TARGET, ...changed });
		return row;
	});
	controls.invalidate();
	return toAdmin(saved);
}

/** One of the row's switches, its own audited write, so an open settings form stays current. */
async function setSwitch(
	{ db, actor, controls }: MarqueeAdminServices,
	field: "playbackEnabled" | "adsEnabled",
	action: "marquee.playback" | "marquee.ads",
	enabled: boolean,
): Promise<AdminSettings> {
	const saved = await withAudit(db, actor, async (tx, audit) => {
		const before = await settingsRow(tx);
		if (before[field] === enabled) return before;
		const [row] = await tx
			.update(pdSettings)
			.set({ [field]: enabled })
			.where(eq(pdSettings.id, ID))
			.returning();
		if (!row) throw notFound(WHAT);
		audit({ action, target: TARGET, before: { [field]: before[field] }, after: { [field]: enabled } });
		return row;
	});
	controls.invalidate();
	return toAdmin(saved);
}

/** The kill switch: off, no player loads anywhere within 30 s (this server at once). */
export const setPlayback = (services: MarqueeAdminServices, { enabled }: { enabled: boolean }) =>
	setSwitch(services, "playbackEnabled", "marquee.playback", enabled);

/**
 * The ads' switch (decision 0347): off, no ad script loads on any Marquee page and the push
 * worker unregisters itself, within 30 s on every server (this one at once).
 */
export const setAds = (services: MarqueeAdminServices, { enabled }: { enabled: boolean }) =>
	setSwitch(services, "adsEnabled", "marquee.ads", enabled);

/**
 * The sources' order (decision 0238): `auto` by the daily scores, `manual` the admin's.
 * Its own write, like the kill switch, so an open settings form stays current.
 */
export async function setSourceOrder(
	{ db, actor, controls }: MarqueeAdminServices,
	{ mode }: { mode: "auto" | "manual" },
): Promise<AdminSettings> {
	const saved = await withAudit(db, actor, async (tx, audit) => {
		const before = await settingsRow(tx);
		if (before.sourceOrder === mode) return before;
		const [row] = await tx.update(pdSettings).set({ sourceOrder: mode }).where(eq(pdSettings.id, ID)).returning();
		if (!row) throw notFound(WHAT);
		audit({
			action: "marquee.source.order",
			target: TARGET,
			before: { sourceOrder: before.sourceOrder },
			after: { sourceOrder: mode },
		});
		return row;
	});
	controls.invalidate();
	return toAdmin(saved);
}

/** Purges the catalogue cache everywhere: every cache key carries the epoch, so bumping it misses them all. */
export async function purgeCache({ db, actor, controls }: MarqueeAdminServices): Promise<AdminSettings> {
	const saved = await withAudit(db, actor, async (tx, audit) => {
		await settingsRow(tx);
		const [row] = await tx
			.update(pdSettings)
			.set({ cacheEpoch: sql`${pdSettings.cacheEpoch} + 1` })
			.where(eq(pdSettings.id, ID))
			.returning();
		if (!row) throw notFound(WHAT);
		audit({ action: "marquee.cache.purge", target: TARGET, after: { cacheEpoch: row.cacheEpoch } });
		return row;
	});
	controls.invalidate();
	return toAdmin(saved);
}
