import "@tanstack/react-start/server-only";
import type { PartyPageData } from "@/features/marquee/party/types";
import type { WatchPageData } from "@/features/marquee/player/lib/watch-types";
import { db } from "@/server/db/client";
import type { MarqueePublic } from "../catalog/context";
import { partyPage } from "../party/service";
import { partyRealtime } from "../party/token";
import { playerViewer } from "../profiles/service";
import { failureClient, limitPlayback, viewerDayKey, viewerKind } from "./limits";
import { type PlayReport, type ProblemReport, recordPlay, reportProblem } from "./plays";
import { noteTitleFailure } from "./stats";
import { type WatchRequest, watchPage } from "./watch";

/**
 * The watch page's functions' services (PLAN 12.5, decision 0236): open to everyone, so each
 * takes `withMarqueePublic`'s context. Unconfigured, a page says so and a write does nothing.
 */

type Locale = "en" | "ne";

/** The watch page, for the browsing profile (its autoplay and players' language). */
export async function watchFor(ctx: MarqueePublic, request: WatchRequest, locale: Locale): Promise<WatchPageData> {
	if (!ctx.catalog) return { configured: false };
	return watchPage(ctx.catalog, db, request, await playerViewer(db, ctx.session), locale);
}

/** A party's page (Task 69a, decision 0243), for anyone holding its link. */
export async function partyFor(ctx: MarqueePublic, code: string, locale: Locale): Promise<PartyPageData> {
	if (!ctx.catalog) return { configured: false };
	return partyPage(ctx.catalog, db, partyRealtime(), code, await playerViewer(db, ctx.session), locale);
}

/**
 * A playback's measurements (`pd_play`), rate limited. A playback that has just failed also
 * counts against its source on this title (decision 0238), within its own limit; past it, the
 * failure still counts in the daily rollup.
 */
export async function recordPlayback(ctx: MarqueePublic, report: PlayReport): Promise<void> {
	if (!ctx.catalog) return;
	await limitPlayback(ctx.session, "play");
	const { failedNow, sourceId } = await recordPlay(
		db,
		ctx.catalog.services.controls,
		viewerKind(ctx.session),
		report,
		viewerDayKey(ctx.session),
	);
	if (!failedNow || !sourceId) return;
	const client = await failureClient(ctx.session);
	if (client) await noteTitleFailure(db, { sourceId, media: report.media, tmdbId: report.id }, client);
}

/** *Report a problem*, rate limited; an empty id when the catalogue is unconfigured. */
export async function reportFor(ctx: MarqueePublic, report: ProblemReport): Promise<{ id: string }> {
	if (!ctx.catalog) return { id: "" };
	await limitPlayback(ctx.session, "report");
	return reportProblem(db, ctx.catalog.services.controls, ctx.session?.user.id ?? null, report);
}
