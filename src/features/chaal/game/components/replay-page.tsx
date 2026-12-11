import { Link } from "@tanstack/react-router";
import { ChartSplineIcon, DownloadIcon, ExternalLinkIcon, TargetIcon } from "lucide-react";
import { useState } from "react";
import { CopyButton } from "@/components/data-display/copy-button";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";
import { Board } from "../../board/components/board";
import { Clock } from "../../board/components/clock-badge";
import { EvalGraph } from "../../board/components/eval-chart";
import { GameControls, type Step } from "../../board/components/game-controls-bar";
import { Material } from "../../board/components/material-row";
import { MoveList } from "../../board/components/move-list";
import { OpeningName } from "../../board/components/opening-name-badge";
import { PlayerStrip } from "../../board/components/player-bar";
import { ResultBanner } from "../../board/components/result-banner";
import { useBoardKeys } from "../../board/hooks/use-board-keys";
import { type Color, opposite, turnOf } from "../../chess/lib/rules";
import { chaalLinks } from "../../links";
import { gameKind } from "../../players/labels";
import type { ChaalReplay, ReplayPlayer } from "../../players/schema";
import { useChaalPreferences } from "../../settings/hooks/use-preferences";
import { PlayLayout } from "../../shell/components/play-layout";
import { useChaalConnection } from "../../shell/hooks/use-chaal-connection";
import { lichessGameUrl } from "../lib/lichess-links";
import { mistakesOf, viewerSide } from "../lib/mistakes";
import { clocksAt, replayEnding, replayLine, replayScores } from "../lib/replay";

/** A player's name as a replay shows it: the Lichess AI by its level. */
const nameOf = (player: ReplayPlayer) =>
	player.aiLevel !== null ? m.chaal_live_ai_name({ level: String(player.aiLevel) }) : player.name;

/** "+12" or "−8" after a rated game. */
const diffText = (diff: number | null) => (diff === null ? undefined : diff >= 0 ? `+${diff}` : `−${-diff}`);

/**
 * A finished game, replayed (Task 81, decision 0271): the board between the players with
 * each side's clock as it stood after every move, the moves with Lichess's judgements as
 * the annotator's symbols, Lichess's eval graph and each side's summary when the game was
 * analysed, the result, and the PGN, "Analyse", practising the mistakes (Task 54) and
 * lichess.org. Opens at the end.
 */
