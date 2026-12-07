import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { m } from "@/paraglide/messages";
import { isPromotion, type MoveInput, type PlayedMove, play } from "../../chess/lib/rules";
import { chaalKeys } from "../../keys";
import type { ChaalChatLine, ChaalGameLine } from "../../live/lib/events";
import { type KeepOptions, keepStreaming, type StreamStatus } from "../../live/lib/reader";
import type { PlayCalls } from "../../play/queries";
import type { GameAction } from "../../play/schema";
import {
	applyLine,
	fenOf,
	isOver,
	type LiveGame,
	type LiveMove,
	myTurn,
	rollback,
	withPending,
} from "../lib/live-game";

/** A premove as the board gives it: two squares (a pawn reaching the last rank becomes a queen). */
export type Premove = MoveInput;

/** Where the game's stream stands: the page's dot, and its banner after 3 s without one. */
export type GameLink = "connecting" | "open" | "offline" | "refused";

/** A game's calls (`chaalPlayMutations`'): a test or a story passes its own. */
export type LiveCalls = Pick<PlayCalls, "move" | "act" | "chat">;

export type LiveGameView = {
	game: LiveGame;
	link: GameLink;
	/** Since when the stream has been down (Date.now()), for the 3 s banner. */
	downSince: number | null;
	premove: Premove | null;
	setPremove: (premove: Premove | null) => void;
	/** The board's played move: shown at once, sent to Lichess, taken back if refused. */
	move: (played: PlayedMove) => void;
	act: (action: GameAction) => Promise<boolean>;
	sendChat: (text: string) => Promise<boolean>;
	/** Whether the player went berserk in this arena game (Task 78): the button goes. */
	berserked: boolean;
	berserk: () => Promise<boolean>;
};

export const gameStreamUrl = (id: string) => `/api/chaal/stream/game/${id}`;

/** The chat lines kept for a game. */
const CHAT_KEPT = 200;

const succeeded = () => true;
const failed = () => false;

const monotonic = () => (typeof performance === "undefined" ? 0 : performance.now());

/**
 * Plays a Lichess game in the page (decision 0266): reads its stream through our server
 * (reconnecting as needed: each open restates the game), shows the player's move within the
 * frame and sends it on the play lane, rolls it back when Lichess refuses it, plays one
 * premove when the turn comes, and stops reading when the game is over.
 */
export function useLiveGame({
	initial,
	calls,
	stream = keepStreaming,
}: {
	initial: LiveGame;
	calls: LiveCalls;
	/** Tests and stories pass their own stream. */
	stream?: (url: string, options: KeepOptions) => { stop: () => void };
}): LiveGameView {
	const [game, setGame] = useState(initial);
	const [link, setLink] = useState<GameLink>("connecting");
	const [downSince, setDownSince] = useState<number | null>(null);
	// The premove, with how many of Lichess's moves there were when it was made: it waits for the opponent's next.
	const [premoved, setPremoved] = useState<{ move: Premove; after: number } | null>(null);
	const premove = premoved?.move ?? null;
	const [berserked, setBerserked] = useState(false);
	const latest = useRef(game);
	latest.current = game;
	const queryClient = useQueryClient();
	const id = initial.full.id;
	const over = isOver(game.state.status);

	useEffect(() => {
		if (over) {
			setLink("open");
			setDownSince(null);
			return;
		}
		const onStatus = (status: StreamStatus) => {
			const next: GameLink =
				status.state === "open"
					? "open"
					: status.state === "refused"
						? "refused"
						: status.state === "waiting"
							? "offline"
							: "connecting";
			setLink((previous) => (next === "connecting" && previous === "offline" ? "offline" : next));
			setDownSince((since) => (next === "open" ? null : (since ?? Date.now())));
		};
		let opened = 0;
		const kept = stream(gameStreamUrl(id), {
			reopenWhenClosed: true,
			onStatus,
			onLine: (value) => {
				const line = value as ChaalGameLine;
				setGame((current) => applyLine(current, line, monotonic()));
				// The chat is kept with what was said before the page opened, so it's there when the page opens again.
				if (line.type === "chatLine" && line.room === "player") {
					queryClient.setQueryData(chaalKeys.chat(id), (said: ChaalChatLine[] | undefined) =>
						[...(said ?? []), { room: line.room, username: line.username, text: line.text }].slice(-CHAT_KEPT),
					);
				}
				// Lichess restates the game when its stream opens again, never what was said meanwhile: that's read again.
				if (line.type === "gameFull") {
					opened += 1;
					if (opened > 1) void queryClient.invalidateQueries({ queryKey: chaalKeys.chat(id), exact: true });
				}
			},
		});
		return () => kept.stop();
	}, [id, over, stream, queryClient]);

	// Through the write hook (decision 0336): the move is on the board already (`withPending`),
	// and a refusal takes it back.
	const moving = useCrudMutation(calls.move(), {
		invalidate: [],
		onFailure: (error, { uci }) => {
			setPremoved(null);
			// A move since (Lichess had this one after all) isn't the one that failed.
			if (latest.current.pending?.uci !== uci) return;
			setGame(rollback);
			toast.error(m.chaal_live_move_refused(), { description: errorMessage(error) });
		},
	});
	const acting = useCrudMutation(calls.act(), { invalidate: [] });
	const chatting = useCrudMutation(calls.chat(), { invalidate: [] });

	const send = (played: LiveMove) => {
		setGame((current) => withPending(current, played, monotonic()));
		moving.mutate({ id, uci: played.uci });
	};

	// `send` is made each render; the effect below reads the latest through a ref.
	const sending = useRef(send);
	sending.current = send;

	// One premove: played as soon as the opponent has moved, if it's still legal then. A takeback
	// (fewer moves) drops it: the turn it waited for never came.
	useEffect(() => {
		if (!premoved) return;
		if (game.moves.length < premoved.after) {
			setPremoved(null);
			return;
		}
		if (game.moves.length === premoved.after || !myTurn(game)) return;
		const premove = premoved.move;
		setPremoved(null);
		const fen = fenOf(game);
		const played = play(
			fen,
			isPromotion(fen, premove.from, premove.to) ? { ...premove, promotion: premove.promotion ?? "q" } : premove,
		);
		if (played) sending.current({ uci: played.uci, san: played.san, fen: played.fen });
	}, [game, premoved]);

	// The hook says why a refused one failed.
	const act = (action: GameAction) => acting.mutateAsync({ id, action }).then(succeeded, failed);

	return {
		game,
		link,
		downSince,
		premove,
		setPremove: (move) => {
			const current = latest.current;
			// The player's pending move counts as made: the premove follows the opponent's answer to it.
			setPremoved(move ? { move, after: current.moves.length + (current.pending ? 1 : 0) } : null);
		},
		move: (played) => {
			if (!myTurn(latest.current)) return;
			send({ uci: played.uci, san: played.san, fen: played.fen });
		},
		act,
		berserked,
		berserk: async () => {
			const done = await act("berserk");
			if (done) setBerserked(true);
			return done;
		},
		sendChat: (text) => chatting.mutateAsync({ id, text }).then(succeeded, failed),
	};
}
