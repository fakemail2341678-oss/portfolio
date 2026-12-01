import { useQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import {
	ChartSplineIcon,
	FlagIcon,
	HandshakeIcon,
	PauseIcon,
	PlayIcon,
	RotateCcwIcon,
	ShareIcon,
	Undo2Icon,
} from "lucide-react";
import { useState } from "react";
import { useConfirm } from "@/components/dialogs/use-confirm";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { m } from "@/paraglide/messages";
import { ExportDialog } from "../../analysis/components/analysis-dialog";
import { Board } from "../../board/components/board";
import { Clock } from "../../board/components/clock-badge";
import { GameControls, type Step } from "../../board/components/game-controls-bar";
import { Material } from "../../board/components/material-row";
import { MoveInput } from "../../board/components/move-input";
import { MoveList } from "../../board/components/move-list";
import { PlayerStrip } from "../../board/components/player-bar";
import { ResultBanner } from "../../board/components/result-banner";
import { useBoardKeys } from "../../board/hooks/use-board-keys";
import { type Color, opposite, START_FEN, turnOf } from "../../chess/lib/rules";
import { sideName } from "../../chess/lib/speech";
import type { Engine } from "../../engine/lib/engine";
import { chaalLinks } from "../../links";
import { useFairPlay } from "../../live/hooks/use-fair-play";
import { useChaalPreferences } from "../../settings/hooks/use-preferences";
import { BoardPlace, PlayAction, PlayLayout, SAID_PLATE, ZenExit } from "../../shell/components/play-layout";
import { useNotPlaying, useZen } from "../../shell/hooks/use-zen";
import { type LocalGameView, useLocalGame } from "../hooks/use-local-game";
import { useBrowserGames, useHydrated } from "../hooks/use-local-games";
import { useStartLocalGame } from "../hooks/use-start";
import { clockLabel, opponentOf, pgnNames, playerName } from "../labels";
import { analysisLineOf, fromRecord, localGamePgn, treeOf } from "../lib/game";
import { localGameQueryOptions } from "../queries";
import type { LocalGame } from "../types";

const route = getRouteApi("/_chaal/app/chaal/local/$id");

/**
 * /app/chaal/local/$id (PLAN Task 76; noindex): a local game, to play on or look back at.
 * With a session the loader read it from the account, so it renders on the server; without
 * one it's in this browser, read after hydration (a board-sized placeholder holds its
 * place until then). An id that's neither says so, with the way back to the hub.
 */
export function ChaalLocalGamePage() {
	const { id } = route.useParams();
	const session = useSession();
	const signedIn = Boolean(session);
	const account = useQuery({ ...localGameQueryOptions(id), enabled: signedIn });
	const browser = useBrowserGames().find((game) => game.id === id) ?? null;
	const hydrated = useHydrated();
	// Which copy the board opens with, chosen once both can be read: a save that failed left the
	// later one here. What either does after that is the board's own game.
	const [opened, setOpened] = useState<{ id: string; here: boolean } | null>(null);
	if (hydrated && !(signedIn && account.isPending) && opened?.id !== id) {
		setOpened({ id, here: Boolean(browser && (!account.data || browser.updatedAt > account.data.updatedAt)) });
	}
	const here = opened?.id === id && opened.here;
	const record = here ? (browser ?? account.data) : (account.data ?? browser);
	const read = record ? fromRecord(record) : null;

	if (!read?.ok) {
		const waiting = !read && (!hydrated || (signedIn && account.isPending));
		return (
			<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="chaal-local">
				<h1 className="sr-only">{m.chaal_local_title()}</h1>
				{waiting ? <GameSkeleton /> : <MissingGame />}
			</main>
		);
	}
	return <LocalGameBoard key={`${id}:${here}`} initial={read.game} signedIn={signedIn} />;
}

const GameSkeleton = () => <BoardPlace busy />;

/** An id that's neither on the account nor in this browser: said where the board would be. */
function MissingGame() {
	useNotPlaying(true);
	return (
		<BoardPlace>
			<div className={SAID_PLATE} data-testid="chaal-local-missing">
				<p className="ch-display text-ch-head">{m.chaal_local_missing_title()}</p>
				<p className="text-ch-muted">{m.chaal_local_missing_body()}</p>
				<Button asChild>
					<Link {...chaalLinks.play()}>{m.chaal_local_to_play()}</Link>
				</Button>
			</div>
		</BoardPlace>
	);
}

/** Where the board stands: the player's side (or White, face to face) at the bottom, turning with the move when flipping. */
function orientationOf(game: LocalGame, turn: Color, flipped: boolean): Color {
	const base: Color = game.mode === "engine" ? (game.color ?? "white") : game.layout === "flip" ? turn : "white";
	return flipped ? opposite(base) : base;
}

/** The game itself: the board between the two players, the actions, the moves, and the ending. */
export function LocalGameBoard({
	initial,
	signedIn,
	createEngine,
}: {
	initial: LocalGame;
	signedIn: boolean;
	/** Stories pass a computer of their own; the page loads Stockfish. */
	createEngine?: () => Engine;
}) {
	const fairPlay = useFairPlay();
	const played = useLocalGame({ initial, signedIn, locked: fairPlay.locked, createEngine });
	const { game, fen } = played;
	const { preferences } = useChaalPreferences();
	const notation = preferences.notation;
	const confirm = useConfirm();
	const startGame = useStartLocalGame();
	const [flipped, setFlipped] = useState(false);
	const [exporting, setExporting] = useState(false);
	const [starting, setStarting] = useState(false);
	// The ply shown when looking back; null follows the game.
	const [viewing, setViewing] = useState<number | null>(null);
	const view: LocalGameView = {
		...played,
		// Taking back shows the game again: the ply looked at may not be one of its any more.
		takeBack: () => {
			setViewing(null);
			played.takeBack();
		},
	};

	const tree = treeOf(game);
	const last = game.moves.length;
	const shownPly = viewing === null ? last : Math.min(viewing, last);
	const live = shownPly === last;
	const shownFen = shownPly === 0 ? game.startFen : (game.moves[shownPly - 1]?.fen ?? fen);
	const shownMove = shownPly > 0 ? game.moves[shownPly - 1] : null;
	const turn = turnOf(fen);
	const orientation = orientationOf(game, turn, flipped);
	const over = game.result !== null;
	const { zen: zenOn, toggle: toggleZen } = useZen();
	useNotPlaying(over);
	// The game over asks for a choice (Analyse, Export, Play again): zen gives the page back then.
	const zen = zenOn && !over;

	const step = (to: Step) => {
		const target = to === "first" ? 0 : to === "prev" ? shownPly - 1 : to === "next" ? shownPly + 1 : last;
		const clamped = Math.max(0, Math.min(last, target));
		setViewing(clamped === last ? null : clamped);
	};
	useBoardKeys({ onStep: step, onFlip: () => setFlipped((value) => !value) });

	const resign = async () => {
		const side = game.mode === "engine" ? (game.color ?? "white") : turn;
		const sure = await confirm({
			title: m.chaal_local_resign_title(),
			description:
				game.mode === "engine" ? m.chaal_local_resign_you() : m.chaal_local_resign_side({ side: sideName(side) }),
			confirmLabel: m.chaal_local_resign(),
			destructive: true,
		});
		if (sure) view.resign(side);
	};
	const agree = async () => {
		const sure = await confirm({
			title: m.chaal_local_draw_title(),
			description: m.chaal_local_draw_description(),
			confirmLabel: m.chaal_local_draw_agree(),
		});
		if (sure) view.agreeDraw();
	};

	const top = opposite(orientation);
	const bottom = orientation;
	const tablet = game.mode === "board" && game.layout === "tablet";
	const analysisLink = chaalLinks.analysis({
		moves: analysisLineOf(game),
		...(game.startFen !== START_FEN ? { fen: game.startFen } : {}),
	});
	const pgn = localGamePgn(game, pgnNames(game));
	const shareLink =
		typeof window === "undefined"
			? ""
			: `${window.location.origin}${window.location.pathname.replace(/\/local\/[^/]+$/, "/analysis")}?moves=${analysisLineOf(game)}`;

	const strip = (side: Color, rotated: boolean) => (
		<PlayerStrip
			name={playerName(game, side)}
			color={side}
			active={!over && turn === side}
			note={stripNote(view, side)}
			material={<Material fen={shownFen} color={side} pieces={preferences.pieces} />}
			className={rotated ? "rotate-180" : undefined}
		>
			{view.clock ? (
				<Clock
					ms={view.clock[side]}
					color={side}
					running={view.clock.running === side}
					since={view.clock.since}
					className="text-[2rem] sm:text-ch-clock"
				/>
			) : null}
		</PlayerStrip>
	);

	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="chaal-local">
			<h1 className="sr-only">
				{m.chaal_local_title()}: {opponentOf(game)}
			</h1>
			{zen ? <ZenExit onExit={toggleZen} /> : null}
			<PlayLayout
				zen={zen}
				top={<div data-testid="chaal-local-top">{strip(top, tablet)}</div>}
				board={
					<div data-testid="chaal-local-board">
						<Board
							fen={shownFen}
							orientation={orientation}
							movable={live && view.movable ? view.movable : "none"}
							lastMove={shownMove ? { uci: shownMove.uci, san: shownMove.san } : null}
							onMove={view.move}
							autoQueen={preferences.autoQueen}
							coordinates={preferences.coordinates}
							theme={preferences.board}
							pieces={preferences.pieces}
							sound={preferences.sounds ? preferences.volume : false}
							label={m.chaal_local_board_label()}
						/>
					</div>
				}
				bottom={<div data-testid="chaal-local-bottom">{strip(bottom, false)}</div>}
				steps={
					<GameControls
						onStep={step}
						canBack={shownPly > 0}
						canForward={!live}
						onFlip={() => setFlipped((value) => !value)}
					/>
				}
				actions={over ? null : <GameActions view={view} onResign={() => void resign()} onAgree={() => void agree()} />}
				extra={
					zen ? null : (
						<>
							{/* Typed moves for keyboards (PLAN 13.5); a phone's board is its input. */}
							{over ? null : (
								<div className="max-sm:hidden">
									<MoveInput
										fen={fen}
										onMove={view.move}
										disabled={!live || view.movable === null}
										notation={notation}
									/>
								</div>
							)}
							<MoveList
								tree={tree}
								current={String(shownPly)}
								onSelect={(id) => setViewing(Number(id) >= last ? null : Number(id))}
								layout="strip"
								notation={notation}
								className="lg:hidden"
							/>
						</>
					)
				}
				side={
					<>
						{/* The opponent's name is on their strip; the rule carries the game's facts (the comp). */}
						<div className="ch-rule flex flex-col gap-1 pt-2">
							<p className="text-ch-muted text-sm">
								{[
									game.mode === "engine" && game.color
										? m.chaal_history_you_played({ side: sideName(game.color) })
										: null,
									clockLabel(game.clock),
									game.mode === "board"
										? game.layout === "tablet"
											? m.chaal_play_layout_tablet()
											: m.chaal_play_layout_flip()
										: null,
								]
									.filter(Boolean)
									.join(" · ")}
							</p>
						</div>
						<GameStatus view={view} />
						{over && game.result ? (
							<div className="flex flex-col gap-3">
								<ResultBanner result={game.result} reason={game.reason ?? undefined} />
								<div className="flex flex-wrap gap-2">
									<Button asChild data-testid="chaal-local-analyse">
										<Link {...analysisLink}>
											<ChartSplineIcon aria-hidden />
											{m.chaal_local_analyse()}
										</Link>
									</Button>
									<Button
										type="button"
										variant="outline"
										onClick={() => setExporting(true)}
										data-testid="chaal-local-export"
									>
										<ShareIcon aria-hidden />
										{m.chaal_export_title()}
									</Button>
									<Button
										type="button"
										variant="outline"
										disabled={starting}
										onClick={() => {
											setStarting(true);
											void startGame(setupOf(game)).finally(() => setStarting(false));
										}}
										data-testid="chaal-local-again"
									>
										<RotateCcwIcon aria-hidden />
										{m.chaal_local_again()}
									</Button>
								</div>
							</div>
						) : null}
						<MoveList
							tree={tree}
							current={String(shownPly)}
							onSelect={(id) => setViewing(Number(id) >= last ? null : Number(id))}
							layout="table"
							notation={notation}
							className="min-h-32 shrink-0 max-lg:hidden lg:max-h-[24rem]"
						/>
						<Link {...chaalLinks.play()} className="self-start text-sm underline-offset-4 hover:underline">
							{m.chaal_local_to_play()}
						</Link>
					</>
				}
			/>
			<ExportDialog
				open={exporting}
				onOpenChange={setExporting}
				pgn={pgn}
				fen={fen}
				link={shareLink}
				fileName={`chaal-${game.createdAt.slice(0, 10)}.pgn`}
			/>
		</main>
	);
}