export function ReplayBoard({ game }: { game: ChaalReplay }) {
	const { preferences } = useChaalPreferences();
	const [line] = useState(() => replayLine(game));
	const last = line.ids.length - 1;
	const [ply, setPly] = useState(last);
	const [flipped, setFlipped] = useState(false);
	const orientation: Color = flipped ? "black" : "white";
	const node = line.tree.nodes[line.ids[ply] ?? line.tree.root] ?? line.tree.nodes[line.tree.root];
	const fen = node?.fen ?? line.startFen;
	const clocks = clocksAt(game, line.startFen, ply);
	const ending = replayEnding(game);
	const scores = replayScores(game);
	const analysed = game.analysis !== null && (game.white.analysis !== null || game.black.analysis !== null);
	// The viewer's own mistakes when they played the game and made some, else both sides'.
	const connection = useChaalConnection();
	const own = viewerSide(game, connection?.username);
	const ownCount = own === "all" ? 0 : mistakesOf(game, line, own).length;
	const practice = ownCount > 0 ? own : "all";
	const practiceCount = ownCount > 0 ? ownCount : mistakesOf(game, line).length;

	const step = (to: Step) => {
		const target = to === "first" ? 0 : to === "prev" ? ply - 1 : to === "next" ? ply + 1 : last;
		setPly(Math.max(0, Math.min(last, target)));
	};
	useBoardKeys({ onStep: step, onFlip: () => setFlipped((value) => !value) });
	const select = (id: string) => {
		const index = line.ids.indexOf(id);
		if (index >= 0) setPly(index);
	};

	const strip = (side: Color) => {
		const player = game[side];
		return (
			<PlayerStrip
				name={nameOf(player)}
				color={side}
				title={player.title}
				rating={player.rating}
				href={player.id ? localizeHref(`/app/chaal/players/${player.name}`) : undefined}
				active={ply < last && turnOf(fen) === side}
				note={ply === last ? diffText(player.ratingDiff) : undefined}
				material={<Material fen={fen} color={side} pieces={preferences.pieces} />}
			>
				{clocks ? <Clock ms={clocks[side]} color={side} className="text-[2rem] sm:text-ch-clock" /> : null}
			</PlayerStrip>
		);
	};

	const download = () => {
		const url = URL.createObjectURL(new Blob([game.pgn], { type: "application/x-chess-pgn" }));
		const anchor = document.createElement("a");
		anchor.href = url;
		anchor.download = `lichess-${game.id}.pgn`;
		anchor.click();
		URL.revokeObjectURL(url);
	};

	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="chaal-replay">
			<h1 className="sr-only">{m.chaal_replay_heading({ white: nameOf(game.white), black: nameOf(game.black) })}</h1>
			<PlayLayout
				top={strip(opposite(orientation))}
				board={
					<div data-testid="chaal-replay-board">
						<Board
							fen={fen}
							orientation={orientation}
							movable="none"
							lastMove={node?.uci && node.san ? { uci: node.uci, san: node.san } : null}
							coordinates={preferences.coordinates}
							theme={preferences.board}
							pieces={preferences.pieces}
							sound={preferences.sounds ? preferences.volume : false}
							label={m.chaal_replay_board_label()}
						/>
					</div>
				}
				bottom={strip(orientation)}
				steps={
					<GameControls
						onStep={step}
						canBack={ply > 0}
						canForward={ply < last}
						onFlip={() => setFlipped((value) => !value)}
					/>
				}
				extra={
					<MoveList
						tree={line.tree}
						current={line.ids[ply] ?? line.tree.root}
						onSelect={select}
						layout="strip"
						notation={preferences.notation}
						className="lg:hidden"
					/>
				}
				side={
					<>
						<div className="ch-rule flex flex-col gap-1 pt-3">
							<p className="ch-display text-ch-head" data-testid="chaal-replay-title">
								{nameOf(game.white)} – {nameOf(game.black)}
							</p>
							<p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ch-muted text-sm">
								<span>{gameKind(game)}</span>
								{game.createdAt ? (
									<time dateTime={new Date(game.createdAt).toISOString()}>{formatDate(game.createdAt)}</time>
								) : null}
							</p>
							<OpeningName opening={game.opening} />
						</div>
						{ending ? <ResultBanner result={ending.result} reason={ending.reason ?? undefined} /> : null}
						{analysed ? (
							<section aria-labelledby="chaal-replay-analysis" className="flex flex-col gap-2">
								<h2 id="chaal-replay-analysis" className="font-semibold text-sm">
									{m.chaal_replay_analysis()}
								</h2>
								<EvalGraph scores={scores} current={ply - 1} onSelect={(index) => setPly(Math.max(0, index + 1))} />
								<table className="w-full text-sm" data-testid="chaal-replay-summary">
									<thead>
										<tr className="text-ch-muted text-xs">
											<td />
											<th scope="col" className="truncate py-1 text-end font-normal">
												{nameOf(game.white)}
											</th>
											<th scope="col" className="truncate py-1 text-end font-normal">
												{nameOf(game.black)}
											</th>
										</tr>
									</thead>
									<tbody>
										<SummaryRow
											label={m.chaal_replay_accuracy()}
											white={game.white}
											black={game.black}
											pick="accuracy"
										/>
										<SummaryRow
											label={m.chaal_replay_inaccuracies()}
											white={game.white}
											black={game.black}
											pick="inaccuracy"
										/>
										<SummaryRow
											label={m.chaal_replay_mistakes()}
											white={game.white}
											black={game.black}
											pick="mistake"
										/>
										<SummaryRow
											label={m.chaal_replay_blunders()}
											white={game.white}
											black={game.black}
											pick="blunder"
										/>
										<SummaryRow label={m.chaal_replay_acpl()} white={game.white} black={game.black} pick="acpl" />
									</tbody>
								</table>
							</section>
						) : (
							<p className="text-ch-muted text-sm" data-testid="chaal-replay-not-analysed">
								{m.chaal_replay_not_analysed()}
							</p>
						)}
						<MoveList
							tree={line.tree}
							current={line.ids[ply] ?? line.tree.root}
							onSelect={select}
							layout="table"
							notation={preferences.notation}
							className="max-h-[24rem] max-lg:hidden"
						/>
						<div className="flex flex-wrap gap-2">
							<Button asChild>
								<Link {...chaalLinks.analysis({ fen: game.initialFen ?? undefined, moves: line.uci.join("_") })}>
									<ChartSplineIcon aria-hidden />
									{m.chaal_replay_analyse()}
								</Link>
							</Button>
							{practiceCount > 0 ? (
								<Button asChild variant="outline" size="sm">
									<Link {...chaalLinks.game(game.id, { practice })} data-testid="chaal-replay-practise">
										<TargetIcon aria-hidden />
										{m.chaal_replay_practise({ count: String(practiceCount) })}
									</Link>
								</Button>
							) : null}
							<CopyButton value={game.pgn} label={m.chaal_export_copy_pgn()} showLabel />
							<Button type="button" variant="outline" size="sm" onClick={download}>
								<DownloadIcon aria-hidden />
								{m.chaal_export_download()}
							</Button>
							<Button asChild variant="outline" size="sm">
								<a href={lichessGameUrl(game.id)} rel="noopener" target="_blank">
									<ExternalLinkIcon aria-hidden />
									{m.chaal_game_on_lichess()}
								</a>
							</Button>
						</div>
					</>
				}
			/>
		</main>
	);
}

type SummaryKey = "accuracy" | "inaccuracy" | "mistake" | "blunder" | "acpl";

/** One line of Lichess's summary: a figure for each side. */
function SummaryRow({
	label,
	white,
	black,
	pick,
}: {
	label: string;
	white: ReplayPlayer;
	black: ReplayPlayer;
	pick: SummaryKey;
}) {
	const value = (player: ReplayPlayer) => {
		const figure = player.analysis?.[pick];
		if (figure === null || figure === undefined) return "–";
		return pick === "accuracy" ? `${Math.round(figure)}%` : String(figure);
	};
	return (
		<tr className="border-ch-hair border-t">
			<th scope="row" className="py-1 text-start font-normal">
				{label}
			</th>
			<td className="ch-figures py-1 text-end">{value(white)}</td>
			<td className="ch-figures py-1 text-end">{value(black)}</td>
		</tr>
	);
}
