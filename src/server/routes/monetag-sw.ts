/**
 * GET /sw.js: Monetag's push-notification service worker (decision 0301), as the `sw.js`
 * Monetag gives for the push zone: its options, then Monetag's own worker script. Served by
 * a route, not a file in public/, so the zone comes from MONETAG_PUSH_DOMAIN and
 * MONETAG_PUSH_ZONE and a deployment without them has no worker (404).
 *
 * At the site's root because Monetag's tag registers it there: its scope is the whole site.
 * Monetag's tag registers it only on Marquee's ad pages, after consent; withdrawing consent or
 * switching to a kids' profile unregisters it (src/lib/ads/monetag.ts). While the admin's ads
 * switch is off (decision 0347) it serves a worker that unregisters itself: the browser checks
 * the worker on its next visit, so a visitor who allowed push stops getting it.
 */
import { AppError } from "@/lib/errors";
import { serverEnv } from "../env";
import { defineApiRoute } from "../http/api-route";
import { errorFields, log } from "../log";
import { marqueeAdsEnabled } from "../marquee/catalog/context"; // @marquee

/** The admins' ads switches (decision 0347): every one on, or the worker unregisters itself. */
const SWITCHES: ReadonlyArray<() => Promise<boolean>> = [
	marqueeAdsEnabled, // @marquee
];

/** A worker that takes itself away: what a browser that registered the push worker gets while ads are off. */
export const UNREGISTER_WORKER = [
	'self.addEventListener("install", () => self.skipWaiting());',
	'self.addEventListener("activate", (event) => event.waitUntil(self.registration.unregister()));',
	"",
].join("\n");

/** Whether every switch is on; a switch that can't be read counts as on (the env still decides). */
const switchedOn = async (): Promise<boolean> => {
	const answers = await Promise.all(
		SWITCHES.map((on) =>
			on().catch((error: unknown) => {
				log("warn", "ads switch unreadable", errorFields(error));
				return true;
			}),
		),
	);
	return answers.every(Boolean);
};

/** The worker Monetag's push format runs: the same three lines as its downloadable sw.js. */
export const pushWorker = (domain: string, zone: string) =>
	[
		`self.options = ${JSON.stringify({ domain, zoneId: Number(zone) })};`,
		`self.lary = "";`,
		`importScripts(${JSON.stringify(`https://${domain}/act/files/service-worker.min.js?r=sw`)});`,
		"",
	].join("\n");

export default defineApiRoute({
	name: "monetag-sw",
	methods: ["GET"],
	handler: async () => {
		const domain = serverEnv.MONETAG_PUSH_DOMAIN;
		const zone = serverEnv.MONETAG_PUSH_ZONE;
		if (!domain || !zone) throw new AppError("NOT_FOUND", "Push ads are not configured");
		const body = (await switchedOn()) ? pushWorker(domain, zone) : UNREGISTER_WORKER;
		return new Response(body, {
			headers: {
				"content-type": "text/javascript; charset=utf-8",
				// The browser checks a worker for updates itself; this keeps a changed zone from waiting a day.
				"cache-control": "public, max-age=0, must-revalidate",
			},
		});
	},
}).nitro;