/** The game's own actions beside the step buttons: takeback, a draw, pause, resign. */
function GameActions({ view, onResign, onAgree }: { view: LocalGameView; onResign: () => void; onAgree: () => void }) {
	const { game } = view;
	// Claiming a draw and continuing a paused clock say so in words on a phone too: they're
	// what the game waits for, not an action among others.
	const labelled = "ch-press lg:h-10 lg:border lg:border-ch-ink lg:px-4";
	return (
		<>
			<PlayAction
				icon={<Undo2Icon />}
				label={m.chaal_local_takeback()}
				onClick={view.takeBack}
				disabled={!view.canTakeBack}
				data-testid="chaal-local-takeback"
			/>
			{view.claim ? (
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={view.claimDraw}
					className={labelled}
					data-testid="chaal-local-claim"
				>
					<HandshakeIcon aria-hidden className="lg:hidden" />
					{m.chaal_local_claim()}
				</Button>
			) : game.mode === "board" ? (
				<PlayAction
					icon={<HandshakeIcon />}
					label={m.chaal_local_draw_agree()}
					onClick={onAgree}
					data-testid="chaal-local-draw"
				/>
			) : null}
			{game.clock ? (
				view.paused ? (
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={view.resume}
						className={labelled}
						data-testid="chaal-local-resume"
					>
						<PlayIcon aria-hidden className="lg:hidden" />
						{m.chaal_local_continue()}
					</Button>
				) : (
					<PlayAction
						icon={<PauseIcon />}
						label={m.chaal_local_pause()}
						onClick={view.pause}
						disabled={!view.clock?.running}
						data-testid="chaal-local-pause"
					/>
				)
			) : null}
			<PlayAction
				icon={<FlagIcon />}
				label={m.chaal_local_resign()}
				onClick={onResign}
				end
				data-testid="chaal-local-resign"
			/>
		</>
	);
}

