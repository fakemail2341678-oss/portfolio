import { m } from "@/paraglide/messages";
import { formatTimeControl } from "../../chess/lib/clock";
import type { ChaalEventGame } from "../../live/lib/events";
import type { ChaalConnection } from "../../schema";
import type { SentChallenge } from "../hooks/use-challenge-stream";
import type { DeclineReason } from "../schema";
import { ONLINE_CLOCKS, ONLINE_DAYS, paceKey, paceOfKey } from "./controls";

/**
 * Online play's rules and words for the play hub (decision 0266): who can play, the choices'
 * options, and what a challenge, a pace or a game in progress says.
 */

/** Whether a connection can play now: not revoked, with play's scopes. */
export const canPlay = (connection: ChaalConnection | null | undefined): connection is ChaalConnection =>
	Boolean(connection && !connection.revoked && !connection.needsScopesFor.includes("play"));

/** The real-time clocks offered, as the pace choice lists them ("10+5"). */
export const clockOptions = () =>
	ONLINE_CLOCKS.map((clock) => ({ value: paceKey({ kind: "clock", clock }), label: formatTimeControl(clock) }));

/** The correspondence days offered ("3 d"). */
export const dayOptions = () =>
	ONLINE_DAYS.map((days) => ({
		value: paceKey({ kind: "days", days }),
		label: m.chaal_online_days_short({ days: String(days) }),
	}));

/** The sides a challenge can ask for. */
export const colorOptions = () => [
	{ value: "white" as const, label: m.chaal_white() },
	{ value: "random" as const, label: m.chaal_play_side_random() },
	{ value: "black" as const, label: m.chaal_black() },
];

/** The pace from the URL ("Play again"), when it reads and is offered here. */
export const initialPace = (key: string | undefined, fallback: string) => (key && paceOfKey(key) ? key : fallback);

/** A pace as the summary line says it: "10+5", "3 d". */
export function paceText(key: string): string {
	const pace = paceOfKey(key);
	if (!pace) return "";
	return pace.kind === "clock" ? formatTimeControl(pace.clock) : m.chaal_online_days_short({ days: String(pace.days) });
}

/** What a challenge sent from this page says while it waits, and how it ended. */
export function sentText(sent: SentChallenge, declinedReason: string | null): string {
	const name = sent.username;
	switch (sent.state) {
		case "sending":
			return m.chaal_challenge_sending({ name });
		case "waiting":
			return m.chaal_challenge_waiting({ name });
		case "accepted":
			return m.chaal_challenge_accepted({ name });
		case "declined":
			return declinedReason
				? `${m.chaal_challenge_declined({ name })} ${reasonText(declinedReason)}`
				: m.chaal_challenge_declined({ name });
		case "canceled":
			return m.chaal_challenge_canceled();
		case "expired":
			return m.chaal_challenge_expired({ name });
		default:
			return sent.end?.status === 404 ? m.chaal_challenge_no_player({ name }) : m.chaal_challenge_failed({ name });
	}
}

/** Lichess's reason keys in Chaal's words (its own translations aren't Chaal's messages). */
export function reasonText(key: string): string {
	const reasons: Readonly<Record<DeclineReason, () => string>> = {
		generic: m.chaal_decline_generic,
		later: m.chaal_decline_later,
		tooFast: m.chaal_decline_too_fast,
		tooSlow: m.chaal_decline_too_slow,
		timeControl: m.chaal_decline_time_control,
		rated: m.chaal_decline_rated,
		casual: m.chaal_decline_casual,
	};
	return (reasons[key as DeclineReason] ?? reasons.generic)();
}

/** Time left in short words: "2 d 4 h", "5 h 10 min", "12 min", "45 s". */
export function timeLeftText(seconds: number): string {
	const days = Math.floor(seconds / 86_400);
	const hours = Math.floor((seconds % 86_400) / 3_600);
	const minutes = Math.floor((seconds % 3_600) / 60);
	if (days > 0) return m.chaal_time_days_hours({ days: String(days), hours: String(hours) });
	if (hours > 0) return m.chaal_time_hours_minutes({ hours: String(hours), minutes: String(minutes) });
	if (minutes > 0) return m.chaal_time_minutes({ minutes: String(minutes) });
	return m.chaal_time_seconds({ seconds: String(Math.max(0, Math.floor(seconds))) });
}

/** A game's pace in a list: "Rapid · Rated", "Correspondence · Casual". */
export function gamePace(game: ChaalEventGame): string {
	const speeds: Readonly<Record<string, () => string>> = {
		blitz: m.chaal_speed_blitz,
		rapid: m.chaal_speed_rapid,
		classical: m.chaal_speed_classical,
		correspondence: m.chaal_speed_correspondence,
	};
	const speed = speeds[game.speed]?.() ?? game.speed;
	return `${speed} · ${game.rated ? m.chaal_online_rated() : m.chaal_online_casual()}`;
}
