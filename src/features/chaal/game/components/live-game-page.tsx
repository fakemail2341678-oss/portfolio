import { Link, useNavigate } from "@tanstack/react-router";
import {
	BanIcon,
	ChartSplineIcon,
	FlagIcon,
	HandshakeIcon,
	RotateCcwIcon,
	SwordIcon,
	TrophyIcon,
	Undo2Icon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { useConfirm } from "@/components/dialogs/use-confirm";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { m } from "@/paraglide/messages";
import { Board } from "../../board/components/board";
import { Clock } from "../../board/components/clock-badge";
import { GameControls, type Step } from "../../board/components/game-controls-bar";
import { Material } from "../../board/components/material-row";
import { MoveInput } from "../../board/components/move-input";
import { MoveList } from "../../board/components/move-list";
import { PlayerStrip } from "../../board/components/player-bar";
import { ResultBanner } from "../../board/components/result-banner";
import { useBoardKeys } from "../../board/hooks/use-board-keys";
import { formatTimeControl } from "../../chess/lib/clock";
import { type Color, opposite, START_FEN, turnOf } from "../../chess/lib/rules";
import { chaalLinks } from "../../links";
import { useLive } from "../../live/hooks/use-live";
import type { ChaalGamePlayer } from "../../live/lib/events";
import type { KeepOptions } from "../../live/lib/reader";
import { treeOf } from "../../local/lib/game";
import { paceKey } from "../../play/lib/controls";
import { chaalPlayMutations, type PlayCalls } from "../../play/queries";
import type { ChaalLiveGame } from "../../play/schema";
import { useChaalPreferences } from "../../settings/hooks/use-preferences";
import { OriginalLink } from "../../shell/components/original-link";
import { PlayAction, PlayLayout, ZenExit } from "../../shell/components/play-layout";
import { useNotPlaying, useZen } from "../../shell/hooks/use-zen";
import { type LiveCalls, type LiveGameView, useLiveGame } from "../hooks/use-live-game";
import { lichessGameUrl } from "../lib/lichess-links";
import {
	againstAi,
	analysisLineOfLive,
	canAbort,
	canBerserk,
	canTakeBack,
	clockOf,
	endingOf,
	fenOf,
	isOver,
	type LiveGame,
	liveGameOf,
	offersOf,
	opponentOf,
	shownMoves,
	turnIn,
} from "../lib/live-game";
import { LiveChat } from "./live-chat-panel";

/** A player's name as the strip shows it: the Lichess AI by its level. */
export const playerLabel = (player: ChaalGamePlayer) =>
	player.aiLevel !== null ? m.chaal_live_ai_name({ level: String(player.aiLevel) }) : player.name;

/** "Rated · 10+5 · Rapid", or "Casual · 3 days a move". */
export function paceLabel(full: LiveGame["full"]): string {
	const parts: string[] = [full.rated ? m.chaal_online_rated() : m.chaal_online_casual()];
	if (full.clock)
		parts.push(formatTimeControl({ initial: full.clock.initial / 1000, increment: full.clock.increment / 1000 }));
	else if (full.daysPerTurn) parts.push(m.chaal_online_days({ days: String(full.daysPerTurn) }));
	return parts.join(" · ");
}

/** The game itself: the board between the players, the actions, offers, the moves, the chat, and the ending. */
export function LiveGameBoard({
	initial,
	calls = chaalPlayMutations,
	stream,
}: {
	initial: ChaalLiveGame;
	/** Stories and tests pass their own calls and stream. */
	calls?: LiveCalls & Pick<PlayCalls, "challengeAi">;
	stream?: (url: string, options: KeepOptions) => { stop: () => void };
}) {
	const [start] = useState(() =>
		liveGameOf(initial.game, initial.color, typeof performance === "undefined" ? 0 : performance.now()),
	);
	const view = useLiveGame({ initial: start, calls, ...(stream ? { stream } : {}) });
	const { game } = view;
	const { preferences } = useChaalPreferences();
	const status = useChaalStatus();
	const live = useLive();
	const confirm = useConfirm();
	const [flipped, setFlipped] = useState(false);
	const [viewing, setViewing] = useState<number | null>(null);

	const moves = shownMoves(game);
	const last = moves.length;
	const shownPly = viewing === null ? last : Math.min(viewing, last);
	const following = shownPly === last;
	const shownFen = shownPly === 0 ? game.startFen : (moves[shownPly - 1]?.fen ?? fenOf(game));
	const shownMove = shownPly > 0 ? moves[shownPly - 1] : null;
	const over = isOver(game.state.status);
	const turn = turnIn(game);
	const orientation: Color = flipped ? opposite(game.color) : game.color;
	const clock = clockOf(game);
	const ending = endingOf(game.state);
	const opponent = opponentOf(game);
	const ai = againstAi(game);
	const offers = offersOf(game);
	const { zen: zenOn, toggle: toggleZen } = useZen();
	useNotPlaying(over);
	// The game over asks for a choice (Analyse, Play again): zen gives the page back then.
	const zen = zenOn && !over;

	// Node ids in a line are its plies ("0" the start), as the local games' (local/game.ts).
	const tree = treeOf({ startFen: game.startFen, moves });
	const select = (id: string) => setViewing(Number(id) >= last ? null : Number(id));

	const step = (to: Step) => {
		const target = to === "first" ? 0 : to === "prev" ? shownPly - 1 : to === "next" ? shownPly + 1 : last;
		const clamped = Math.max(0, Math.min(last, target));
		setViewing(clamped === last ? null : clamped);
	};
	useBoardKeys({ onStep: step, onFlip: () => setFlipped((value) => !value) });

	const resign = async () => {
		const sure = await confirm({
			title: m.chaal_local_resign_title(),
			description: m.chaal_local_resign_you(),
			confirmLabel: m.chaal_local_resign(),
			destructive: true,
		});
		if (sure) await view.act("resign");
	};

	const strip = (side: Color) => {
		const player = game.full[side];
		const diff =
			side === game.color ? myRatingDiff(game, live.finished[game.full.id]?.ratingDiff ?? null) : player.ratingDiff;
		return (
			<PlayerStrip
				name={playerLabel(player)}
				color={side}
				title={player.title}
				rating={player.rating}
				provisional={player.provisional}
				href={player.id ? `https://lichess.org/@/${player.id}` : undefined}
				active={!over && turn === side}
				note={stripNote(game, side, diff)}
				material={<Material fen={shownFen} color={side} pieces={preferences.pieces} />}
			>
				{clock ? (
					<Clock
						ms={clock[side]}
						color={side}
						running={clock.running === side}
						since={clock.since}
						className="text-[2rem] sm:text-ch-clock"
					/>
				) : null}
			</PlayerStrip>
		);
	};

	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="chaal-game">
			<h1 className="sr-only">
				{m.chaal_game_title()}: {playerLabel(opponent)}
			</h1>
			<ReconnectBanner view={view} />
			{zen ? <ZenExit onExit={toggleZen} /> : null}
			<PlayLayout
				zen={zen}
				top={<div data-testid="chaal-game-top">{strip(opposite(orientation))}</div>}
				board={
					<div data-testid="chaal-game-board">
						<Board
							fen={shownFen}
							orientation={orientation}
							movable={following && !over ? game.color : "none"}
							lastMove={shownMove ? { uci: shownMove.uci, san: shownMove.san } : null}
							onMove={view.move}
							premove={view.premove}
							onPremove={preferences.premove ? view.setPremove : undefined}
							autoQueen={preferences.autoQueen}
							coordinates={preferences.coordinates}
							theme={preferences.board}
							pieces={preferences.pieces}
							sound={preferences.sounds ? preferences.volume : false}
							label={m.chaal_live_board_label()}
						/>
					</div>
				}
				bottom={<div data-testid="chaal-game-bottom">{strip(orientation)}</div>}
				steps={
					<GameControls
						onStep={step}
						canBack={shownPly > 0}
						canForward={!following}
						onFlip={() => setFlipped((value) => !value)}
					/>
				}
				actions={
					over ? null : (
						<GameActions game={game} ai={ai} onAct={(action) => void view.act(action)} onResign={() => void resign()} />
					)
				}
				extra={
					<>
						{/* Typed moves for keyboards, on this side's turn; a phone's board is its input. */}
						{!zen && !over && game.color ? (
							<div className="max-sm:hidden">
								<MoveInput
									fen={fenOf(game)}
									onMove={view.move}
									disabled={!following || turnOf(fenOf(game)) !== game.color}
									notation={preferences.notation}
								/>
							</div>
						) : null}
						{!zen && canBerserk(game) && !view.berserked ? (
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => void view.berserk()}
								className="self-start"
								data-testid="chaal-game-berserk"
							>
								<SwordIcon aria-hidden />
								{m.chaal_live_berserk()}
							</Button>
						) : null}
						{/* What asks for an answer sits within reach, under the controls, on a phone too. */}
						{!over ? <Offers game={game} offers={offers} onAct={(action) => void view.act(action)} /> : null}
						{!over && game.gone ? <OpponentGone game={game} onAct={(action) => void view.act(action)} /> : null}
						{zen ? null : (
							<MoveList
								tree={tree}
								current={String(shownPly)}
								onSelect={select}
								layout="strip"
								notation={preferences.notation}
								className="lg:hidden"
							/>
						)}
					</>
				}
				side={
					<>
						<p className="ch-rule flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-ch-muted text-sm">
							<span>{paceLabel(game.full)}</span>
							<LinkDot link={view.link} />
							<OriginalLink
								href={lichessGameUrl(game.full.id)}
								className="inline-flex items-center gap-1 underline-offset-4 hover:underline"
								iconClassName="size-3.5"
							>
								{m.chaal_open_original_game()}
							</OriginalLink>
						</p>
						{over ? null : <GameStatus game={game} />}
						{over && ending ? (
							<GameOver
								game={game}
								calls={calls}
								ratingDiff={myRatingDiff(game, live.finished[game.full.id]?.ratingDiff ?? null)}
							/>
						) : null}
						<MoveList
							tree={tree}
							current={String(shownPly)}
							onSelect={select}
							layout="table"
							notation={preferences.notation}
							className="min-h-32 shrink-0 max-lg:hidden lg:max-h-[24rem]"
						/>
						{!ai && status?.features.chat !== false ? (
							<LiveChat id={game.full.id} lines={game.chat} onSend={view.sendChat} disabled={over} />
						) : null}
					</>
				}
			/>
		</main>
	);
}

