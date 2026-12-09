/**
 * GET /api/cron/marquee: Marquee's daily job (src/server/marquee/cron.ts).
 *
 * Called by Vercel Cron (vercel.json) with `Authorization: Bearer <CRON_SECRET>`.
 * Without CRON_SECRET configured the route doesn't exist (404); a wrong token is 401
 * (`defineCron`, src/server/http/cron.ts).
 */
import { db } from "../db/client";
import { defineCron } from "../http/cron";
import { marqueeCronSteps } from "../marquee/cron";
import { marqueeControls, marqueeTmdb } from "../marquee/tmdb/store";

export default defineCron({
	name: "marquee",
	schedule: "30 2 * * *",
	steps: () => marqueeCronSteps(db, marqueeTmdb, { onRanked: marqueeControls.invalidate, controls: marqueeControls }),
}).nitro;
