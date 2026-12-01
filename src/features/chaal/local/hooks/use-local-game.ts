import { Debouncer } from "@tanstack/react-pacer";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { type ClockState, remaining } from "../../chess/lib/clock";
import { type Color, type GameResult, opposite, type PlayedMove, play, turnOf } from "../../chess/lib/rules";
import type { Engine } from "../../engine/lib/engine";
import { chaalKeys } from "../../keys";
import { forgetSentGames, writeBrowserGame } from "../lib/browser";
import {
	addLocalMove,
	canTakeBack,
	computerToMove,
	endLocalGame,
	fenOf,
	flagResult,
	isOver,
	resignResult,
	stateOf,
	takeBack,
	toRecord,
} from "../lib/game";
import { chaalLocalMutations } from "../queries";
import type { LocalEndReason, LocalGame, LocalGameRecord } from "../types";

/**
 * A local game being played (PLAN Task 76, decision 0265): the game, its two clocks on a
 * monotonic time, the computer's moves, and saving as it goes. Pages render from it and
 * call its actions; the board's moves come in already played (`onMove`).
 *
 * - **Clocks** run from the first move (the side that moved gets its increment), stop
 *   when the game ends or is paused, and a flag ends it (`flagResult`). They wait while the
 *   computer can't move (it's loading, it failed, or fair play locks it). A game opened
 *   again with a clock starts paused, on the times it was left with: "Continue" starts the
 *   side to move.
 * - **The computer** (engine games) is Stockfish in a worker, loaded when the page opens
 *   (`await import()`), asked for a move at the game's level whenever it's its turn, and
 *   held while paused or while fair play locks the engine. It never shows a score.
 * - **Saving:** without a session, to this browser at once; with one, to the account
 *   after the moves settle (and at once when the game ends or the page goes), falling back
 *   to this browser when the server can't be reached (the frame imports it later). A page
 *   that goes leaves what the account hasn't confirmed in this browser too: the browser may
 *   drop its last call.
 */

/** The computer's move shows no sooner than this after the player's, so it reads as a reply. */
const COMPUTER_MIN_MS = 350;
/** How long moves settle before a session's game is written. */
const SAVE_DEBOUNCE_MS = 700;

export type ComputerStatus = "off" | "loading" | "thinking" | "waiting" | "failed";

export type LocalGameView = {
	game: LocalGame;
	fen: string;
	clock: ClockState | null;
	/** Paused with a clock: the board waits for "Continue". */
	paused: boolean;
	computer: { status: ComputerStatus; progress: number };
	/** A draw the side to move may claim now. */
	claim: "threefold" | "fifty" | null;
	canTakeBack: boolean;
	/** Whose move the screen waits for: a person's (the board takes it) or nobody's. */
	movable: Color | null;
	move: (played: PlayedMove) => void;
	takeBack: () => void;
	resign: (side: Color) => void;
	agreeDraw: () => void;
	claimDraw: () => void;
	pause: () => void;
	resume: () => void;
};

const now = () => performance.now();

/** The clocks as the game left them; none running until a move or "Continue". */
const clockOf = (game: LocalGame): ClockState | null =>
	game.clocks ? { white: game.clocks.white, black: game.clocks.black, running: null, since: 0 } : null;

/** The clocks stopped at `at`, with the running side's time taken off. */
const stopped = (state: ClockState, at: number): ClockState =>
	state.running ? { ...state, [state.running]: remaining(state, state.running, at), running: null, since: at } : state;

const clocksOf = (state: ClockState | null) => (state ? { white: state.white, black: state.black } : null);

/** The game on the times its clocks stand at: what a pause, or the page going, keeps of them. */
const keptClocks = (game: LocalGame, state: ClockState): LocalGame => ({
	...game,
	clocks: { white: Math.round(state.white), black: Math.round(state.black) },
	updatedAt: new Date().toISOString(),
});