function myRatingDiff(game: LiveGame, fromEvents: number | null): number | null {
	return fromEvents ?? game.full[game.color].ratingDiff;
}

function stripNote(game: LiveGame, side: Color, diff: number | null): string | undefined {
	if (isOver(game.state.status)) return diff === null ? undefined : diff >= 0 ? `+${diff}` : String(diff);
	if (side === game.color && turnIn(game) === side && !game.pending) return m.chaal_local_your_move();
	if (side !== game.color && againstAi(game) && turnIn(game) === side) return m.chaal_local_thinking();
	return undefined;
}

/** The stream's state as a small dot: ink when live, hollow while reconnecting. */
function LinkDot({ link }: { link: LiveGameView["link"] }) {
	const live = link === "open";
	return (
		<span className="inline-flex items-center gap-1.5" data-testid="chaal-game-link" data-link={link}>
			<span
				aria-hidden
				className={`inline-block size-2 rounded-full border border-ch-ink ${live ? "bg-ch-ink" : "bg-transparent"}`}
			/>
			{live
				? m.chaal_live_link_open()
				: link === "refused"
					? m.chaal_live_link_refused()
					: m.chaal_live_link_connecting()}
		</span>
	);
}

/** After 3 s without the game's stream: a quiet line under the top bar. */
function ReconnectBanner({ view }: { view: LiveGameView }) {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		if (view.downSince === null) return;
		// timer: the banner's clock (shown 3 s into a drop), a tick and not a debounce or a throttle.
		const timer = setInterval(() => setNow(Date.now()), 500);
		return () => clearInterval(timer);
	}, [view.downSince]);
	const show = view.downSince !== null && view.link !== "refused" && now - view.downSince >= 3_000;
	return (
		<div aria-live="polite" className="w-full px-4 sm:px-6 lg:px-8">
			{show ? (
				<p className="ch-hairline py-2 text-ch-muted text-sm" data-testid="chaal-game-reconnecting">
					{m.chaal_live_reconnecting()}
				</p>
			) : null}
		</div>
	);
}

