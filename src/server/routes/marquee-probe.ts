/**
 * GET and POST /api/marquee/probe: Marquee's daily source probe (src/server/marquee/player/probe.ts,
 * decision 0238). `scripts/probe-sources.ts` reads what to probe and posts what it saw, with
 * `Authorization: Bearer <MARQUEE_PROBE_SECRET>`. Without MARQUEE_PROBE_SECRET the route is a 404;
 * a wrong token is a 401.
 */
import { db } from "../db/client";
import { serverEnv } from "../env";
import { defineApiRoute } from "../http/api-route";
import { probeRoute } from "../marquee/player/probe";
import { marqueeControls } from "../marquee/tmdb/store";

export default defineApiRoute(
	probeRoute({
		db,
		controls: marqueeControls,
		secret: serverEnv.MARQUEE_PROBE_SECRET,
		base: serverEnv.MARQUEE_PLAYER_BASE,
	}),
).nitro;
