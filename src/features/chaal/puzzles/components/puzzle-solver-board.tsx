import { Link } from "@tanstack/react-router";
import { ChartSplineIcon, EyeIcon, LightbulbIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { Board } from "../../board/components/board";
import { MoveInput } from "../../board/components/move-input";
import type { Shape } from "../../board/components/shapes-overlay";
import { ToMoveMark } from "../../board/components/to-move-mark";
import { showSan } from "../../chess/lib/notation";
import { sideName } from "../../chess/lib/speech";
import { chaalLinks } from "../../links";
import { useChaalPreferences } from "../../settings/hooks/use-preferences";
import { OriginalLink } from "../../shell/components/original-link";
import { type TrainerResult, usePuzzleTrainer } from "../hooks/use-trainer";
import { type StripEntry, stripOf } from "../lib/strip";
import { themeName } from "../lib/themes";
import type { Trainer, TrainerPuzzle } from "../lib/trainer";
import type { ChaalPuzzle, PuzzleColor } from "../schema";

/**
 * The page's grid (`.ch-puzzle` in chaal.css, Task 119a, the comp): on a phone the side to
 * move, the board, the panel and the choices; from `lg` the board at the height and beside
 * it the side to move, the panel with its actions level with the board's foot, then the
 * choices. The pair sits in the middle of a wide screen, as the play pages' (decision 0337).
 */
const PUZZLE_GRID = "ch-puzzle w-full pb-8 sm:px-6 lg:px-8 lg:pt-6";

/**
 * The board's column. On a phone the ranks hang in the left margin, so the same margin on the
 * right keeps the frame in the middle of the screen (0275's phone puzzle sat against the right edge).
 */
const boardColumn = (coordinates: boolean) =>
	`ch-puzzle-board flex flex-col lg:items-end ${coordinates ? "max-sm:pe-6" : ""}`;

/** A row's side padding on a phone, where the grid has none. */
const PHONE_PAD = "px-4 sm:px-0";

const LICHESS = "https://lichess.org";

/** A link to the puzzle's or its game's original, inline in the "From a game between…" line. */
const original = "inline-flex items-center gap-0.5 underline underline-offset-2 hover:text-ch-ink";

/** A chess figure (a rating, how often it's been played): Latin digits in both languages, as the notation and clocks are (0275). */
const figure = (value: number) => formatNumber(value, {}, "en");

function statusOf(trainer: Trainer, won: boolean, streak: boolean): string {
	switch (trainer.phase) {
		case "intro":
			return m.chaal_puzzle_status_intro();
		case "play":
			return trainer.step === 0
				? m.chaal_puzzle_status_find({ side: sideName(trainer.puzzle.color) })
				: m.chaal_puzzle_status_continue();
		case "reply":
			return m.chaal_puzzle_status_right();
		case "wrong":
			return streak ? m.chaal_puzzle_status_streak_over() : m.chaal_puzzle_status_wrong();
		case "reveal":
			return m.chaal_puzzle_status_reveal();
		case "solved":
			return won ? m.chaal_puzzle_status_solved() : m.chaal_puzzle_status_solved_helped();
		case "failed":
			return m.chaal_puzzle_status_failed();
	}
}

/** The line from the position before the opponent's move, for the analysis board. */
const analysisOf = (trainer: Trainer) =>
	chaalLinks.analysis({
		fen: trainer.puzzle.before,
		moves: [trainer.puzzle.lastMove.uci, ...trainer.moves.map((move) => move.uci)].join("_"),
	});

/**
 * The comp's status line: the side to move with its swatch, and at the end what the position
 * is (a puzzle's rating and first theme, a mistake's move). Its row holds its height while
 * there's no puzzle, so nothing moves when one arrives.
 */
function PuzzleStatusLine({ side, children }: { side?: PuzzleColor; children?: ReactNode }) {
	return (
		<div
			className={`ch-puzzle-status flex min-h-7 items-center justify-between gap-4 ${PHONE_PAD}`}
			data-testid="chaal-puzzle-line"
		>
			{side ? (
				<>
					<ToMoveMark side={side} />
					<p className="text-ch-muted text-sm">{children}</p>
				</>
			) : null}
		</div>
	);
}

/** A puzzle's rating and first theme, as the home's puzzle of the day shows them. */
function PuzzleFigure({ puzzle }: { puzzle: ChaalPuzzle }) {
	const theme = puzzle.themes.map(themeName).find((name) => name !== null);
	return (
		<>
			<span className="sr-only">{m.chaal_puzzle_rating()} </span>
			<span className="ch-figures" dir="ltr">
				{figure(puzzle.rating)}
			</span>
			{theme ? ` · ${theme}` : null}
		</>
	);
}

/** The annotator's marks (vermilion, theirs alone, 0258): "!" on the player's right moves, "?" on a miss. */
const STRIP_MARKS: Readonly<Partial<Record<StripEntry["kind"], string>>> = { right: "!", wrong: "?" };

/** What each entry of the strip was, in words. */
function stripWords(kind: StripEntry["kind"]): string {
	switch (kind) {
		case "right":
			return m.chaal_puzzle_strip_right();
		case "reply":
			return m.chaal_puzzle_strip_reply();
		case "shown":
			return m.chaal_puzzle_strip_shown();
		case "wrong":
			return m.chaal_puzzle_strip_wrong();
		case "now":
			return m.chaal_puzzle_strip_now();
	}
}

/**
 * The annotated move strip (the comp): each move from the puzzle's position with what it was,
 * and the player's turn as its number and a "?" underlined in vermilion. A row of moves on a
 * phone, a ruled list from `lg`.
 */
function PuzzleStrip({ trainer, notation }: { trainer: Trainer; notation: "figurine" | "letters" }) {
	const entries = stripOf(trainer);
	return (
		<ol
			aria-label={m.chaal_puzzle_strip()}
			className="flex flex-wrap gap-x-6 gap-y-2 lg:flex-col lg:flex-nowrap lg:gap-0 lg:border-ch-hair lg:border-t"
			data-testid="chaal-puzzle-strip"
		>
			{entries.map((entry) => {
				const mark = STRIP_MARKS[entry.kind];
				return (
					<li
						key={`${entry.number}${entry.black ? "b" : "w"}`}
						data-kind={entry.kind}
						className="flex flex-col lg:flex-row lg:items-baseline lg:gap-4 lg:border-ch-hair lg:border-b lg:py-2"
					>
						<span className="ch-figures font-bold text-lg lg:min-w-24" dir="ltr">
							<span
								className={entry.kind === "now" ? "underline decoration-2 decoration-ch-mark underline-offset-4" : ""}
							>
								{entry.number}
								{entry.black ? "…" : "."}
								{entry.san ? showSan(entry.san, notation) : "?"}
							</span>
							{mark ? <span className="text-ch-mark">{mark}</span> : null}
						</span>
						<span className={`text-sm ${entry.kind === "wrong" ? "text-ch-danger" : "text-ch-muted"}`}>
							{stripWords(entry.kind)}
						</span>
					</li>
				);
			})}
		</ol>
	);
}

/** What a finished puzzle was: its rating, how often it's been played, its themes and its game. */
function PuzzleFacts({ puzzle }: { puzzle: ChaalPuzzle }) {
	const themes = puzzle.themes.flatMap((key) => {
		const name = themeName(key);
		return name ? [{ key, name }] : [];
	});
	const { white, black } = puzzle.game;
	return (
		<div className="flex flex-col gap-3 text-sm" data-testid="chaal-puzzle-facts">
			<dl className="grid grid-cols-2 gap-x-4 gap-y-1">
				<dt className="text-ch-muted">{m.chaal_puzzle_rating()}</dt>
				<dd className="ch-figures text-end" data-testid="chaal-puzzle-rating">
					{figure(puzzle.rating)}
				</dd>
				<dt className="text-ch-muted">{m.chaal_puzzle_plays()}</dt>
				<dd className="ch-figures text-end">{figure(puzzle.plays)}</dd>
			</dl>
			{themes.length > 0 ? (
				<ul className="flex flex-wrap gap-1.5" aria-label={m.chaal_puzzle_themes()} data-testid="chaal-puzzle-themes">
					{themes.map((theme) => (
						<li key={theme.key}>
							<Link
								{...chaalLinks.puzzles({ mode: "train", theme: theme.key })}
								className="block rounded-sm border border-ch-hair px-2 py-0.5 text-xs outline-none hover:border-ch-ink focus-visible:ring-[3px] focus-visible:ring-ring/50"
							>
								{theme.name}
							</Link>
						</li>
					))}
				</ul>
			) : null}
			<p className="text-ch-muted text-xs">
				{m.chaal_puzzle_from_game({
					white: white.rating ? `${white.name} (${white.rating})` : white.name,
					black: black.rating ? `${black.name} (${black.rating})` : black.name,
				})}{" "}
				<OriginalLink
					href={`${LICHESS}/${puzzle.game.id}`}
					rel="nofollow ugc noopener"
					className={original}
					iconClassName="size-3"
				>
					{m.chaal_open_original_game()}
				</OriginalLink>
				{" · "}
				<OriginalLink
					href={`${LICHESS}/training/${puzzle.id}`}
					rel="nofollow ugc noopener"
					className={original}
					iconClassName="size-3"
				>
					{m.chaal_puzzle_open_original()}
				</OriginalLink>
			</p>
		</div>
	);
}

/**
 * The panel's foot: the actions under a heavy rule, level with the board's foot from `lg`. They turn
 * on and off with the trainer's beats (the opponent's move 600 ms after the page opens, each reply),
 * so they switch at once: a label caught half faded in is a label without its contrast.
 */
function PuzzleActions({ children }: { children: ReactNode }) {
	return (
		<div
			className="flex flex-wrap items-center gap-2 border-ch-ink border-t-2 pt-3 *:transition-none *:max-sm:flex-1"
			data-testid="chaal-puzzle-actions"
		>
			{children}
		</div>
	);
}

/**
 * The board's place while there's no puzzle to show (loading, an error, nothing left, puzzles
 * off): the same grid and a board-sized plate, so nothing moves when one arrives.
 */
export function PuzzlePlace({
	heading,
	busy = false,
	message,
	action,
	extra,
}: {
	heading: ReactNode;
	busy?: boolean;
	message?: string;
	action?: ReactNode;
	extra?: ReactNode;
}) {
	const { preferences } = useChaalPreferences();
	return (
		<div className={PUZZLE_GRID}>
			<PuzzleStatusLine />
			<div className={boardColumn(preferences.coordinates)} aria-busy={busy || undefined}>
				<div
					className="flex aspect-square w-full items-center justify-center border-2 border-ch-ink bg-ch-plate p-6"
					data-testid="chaal-puzzle-place"
				>
					{message ? (
						<div className="flex max-w-xs flex-col items-center gap-3 text-center text-ch-ink">
							<p className="text-base">{message}</p>
							{action}
						</div>
					) : null}
				</div>
			</div>
			<section className={`ch-puzzle-panel flex flex-col gap-3 ${PHONE_PAD}`} aria-labelledby="chaal-puzzle-heading">
				{heading}
			</section>
			{extra ? <div className={`ch-puzzle-extra flex flex-col gap-4 ${PHONE_PAD}`}>{extra}</div> : null}
		</div>
	);
}

type SolverProps = {
	heading: ReactNode;
	streak?: boolean;
	onResult: (result: TrainerResult) => void;
	next: ReactNode;
	extra?: ReactNode;
};

/**
 * One puzzle on the board and its panel (decision 0269; the comp's page, Task
 * 119a). Render it with `key={puzzle.id}`: each puzzle starts afresh. `heading` is the page's
 * h1 and what sits by it (the streak's count); `next` is the button or link after the puzzle;
 * `extra` follows the panel (the modes, the choices, the progress).
 */
export function PuzzleSolver({ puzzle, ...props }: SolverProps & { puzzle: ChaalPuzzle }) {
	return (
		<TrainerSolver
			{...props}
			puzzle={puzzle}
			line={<PuzzleFigure puzzle={puzzle} />}
			facts={<PuzzleFacts puzzle={puzzle} />}
		/>
	);
}

/**
 * The trainer's board and panel for any position to solve (a Lichess puzzle, a game's mistake,
 * Task 54): `line` ends the status line, `facts` shows once it's over.
 */
export function TrainerSolver({
	puzzle,
	line,
	facts,
	heading,
	streak = false,
	onResult,
	next,
	extra,
}: SolverProps & { puzzle: TrainerPuzzle; line: ReactNode; facts: ReactNode }) {
	const { preferences } = useChaalPreferences();
	const volume = preferences.sounds ? preferences.volume : 0;
	const { trainer, done, won, move, hint, reveal } = usePuzzleTrainer({ puzzle, streak, volume, onResult });
	const shapes: Shape[] = trainer.hint ? [{ from: trainer.hint, brush: "mark" }] : [];
	const playing = trainer.phase === "play";
	return (
		<div className={PUZZLE_GRID}>
			<PuzzleStatusLine side={puzzle.color}>{line}</PuzzleStatusLine>
			<div className={boardColumn(preferences.coordinates)}>
				<div className="w-full" data-testid="chaal-puzzle-board" data-phase={trainer.phase} data-puzzle={puzzle.id}>
					<Board
						fen={trainer.fen}
						orientation={puzzle.color}
						movable={playing ? puzzle.color : "none"}
						lastMove={trainer.lastMove}
						onMove={move}
						shapes={shapes}
						autoQueen={preferences.autoQueen}
						coordinates={preferences.coordinates}
						theme={preferences.board}
						pieces={preferences.pieces}
						sound={volume > 0 ? volume : false}
						label={m.chaal_puzzle_board_label({ side: sideName(puzzle.color) })}
					/>
				</div>
			</div>
			<section className={`ch-puzzle-panel flex flex-col gap-3 ${PHONE_PAD}`} aria-labelledby="chaal-puzzle-heading">
				{heading}
				<p
					className={`min-h-[2.5rem] text-base ${trainer.phase === "wrong" ? "text-ch-danger" : ""}`}
					aria-live="polite"
					data-testid="chaal-puzzle-status"
					data-won={done ? String(won) : undefined}
				>
					{statusOf(trainer, won, streak)}
				</p>
				<PuzzleStrip trainer={trainer} notation={preferences.notation} />
				{done ? facts : null}
				<div className="flex flex-col gap-3 pt-2 lg:mt-auto">
					{/* Typed moves for keyboards; a phone's board is its input. */}
					{done ? null : (
						<div className="max-sm:hidden">
							<MoveInput fen={trainer.fen} onMove={move} disabled={!playing} notation={preferences.notation} />
						</div>
					)}
					<PuzzleActions>
						{done ? (
							<Button asChild variant="outline" data-testid="chaal-puzzle-analyse">
								<Link {...analysisOf(trainer)}>
									<ChartSplineIcon aria-hidden />
									{m.chaal_puzzle_analyse()}
								</Link>
							</Button>
						) : (
							<>
								{streak ? null : (
									<Button
										type="button"
										variant="outline"
										onClick={hint}
										disabled={!playing || trainer.hint !== null}
										data-testid="chaal-puzzle-hint"
									>
										<LightbulbIcon aria-hidden />
										{m.chaal_puzzle_hint()}
									</Button>
								)}
								<Button
									type="button"
									variant="outline"
									onClick={reveal}
									disabled={trainer.phase === "reveal"}
									data-testid="chaal-puzzle-solution"
								>
									<EyeIcon aria-hidden />
									{m.chaal_puzzle_solution()}
								</Button>
							</>
						)}
						{done ? <div className="flex *:flex-1 sm:ms-auto">{next}</div> : null}
					</PuzzleActions>
					{done ? null : <p className="text-ch-muted text-xs">{m.chaal_puzzle_help_note()}</p>}
				</div>
			</section>
			{extra ? <div className={`ch-puzzle-extra flex flex-col gap-4 ${PHONE_PAD}`}>{extra}</div> : null}
		</div>
	);
}