/** What the game waits for: the player's first move before it's aborted, or nothing. */
function GameStatus({ game }: { game: LiveGame }) {
	const [now, setNow] = useState<number | null>(null);
	const expiration = game.state.expiration;
	useEffect(() => {
		if (!expiration) return;
		setNow(performance.now());
		// timer: the first move's countdown, a clock's tick and not a debounce or a throttle.
		const timer = setInterval(() => setNow(performance.now()), 500);
		return () => clearInterval(timer);
	}, [expiration]);
	let text: string | null = null;
	// What a screen reader is told: whose first move is awaited, not each second.
	let said: string | null = null;
	if (expiration && game.moves.length < 2 && now !== null) {
		const left = Math.max(0, expiration.millisToMove - expiration.idleMillis - (now - game.receivedAt));
		const mine = turnIn(game) === game.color;
		const seconds = String(Math.ceil(left / 1000));
		text = mine ? m.chaal_live_first_move_you({ seconds }) : m.chaal_live_first_move_them({ seconds });
		said = mine ? m.chaal_live_first_move_you_said() : m.chaal_live_first_move_them_said();
	}
	return (
		<>
			<p className="min-h-5 text-ch-muted text-sm" aria-hidden="true" data-testid="chaal-game-status">
				{text}
			</p>
			<p className="sr-only" aria-live="polite">
				{said}
			</p>
		</>
	);
}