export function useLocalGame({
	initial,
	signedIn,
	locked = false,
	createEngine: makeEngine,
}: {
	initial: LocalGame;
	signedIn: boolean;
	/** Fair play: the computer waits while a real-time game on Lichess runs. */
	locked?: boolean;
	/** Tests and stories pass their own; pages load the real one. */
	createEngine?: () => Engine;
}): LocalGameView {
	const [game, setGame] = useState(initial);
	const [clock, setClock] = useState<ClockState | null>(() => clockOf(initial));
	const fen = fenOf(game);
	const turn = turnOf(fen);
	const over = isOver(game);
	const isEngineGame = initial.mode === "engine";
	const computerTurn = computerToMove(game);
	const [ready, setReady] = useState(false);
	// The computer's turn and it can't move: its clock waits for it, with no "Continue" to press.
	const held = isEngineGame && computerTurn && (!ready || locked);
	const paused = Boolean(clock && clock.running === null && game.moves.length > 0 && !over && !held);

	// The latest state for what outlives a render (the computer's reply, the flag's timer):
	// written by every change at once, so a callback never acts on an older position.
	const latest = useRef({ game, clock });
	const engine = useRef<Engine | null>(null);
	const [actions] = useState(() => createActions(latest, setGame, setClock, engine));

	// A flag falls: checked every 100 ms while a clock runs.
	useEffect(() => {
		if (!clock?.running || over) return;
		// timer: the flag's check, a clock's tick and not a debounce or a throttle.
		const timer = setInterval(() => {
			const state = latest.current.clock;
			if (!state?.running) return;
			const at = now();
			if (remaining(state, state.running, at) > 0) return;
			const flagged = state.running;
			const { result, reason } = flagResult(fenOf(latest.current.game), flagged);
			const frozen = { ...stopped(state, at), [flagged]: 0 };
			actions.apply(endLocalGame(latest.current.game, result, reason, new Date(), clocksOf(frozen)), frozen);
		}, 100);
		return () => clearInterval(timer);
	}, [clock?.running, over, actions]);

	// The computer: loaded when an engine game opens, quit when the page goes.
	const [computer, setComputer] = useState<{ status: ComputerStatus; progress: number }>({
		status: initial.mode === "engine" ? "loading" : "off",
		progress: 0,
	});
	// The first one given is the one used: a new function each render mustn't restart the engine.
	const [factory] = useState(() => makeEngine);
	useEffect(() => {
		if (!isEngineGame) return;
		let cancelled = false;
		const load = factory
			? Promise.resolve(factory())
			: import("../../engine/lib/engine").then(({ createEngine }) =>
					createEngine({
						onFail: () => {
							if (cancelled) return;
							engine.current = null;
							setReady(false);
							setComputer({ status: "failed", progress: 0 });
						},
						onProgress: ({ loaded, total }) =>
							setComputer((value) => ({ ...value, progress: total > 0 ? Math.min(1, loaded / total) : 0 })),
					}),
				);
		load
			.then(async (created) => {
				if (cancelled) {
					created.quit();
					return;
				}
				engine.current = created;
				await created.ready;
				if (!cancelled) setReady(true);
			})
			.catch(() => {
				if (!cancelled) setComputer({ status: "failed", progress: 0 });
			});
		return () => {
			cancelled = true;
			engine.current?.quit();
			engine.current = null;
		};
	}, [isEngineGame, factory]);

	useEffect(() => {
		if (!held || !latest.current.clock?.running) return;
		actions.hold();
		return () => actions.resume();
	}, [held, actions]);

	useEffect(() => {
		const current = engine.current;
		if (!isEngineGame || !ready || !current) return;
		if (!computerTurn) {
			setComputer({ status: "waiting", progress: 1 });
			return;
		}
		if (paused || locked) {
			setComputer({ status: "waiting", progress: 1 });
			return;
		}
		let cancelled = false;
		const asked = fen;
		const started = now();
		setComputer({ status: "thinking", progress: 1 });
		void current.bestMove(asked, { level: latest.current.game.level ?? 1 }).then(async (result) => {
			if (cancelled || result.stopped || !result.bestMove) return;
			const wait = COMPUTER_MIN_MS - (now() - started);
			if (wait > 0) {
				// timer: the computer's least thinking time (a reply never lands the instant a move is made), one delay.
				await new Promise((resolve) => setTimeout(resolve, wait));
			}
			if (cancelled || fenOf(latest.current.game) !== asked) return;
			const played = play(asked, result.bestMove);
			if (played) actions.move(played);
		});
		return () => {
			cancelled = true;
			current.stop();
		};
	}, [isEngineGame, ready, computerTurn, fen, paused, locked, actions]);

	// Saving: each change after the first render.
	const save = useGameSaver(signedIn);
	const first = useRef(true);
	useEffect(() => {
		if (first.current) {
			first.current = false;
			return;
		}
		save.queue(toRecord(game), isOver(game));
	}, [game, save.queue]);
	useEffect(() => save.flush, [save.flush]);

	// The page going away (a closed tab, a phone switching apps) keeps the game as it stands:
	// what waits to be written, and the time used since the last move.
	useEffect(() => {
		const leave = () => {
			const { game: current, clock: state } = latest.current;
			const runs = state?.running && !isOver(current);
			save.leave(toRecord(runs ? keptClocks(current, stopped(state, now())) : current), Boolean(runs));
		};
		const onHide = () => {
			if (document.visibilityState === "hidden") leave();
		};
		window.addEventListener("pagehide", leave);
		document.addEventListener("visibilitychange", onHide);
		return () => {
			window.removeEventListener("pagehide", leave);
			document.removeEventListener("visibilitychange", onHide);
		};
	}, [save.leave]);

	const state = stateOf(game);
	const humans: Color | null = over || paused ? null : game.mode === "board" ? turn : turn === game.color ? turn : null;
	return {
		game,
		fen,
		clock,
		paused,
		computer: isEngineGame ? computer : { status: "off", progress: 0 },
		claim: humans ? state.claim : null,
		canTakeBack: canTakeBack(game) && !paused,
		movable: humans,
		move: actions.move,
		takeBack: actions.takeBack,
		resign: actions.resign,
		agreeDraw: actions.agreeDraw,
		claimDraw: actions.claimDraw,
		pause: actions.pause,
		resume: actions.resume,
	};
}

