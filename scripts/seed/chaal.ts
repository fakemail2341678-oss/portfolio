/**
 * Chaal's seed (decision 0303). Chaal's games, puzzles and players are Lichess's and a guest starts
 * with nothing, so there is no demo data to write; `--volume` fills the admin's blocks for
 * `pnpm db:explain` and the query budgets.
 *
 * Run by Node directly (type stripping): relative `.ts` imports only.
 */
import { type Seed, sqlStableId } from "./kit.ts";

/** The volume's blocks carry this reason, so `reset` finds them. */
const VOLUME_MARK = "seed:volume";

/** The Chaal seed: settings and demo data for `pnpm db:seed chaal`. */
export const chaalSeed: Seed = {
	name: "chaal",
	about: "Chaal: no demo data (the games are Lichess's); --volume fills the admin's blocks",
	needsPassword: false,
	run: async () => "nothing to write (the games are Lichess's)",
	reset: async (query) => {
		await query(`delete from "ch_block" where "reason" = $1`, [VOLUME_MARK]);
	},
	volume: async (query, size) => {
		const blocks = await query(
			`insert into "ch_block" ("id", "lichess_id", "reason", "created_at")
			 select ${sqlStableId("'volume-ch-block-' || g")}, 'volume-player-' || g, $2, now() - (g || ' minutes')::interval
			 from generate_series(1, $1::int) g
			 on conflict do nothing`,
			[size, VOLUME_MARK],
		);
		return `${blocks.rowCount ?? 0} blocks`;
	},
};