/** The game's own actions: beside the steps on a phone, labelled under your strip from `lg`. */
function GameActions({
	game,
	ai,
	onAct,
	onResign,
}: {
	game: LiveGame;
	ai: boolean;
	onAct: (action: "abort" | "draw-offer" | "takeback-offer") => void;
	onResign: () => void;
}) {
	const offers = offersOf(game);
	return (
		<>
			<PlayAction
				icon={<Undo2Icon />}
				label={m.chaal_live_takeback()}
				onClick={() => onAct("takeback-offer")}
				disabled={!canTakeBack(game) || offers.myTakeback}
				data-testid="chaal-game-takeback"
			/>
			{ai ? null : (
				<PlayAction
					icon={<HandshakeIcon />}
					label={m.chaal_live_offer_draw()}
					onClick={() => onAct("draw-offer")}
					disabled={offers.myDraw || game.moves.length < 2}
					data-testid="chaal-game-draw"
				/>
			)}
			{canAbort(game) ? (
				<PlayAction
					icon={<BanIcon />}
					label={m.chaal_live_abort()}
					onClick={() => onAct("abort")}
					end
					data-testid="chaal-game-abort"
				/>
			) : (
				<PlayAction
					icon={<FlagIcon />}
					label={m.chaal_local_resign()}
					onClick={onResign}
					end
					data-testid="chaal-game-resign"
				/>
			)}
		</>
	);
}

/** The opponent's offers to answer, and the player's own waiting. */
function Offers({
	game,
	offers,
	onAct,
}: {
	game: LiveGame;
	offers: ReturnType<typeof offersOf>;
	onAct: (action: "draw-offer" | "draw-decline" | "takeback-offer" | "takeback-decline") => void;
}) {
	const name = playerLabel(opponentOf(game));
	const ask = (
		text: string,
		yes: "draw-offer" | "takeback-offer",
		no: "draw-decline" | "takeback-decline",
		testId: string,
	) => (
		<div className="ch-hairline flex flex-col gap-2 py-3" aria-live="polite" data-testid={testId}>
			<p className="font-semibold">{text}</p>
			<div className="flex gap-2">
				<Button type="button" size="sm" onClick={() => onAct(yes)} data-testid={`${testId}-accept`}>
					{m.chaal_live_accept()}
				</Button>
				<Button type="button" size="sm" variant="outline" onClick={() => onAct(no)} data-testid={`${testId}-decline`}>
					{m.chaal_live_decline()}
				</Button>
			</div>
		</div>
	);
	return (
		<div className="flex flex-col">
			{offers.draw
				? ask(m.chaal_live_draw_offered({ name }), "draw-offer", "draw-decline", "chaal-game-draw-offer")
				: null}
			{offers.takeback
				? ask(m.chaal_live_takeback_asked({ name }), "takeback-offer", "takeback-decline", "chaal-game-takeback-offer")
				: null}
			{offers.myDraw || offers.myTakeback ? (
				<output className="block text-ch-muted text-sm" data-testid="chaal-game-my-offer">
					{offers.myDraw ? m.chaal_live_my_draw() : m.chaal_live_my_takeback()}
				</output>
			) : null}
		</div>
	);
}