type Latest = { current: { game: LocalGame; clock: ClockState | null } };

/** The game's actions, made once: they read and write through `latest`, never a render's copy. */
function createActions(
	latest: Latest,
	setGame: (game: LocalGame) => void,
	setClock: (clock: ClockState | null) => void,
	engine: { current: Engine | null },
) {
	const apply = (next: LocalGame, nextClock: ClockState | null) => {
		latest.current = { game: next, clock: nextClock };
		setGame(next);
		setClock(nextClock);
	};
	const end = (result: GameResult, reason: LocalEndReason) => {
		const { game: current, clock: running } = latest.current;
		const frozen = running ? stopped(running, now()) : null;
		apply(endLocalGame(current, result, reason, new Date(), clocksOf(frozen)), frozen);
	};
	return {
		apply,
		move: (played: PlayedMove) => {
			const { game: current, clock: running } = latest.current;
			if (isOver(current) || played.fen === fenOf(current)) return;
			const at = now();
			let nextClock = running;
			if (current.clock && running) {
				const mover = turnOf(fenOf(current));
				const left =
					(running.running === mover ? remaining(running, mover, at) : running[mover]) + current.clock.increment * 1000;
				nextClock = { ...running, [mover]: left, running: opposite(mover), since: at };
			}
			const next = addLocalMove(current, played, clocksOf(nextClock), new Date());
			apply(next, isOver(next) && nextClock ? stopped(nextClock, at) : nextClock);
		},
		takeBack: () => {
			const { game: current, clock: running } = latest.current;
			if (!canTakeBack(current)) return;
			engine.current?.stop();
			const next = takeBack(current, new Date());
			const nextClock =
				running && next.clocks
					? {
							white: next.clocks.white,
							black: next.clocks.black,
							// Clocks run from the first move: with none left, they wait for one.
							running: running.running && next.moves.length > 0 ? turnOf(fenOf(next)) : null,
							since: now(),
						}
					: running;
			apply(next, nextClock);
		},
		resign: (side: Color) => end(resignResult(side), "resign"),
		agreeDraw: () => end("1/2-1/2", "agreement"),
		claimDraw: () => {
			const claim = stateOf(latest.current.game).claim;
			if (claim) end("1/2-1/2", claim);
		},
		pause: () => {
			const { game: current, clock: running } = latest.current;
			if (!running?.running) return;
			const frozen = stopped(running, now());
			apply(keptClocks(current, frozen), frozen);
		},
		/** Stops the clocks without a pause of the player's: they go on by themselves (`resume`). */
		hold: () => {
			const running = latest.current.clock;
			if (running?.running) apply(latest.current.game, stopped(running, now()));
		},
		resume: () => {
			const { game: current, clock: running } = latest.current;
			if (running && !running.running && current.moves.length > 0 && !isOver(current)) {
				apply(current, { ...running, running: turnOf(fenOf(current)), since: now() });
			}
		},
	};
}

/**
 * Writes a game where it lives: this browser without a session (at once), the account with
 * one (debounced; at once for a finished game or when the page goes) through the write hook,
 * one save after another (decision 0336), and the browser again if the account's write fails,
 * or might not finish before the page has gone.
 */
function useGameSaver(signedIn: boolean) {
	const queryClient = useQueryClient();
	const session = useRef(signedIn);
	session.current = signedIn;
	/** The last record queued that the account hasn't answered. */
	const unsaved = useRef<LocalGameRecord | null>(null);
	const save = useCrudMutation(
		{
			...chaalLocalMutations.save(),
			onSuccess: (_summary, record) => {
				if (unsaved.current?.updatedAt === record.updatedAt) unsaved.current = null;
				// A copy a page that was going left here: the account has it.
				forgetSentGames([record]);
			},
		},
		{
			invalidate: [chaalKeys.localGames()],
			// Kept here until a page with the session imports it (useImportLocalGames).
			onFailure: (_error, record) => writeBrowserGame(record),
		},
	);
	// The debouncer is made once; it sends through the hook of the latest render.
	const sending = useRef(save.mutate);
	sending.current = save.mutate;

	const [api] = useState(() => {
		const send = (record: LocalGameRecord) => {
			queryClient.setQueryData(chaalKeys.localGame(record.id), record);
			sending.current(record);
		};
		// The latest record waits for a pause in the moves; flush() sends it at once.
		const saving = new Debouncer(send, { wait: SAVE_DEBOUNCE_MS });
		const flush = () => saving.flush();
		const queue = (record: LocalGameRecord, now: boolean) => {
			if (!session.current) {
				writeBrowserGame(record);
				return;
			}
			unsaved.current = record;
			saving.maybeExecute(record);
			if (now) flush();
		};
		const leave = (record: LocalGameRecord, changed: boolean) => {
			if (!changed && !unsaved.current) return;
			// Here first: this is done even if the call below never is.
			writeBrowserGame(record);
			if (!session.current) return;
			unsaved.current = record;
			saving.maybeExecute(record);
			flush();
		};
		return { queue, flush, leave };
	});

	return api;
}
