import type { TournamentStatus } from "../schema";

/** How often a tournament being played is read again. */
export const PLAYED_MS = 10_000;
/** A tournament not started yet is asked about again at its start, at most this long apart. */
const WAITING_MAX_MS = 5 * 60_000;

/**
 * When a tournament is asked about again: every 10 s while it's played; before, at its start
 * (Swiss: its next round), and never sooner than 10 s or later than 5 min; never once it's over.
 */
export function tournamentPoll(status: TournamentStatus | undefined, startsAt: number | null, now: number) {
	if (status === "started") return PLAYED_MS;
	if (status !== "created") return false;
	const until = startsAt === null ? WAITING_MAX_MS : startsAt - now;
	return Math.min(WAITING_MAX_MS, Math.max(PLAYED_MS, until));
}