/** The opponent left: a countdown, then the claims. */
function OpponentGone({ game, onAct }: { game: LiveGame; onAct: (action: "claim-victory" | "claim-draw") => void }) {
	const [now, setNow] = useState(() => (typeof performance === "undefined" ? 0 : performance.now()));
	useEffect(() => {
		// timer: the countdown to a claim when the opponent left, a clock's tick and not a debounce or a throttle.
		const timer = setInterval(() => setNow(performance.now()), 500);
		return () => clearInterval(timer);
	}, []);
	if (!game.gone) return null;
	const left = Math.max(0, Math.ceil((game.gone.claimAt - now) / 1000));
	const name = playerLabel(opponentOf(game));
	return (
		<div className="ch-hairline flex flex-col gap-2 py-3" data-testid="chaal-game-gone">
			<p className="font-semibold" aria-hidden="true">
				{left > 0 ? m.chaal_live_gone_wait({ name, seconds: String(left) }) : m.chaal_live_gone_claim({ name })}
			</p>
			<p className="sr-only" aria-live="polite">
				{left > 0 ? m.chaal_live_gone_wait_said({ name }) : m.chaal_live_gone_claim({ name })}
			</p>
			{left === 0 ? (
				<div className="flex gap-2">
					<Button type="button" size="sm" onClick={() => onAct("claim-victory")} data-testid="chaal-game-claim-victory">
						<TrophyIcon aria-hidden />
						{m.chaal_live_claim_victory()}
					</Button>
					<Button
						type="button"
						size="sm"
						variant="outline"
						onClick={() => onAct("claim-draw")}
						data-testid="chaal-game-claim-draw"
					>
						{m.chaal_live_claim_draw()}
					</Button>
				</div>
			) : null}
		</div>
	);
}

/** The game is over: the result, the rating change, Analyse, and the same game again. */
function GameOver({
	game,
	calls,
	ratingDiff,
}: {
	game: LiveGame;
	calls: Pick<PlayCalls, "challengeAi">;
	ratingDiff: number | null;
}) {
	const navigate = useNavigate();
	const start = useCrudMutation(calls.challengeAi(), { invalidate: [] });
	const starting = start.isPending || start.isSuccess;
	const ending = endingOf(game.state);
	if (!ending) return null;
	const opponent = opponentOf(game);
	const pace = paceOfGame(game);
	const again = () => {
		if (opponent.aiLevel === null || !pace) return;
		start.mutate(
			{ level: opponent.aiLevel, pace, color: game.color },
			{ onSuccess: (started) => void navigate(chaalLinks.game(started.id)) },
		);
	};
	const analysis = chaalLinks.analysis({
		moves: analysisLineOfLive(game),
		...(game.startFen !== START_FEN ? { fen: game.startFen } : {}),
	});
	return (
		<div className="flex flex-col gap-3" data-testid="chaal-game-over">
			{ending.aborted || !ending.result ? (
				<output className="ch-rule block py-3 font-semibold" data-testid="chaal-result">
					{m.chaal_live_aborted()}
				</output>
			) : (
				<ResultBanner result={ending.result} reason={ending.reason ?? undefined} />
			)}
			{ratingDiff !== null && game.full.rated ? (
				<p className="text-sm" data-testid="chaal-game-rating">
					{m.chaal_live_rating_change({ change: ratingDiff >= 0 ? `+${ratingDiff}` : String(ratingDiff) })}
				</p>
			) : null}
			<div className="flex flex-wrap gap-2">
				{game.moves.length > 0 ? (
					<Button asChild data-testid="chaal-game-analyse">
						<Link {...analysis}>
							<ChartSplineIcon aria-hidden />
							{m.chaal_local_analyse()}
						</Link>
					</Button>
				) : null}
				{opponent.aiLevel !== null && pace ? (
					<Button type="button" variant="outline" onClick={again} disabled={starting} data-testid="chaal-game-again">
						<RotateCcwIcon aria-hidden />
						{m.chaal_live_again()}
					</Button>
				) : opponent.id && pace ? (
					<Button asChild variant="outline" data-testid="chaal-game-again">
						<Link
							{...chaalLinks.play({
								with: "friend",
								opponent: opponent.name,
								pace: paceKey(pace),
								color: game.color,
								rated: game.full.rated,
							})}
						>
							<RotateCcwIcon aria-hidden />
							{m.chaal_live_again()}
						</Link>
					</Button>
				) : null}
			</div>
		</div>
	);
}

/** The game's pace again, as a new challenge asks for it. */
function paceOfGame(game: LiveGame) {
	const { clock, daysPerTurn } = game.full;
	if (clock)
		return { kind: "clock" as const, clock: { initial: clock.initial / 1000, increment: clock.increment / 1000 } };
	if (daysPerTurn && [1, 2, 3, 5, 7, 10, 14].includes(daysPerTurn))
		return { kind: "days" as const, days: daysPerTurn as 1 | 2 | 3 | 5 | 7 | 10 | 14 };
	return null;
}
