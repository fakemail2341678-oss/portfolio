import { useRouterState } from "@tanstack/react-router";
import { useEffect, useSyncExternalStore } from "react";
import { useShortcuts } from "@/hooks/use-shortcuts";
import { m } from "@/paraglide/messages";
import { useChaalPreferences, useSaveChaalPreferences } from "../../settings/hooks/use-preferences";

/** A page where a game is played: a game on Lichess or a local one (either language's path). */
export const PLAY_PAGE = /^(\/ne)?\/app\/chaal\/(game|local)\/[^/]+\/?$/;

/** What a game's page shows that isn't a game being played (one that ended, a replay, someone else's). */
let stopped = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};
const notStopped = () => stopped === 0;
// The server's first paint takes a game's page for a game being played, as the page usually is.
const assumePlaying = () => true;

/**
 * Says, while `showing`, that a game's page shows no game being played: zen's frame gives its
 * bars back, as there's no "Exit zen" on such a page (a finished game, a replay, a game being
 * watched, a game that isn't there).
 */
export function useNotPlaying(showing: boolean): void {
	useEffect(() => {
		if (!showing) return;
		stopped += 1;
		for (const listener of listeners) listener();
		return () => {
			stopped -= 1;
			for (const listener of listeners) listener();
		};
	}, [showing]);
}

/**
 * Zen mode (PLAN 13.6, "Calm"; Task 78): while a game is played, only the board, the clocks
 * and the names; the frame's bars, the footer, the move lists and the side column go. It's
 * the player's `zen` preference, so it's on the server's first paint (a session's) and stays
 * between games; `z` (or the page's button) turns it on and off on a game's page. A game's
 * page that shows no game being played says so (`useNotPlaying`), and its frame isn't zen.
 */
export function useZen(): { zen: boolean; playing: boolean; toggle: () => void } {
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const { preferences } = useChaalPreferences();
	const save = useSaveChaalPreferences();
	const inPlay = useSyncExternalStore(subscribe, notStopped, assumePlaying);
	const playing = PLAY_PAGE.test(pathname) && inPlay;
	return { zen: playing && preferences.zen, playing, toggle: () => save({ zen: !preferences.zen }) };
}

/** `z` on a game's page (the frame listens; the shortcuts list says it). */
export function useZenKey(): void {
	const { playing, toggle } = useZen();
	useShortcuts(m.shortcuts_group_board(), [{ keys: "Z", name: m.chaal_shortcut_zen(), run: () => toggle() }], {
		enabled: playing,
	});
}
