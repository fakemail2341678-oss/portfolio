import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { showSan } from "../../chess/lib/notation";
import { sideName } from "../../chess/lib/speech";
import { chaalLinks } from "../../links";
import type { ChaalReplay, Judgement } from "../../players/schema";
import { PuzzlePlace, TrainerSolver } from "../../puzzles/components/puzzle-solver-board";
import { useChaalPreferences } from "../../settings/hooks/use-preferences";
import { type GameMistake, MISTAKE_SIDES, type MistakeSide, mistakesOf } from "../lib/mistakes";
import { replayLine } from "../lib/replay";

/** The annotator's symbols, as the replay's move list shows them. */
const MARKS: Readonly<Record<Judgement, string>> = { inaccuracy: "?!", mistake: "?", blunder: "??" };

const judgementName = (judgement: Judgement) =>
	judgement === "blunder" ? m.chaal_mistakes_blunder() : m.chaal_mistakes_mistake();

const sideLabel = (side: MistakeSide) => (side === "all" ? m.chaal_mistakes_side_all() : sideName(side));

/** "14…Qxd4" in the player's notation: the move as numbered in the game. */
const moveText = (mistake: GameMistake, san: string, notation: "figurine" | "letters") =>
	`${mistake.number}${mistake.color === "black" ? "…" : "."}${showSan(san, notation)}`;

/**
 * A finished game's mistakes on the puzzle trainer (Task 54, decision 0480), at
 * `/app/chaal/game/$id?practice=`: each mistake or blunder of the side chosen, in the game's
 * order, opens on the position before the opponent's move; the player finds the move the
 * analysis gave instead. Beside it: whose mistakes, and the list with what each one came to
 * (solved without help, or missed). The results last as long as the page.
 */
export function MistakesTrainer({ game, side }: { game: ChaalReplay; side: MistakeSide }) {
	const { preferences } = useChaalPreferences();
	const [line] = useState(() => replayLine(game));
	const mistakes = mistakesOf(game, line, side);
	const [at, setAt] = useState(0);
	const [results, setResults] = useState<Readonly<Record<string, boolean>>>({});
	const current = mistakes[at];
	const solved = Object.values(results).filter(Boolean).length;

	const heading = (
		<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
			<h1 id="chaal-puzzle-heading" className="ch-display text-ch-title" data-testid="chaal-puzzle-title">
				{m.chaal_mistakes_title()}
			</h1>
			{current ? (
				<p className="ch-figures text-ch-muted text-sm" data-testid="chaal-mistakes-count">
					{m.chaal_mistakes_count({ at: String(at + 1), total: String(mistakes.length) })}
				</p>
			) : null}
		</div>
	);

	const extra = (
		<>
			<nav aria-label={m.chaal_mistakes_sides()} className="flex flex-wrap gap-1.5" data-testid="chaal-mistakes-sides">
				{MISTAKE_SIDES.map((value) => (
					<Link
						key={value}
						{...chaalLinks.game(game.id, { practice: value })}
						aria-current={value === side ? "page" : undefined}
						className="rounded-sm border border-ch-hair px-2.5 py-1 text-sm outline-none hover:border-ch-ink focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[current=page]:border-ch-ink aria-[current=page]:bg-ch-ink aria-[current=page]:text-ch-on-ink"
					>
						{sideLabel(value)}
					</Link>
				))}
			</nav>
			{mistakes.length > 0 ? (
				<section aria-labelledby="chaal-mistakes-list" className="flex flex-col gap-2">
					<div className="flex flex-wrap items-baseline justify-between gap-x-4">
						<h2 id="chaal-mistakes-list" className="font-semibold text-sm">
							{m.chaal_mistakes_list()}
						</h2>
						<p className="text-ch-muted text-xs" data-testid="chaal-mistakes-score">
							{m.chaal_mistakes_score({ solved: String(solved), total: String(mistakes.length) })}
						</p>
					</div>
					<ol className="flex flex-wrap gap-1.5" data-testid="chaal-mistakes-list">
						{mistakes.map((mistake, index) => {
							const result = results[mistake.id];
							return (
								<li key={mistake.id}>
									<button
										type="button"
										onClick={() => setAt(index)}
										aria-current={index === at ? "step" : undefined}
										data-result={result === undefined ? "open" : result ? "solved" : "missed"}
										className="flex flex-col items-start rounded-sm border border-ch-hair px-2 py-1 text-start outline-none hover:border-ch-ink focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[current=step]:border-ch-ink aria-[current=step]:border-2"
									>
										<span className="ch-figures font-bold text-sm" dir="ltr">
											{moveText(mistake, mistake.played.san, preferences.notation)}
											<span className="text-ch-mark">{MARKS[mistake.judgement]}</span>
										</span>
										<span className={`text-xs ${result === false ? "text-ch-danger" : "text-ch-muted"}`}>
											{result === undefined
												? judgementName(mistake.judgement)
												: result
													? m.chaal_mistakes_solved()
													: m.chaal_mistakes_missed()}
										</span>
									</button>
								</li>
							);
						})}
					</ol>
				</section>
			) : null}
		</>
	);

	const back = (
		<Button asChild variant="outline">
			<Link {...chaalLinks.game(game.id)} data-testid="chaal-mistakes-back">
				<ArrowLeftIcon aria-hidden />
				{m.chaal_mistakes_back()}
			</Link>
		</Button>
	);

	let body: ReactNode;
	if (!current)
		body = (
			<PuzzlePlace
				heading={heading}
				message={game.analysis ? m.chaal_mistakes_none() : m.chaal_mistakes_not_analysed()}
				action={back}
				extra={extra}
			/>
		);
	else
		body = (
			<TrainerSolver
				key={current.id}
				puzzle={current}
				heading={heading}
				line={
					<>
						<span className="sr-only">{m.chaal_mistakes_played()} </span>
						<span className="ch-figures" dir="ltr">
							{moveText(current, current.played.san, preferences.notation)}
							{MARKS[current.judgement]}
						</span>
						{` · ${judgementName(current.judgement)}`}
					</>
				}
				facts={
					<p className="text-sm" data-testid="chaal-mistakes-facts">
						{m.chaal_mistakes_facts({
							played: moveText(current, current.played.san, preferences.notation),
							best: moveText(current, current.best.san, preferences.notation),
						})}
					</p>
				}
				onResult={({ won }) => setResults((previous) => ({ ...previous, [current.id]: won }))}
				next={
					at < mistakes.length - 1 ? (
						<Button type="button" onClick={() => setAt(at + 1)} data-testid="chaal-mistakes-next">
							{m.chaal_mistakes_next()}
							<ArrowRightIcon aria-hidden className="rtl:rotate-180" />
						</Button>
					) : (
						back
					)
				}
				extra={extra}
			/>
		);

	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="chaal-mistakes">
			{body}
		</main>
	);
}
