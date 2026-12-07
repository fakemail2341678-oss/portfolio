/**
 * Marquee's seed (decision 0303). Marquee's catalogue is TMDB's and a guest starts with nothing, so
 * there is no demo data to write; `--volume` fills the admin's reports and takedowns for
 * `pnpm db:explain` and the query budgets.
 *
 * Run by Node directly (type stripping): relative `.ts` imports only.
 */
import { type Seed, sqlStableId } from "./kit.ts";

/** The volume's rows carry this note or reason, so `reset` finds them. */
const VOLUME_MARK = "seed:volume";

/** The Marquee seed: settings and demo data for `pnpm db:seed marquee`. */
export const marqueeSeed: Seed = {
	name: "marquee",
	about: "Marquee: no demo data (the catalogue is TMDB's); --volume fills the admin's reports and takedowns",
	needsPassword: false,
	run: async () => "nothing to write (the catalogue is TMDB's)",
	reset: async (query) => {
		await query(`delete from "pd_report" where "note" = $1`, [VOLUME_MARK]);
		await query(`delete from "pd_blocked_title" where "reason" = $1`, [VOLUME_MARK]);
	},
	volume: async (query, size) => {
		const reports = await query(
			`insert into "pd_report" ("id", "kind", "media", "tmdb_id", "season", "episode", "note", "status", "created_at")
			 select ${sqlStableId("'volume-pd-report-' || g")},
				(array['not-playing', 'wrong-title', 'quality', 'audio-subtitles', 'ads', 'other'])[1 + g % 6],
				case when g % 3 = 0 then 'tv' else 'movie' end, 1000 + g % 5000,
				case when g % 3 = 0 then 1 + g % 5 end, case when g % 3 = 0 then 1 + g % 10 end, $2,
				(array['open', 'open', 'resolved', 'dismissed'])[1 + g % 4], now() - (g || ' minutes')::interval
			 from generate_series(1, $1::int) g
			 on conflict do nothing`,
			[size, VOLUME_MARK],
		);
		// One takedown per title: the volume's titles are ids no real catalogue read asks for.
		const takedowns = await query(
			`insert into "pd_blocked_title" ("id", "media", "tmdb_id", "reason", "created_at")
			 select ${sqlStableId("'volume-pd-takedown-' || g")}, case when g % 2 = 0 then 'tv' else 'movie' end,
				900000000 + g, $2, now() - (g || ' minutes')::interval
			 from generate_series(1, $1::int) g
			 on conflict do nothing`,
			[size, VOLUME_MARK],
		);
		return `${reports.rowCount ?? 0} reports, ${takedowns.rowCount ?? 0} takedowns`;
	},
};
