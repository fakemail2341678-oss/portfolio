import { Throttler } from "@tanstack/react-pacer";
import { useEffect, useRef, useState } from "react";
import type { Score } from "../../chess/lib/eval";
import type { Engine } from "../lib/engine";
import type { EngineLimits } from "../lib/limits";
import type { EngineInfo } from "../lib/uci";

/**
 * The engine on a page (PLAN 13.5, "Lifecycle"; decision 0263): one per page, started on
 * demand (the first `start()` downloads it, with progress), analysing the position shown
 * while it's on, paused while the tab is hidden, and ended when the page goes. The client
 * is a lazy import, so a page that never starts it never loads it.
 *
 * `skip` holds the local search back (a cloud eval already answers this position, or
 * fair play locks the engine); `limits` come from `ch_settings` (getChaalStatus).
 */
export type EngineLine = { multipv: number; depth: number; score: Score; pv: string[] };

export type EngineStatus = "off" | "loading" | "running" | "done" | "paused" | "failed";

export type EngineView = {
	status: EngineStatus;
	/** The download, 0–1, while loading. */
	progress: number;
	/** The position's lines, best first, for `fen` only. */
	lines: EngineLine[];
	depth: number;
	/** The finished search's best score (for the graph), with the FEN it belongs to. */
	settled: { fen: string; score: Score; depth: number } | null;
	start: () => void;
	stop: () => void;
};

/** How often lines reach React while the engine deepens: enough to read, not a render per line. */
const FLUSH_MS = 120;

export function useEngine({
	fen,
	limits,
	skip = false,
	createEngine: makeEngine,
}: {
	fen: string;
	limits: EngineLimits;
	skip?: boolean;
	/** Tests and stories pass their own; pages load the real one. */
	createEngine?: (onProgress: (loaded: number, total: number) => void) => Engine;
}): EngineView {
	const [on, setOn] = useState(false);
	const [status, setStatus] = useState<EngineStatus>("off");
	const [progress, setProgress] = useState(0);
	const [lines, setLines] = useState<{ fen: string; lines: EngineLine[] }>({ fen, lines: [] });
	const [settled, setSettled] = useState<EngineView["settled"]>(null);
	const [hidden, setHidden] = useState(false);
	const engine = useRef<Engine | null>(null);
	const [loaded, setLoaded] = useState(false);
	const starting = useRef(false);
	const gone = useRef(false);
	// The first one given is the one used: a new function each render mustn't start it again.
	const [factory] = useState(() => makeEngine);
	const hashMb = useRef(limits.hashMb);
	hashMb.current = limits.hashMb;

	// Ends the worker when the page goes.
	useEffect(() => {
		gone.current = false;
		return () => {
			gone.current = true;
			engine.current?.quit();
			engine.current = null;
		};
	}, []);

	// Paused while the tab is hidden: a phone in a pocket shouldn't search.
	useEffect(() => {
		const update = () => setHidden(document.visibilityState === "hidden");
		update();
		document.addEventListener("visibilitychange", update);
		return () => document.removeEventListener("visibilitychange", update);
	}, []);

	// Loads the engine the first time it's turned on (and again after it failed). Turned off
	// meanwhile it goes on loading: turned on again, it's there.
	useEffect(() => {
		if (!on || engine.current) return;
		setStatus("loading");
		if (starting.current) return;
		starting.current = true;
		setProgress(0);
		const failed = () => {
			starting.current = false;
			engine.current = null;
			if (gone.current) return;
			setLoaded(false);
			setStatus("failed");
		};
		const onProgress = (done: number, total: number) => setProgress(total > 0 ? Math.min(1, done / total) : 0);
		const load = factory
			? Promise.resolve(factory(onProgress))
			: import("../lib/engine").then(({ createEngine }) =>
					createEngine({
						hashMb: hashMb.current,
						onFail: failed,
						onProgress: ({ loaded: done, total }) => onProgress(done, total),
					}),
				);
		load
			.then(async (created) => {
				if (!gone.current) await created.ready;
				starting.current = false;
				if (gone.current) {
					created.quit();
					return;
				}
				engine.current = created;
				setProgress(1);
				setLoaded(true);
			})
			.catch(failed);
	}, [on, factory]);

	// Analyses the position shown while the engine is on, ready, visible and not held back.
	useEffect(() => {
		const current = engine.current;
		if (!on || !loaded || !current) return;
		if (hidden || skip) {
			current.stop();
			setStatus(hidden ? "paused" : "done");
			return;
		}
		const latest: EngineLine[] = [];
		// The lines reach React at most once per FLUSH_MS while the engine deepens, the last ones included.
		const flushes = new Throttler(() => setLines({ fen, lines: [...latest] }), {
			wait: FLUSH_MS,
			leading: false,
			trailing: true,
		});
		setStatus("running");
		setLines({ fen, lines: [] });
		const searched = fen;
		void current
			.analyse(fen, { multiPv: limits.multiPv, depth: limits.maxDepth }, (info: EngineInfo) => {
				// Each line is replaced as its next depth arrives (the others keep theirs meanwhile).
				latest[info.multipv - 1] = { multipv: info.multipv, depth: info.depth, score: info.score, pv: info.pv };
				flushes.maybeExecute();
			})
			.then((result) => {
				flushes.cancel();
				if (result.stopped) return;
				setLines({ fen: searched, lines: [...latest] });
				const best = latest[0];
				if (best) setSettled({ fen: searched, score: best.score, depth: best.depth });
				setStatus("done");
			});
		return () => flushes.cancel();
	}, [on, loaded, fen, hidden, skip, limits.multiPv, limits.maxDepth]);

	const shown = lines.fen === fen ? lines.lines.filter(Boolean) : [];
	return {
		status: on ? status : "off",
		progress,
		lines: shown,
		depth: shown[0]?.depth ?? 0,
		settled,
		start: () => setOn(true),
		stop: () => {
			setOn(false);
			engine.current?.stop();
			setStatus("off");
		},
	};
}