/** One line on what the game waits for: the computer, a paused clock, or the engine failing to start. */
function GameStatus({ view }: { view: LocalGameView }) {
	const { computer, paused } = view;
	let text: string | null = null;
	if (view.game.result) text = null;
	else if (paused) text = m.chaal_local_paused();
	else if (computer.status === "failed") text = m.chaal_local_engine_failed();
	else if (computer.status === "loading")
		text = m.chaal_local_engine_loading({ percent: String(Math.round(computer.progress * 100)) });
	else if (computer.status === "thinking") text = m.chaal_local_thinking();
	return (
		<p className="min-h-5 text-ch-muted text-sm" aria-live="polite" data-testid="chaal-local-status">
			{text}
		</p>
	);
}

function stripNote(view: LocalGameView, side: Color): string | undefined {
	const { game } = view;
	if (game.result) return undefined;
	if (game.mode === "engine" && side !== game.color && view.computer.status === "thinking")
		return m.chaal_local_thinking();
	if (turnOf(view.fen) === side)
		return game.mode === "engine" && side === game.color ? m.chaal_local_your_move() : undefined;
	return undefined;
}

/** "Play again" starts the same game: the same level, side and clock, or the same clock and layout. */
function setupOf(game: LocalGame) {
	return game.mode === "engine"
		? { mode: "engine" as const, level: game.level ?? 1, color: game.color ?? ("white" as const), clock: game.clock }
		: { mode: "board" as const, clock: game.clock, layout: game.layout ?? ("flip" as const) };
}
