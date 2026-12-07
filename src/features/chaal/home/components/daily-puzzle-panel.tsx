import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { MiniBoard } from "../../board/components/mini-board";
import { ToMoveMark } from "../../board/components/to-move-mark";
import type { Square } from "../../board/lib/fen";
import { sideName } from "../../chess/lib/speech";
import { chaalLinks } from "../../links";
import { themeName } from "../../puzzles/lib/themes";
import type { ChaalPuzzle } from "../../puzzles/schema";
import { useChaalPreferences } from "../../settings/hooks/use-preferences";

/**
 * The puzzle of the day on the home (Task 119, decision 0337; the comp's home): its rating and
 * first theme, the position the player solves from as a plate with the opponent's last move
 * ringed, whose move it is, and Solve, which opens the puzzles page on it.
 */
export function DailyPuzzle({ puzzle }: { puzzle: ChaalPuzzle }) {
	const { preferences } = useChaalPreferences();
	const side = sideName(puzzle.color);
	const theme = puzzle.themes.map(themeName).find((name) => name !== null);
	const marks = [puzzle.lastMove.uci.slice(0, 2), puzzle.lastMove.uci.slice(2, 4)] as Square[];
	return (
		<section aria-labelledby="chaal-home-daily" className="flex flex-col gap-4" data-testid="chaal-home-daily">
			<div className="ch-rule flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pt-4">
				<h2 id="chaal-home-daily" className="ch-display text-ch-head">
					{m.chaal_puzzle_daily()}
				</h2>
				<p className="text-ch-muted text-sm">
					<span className="ch-figures" dir="ltr">
						{puzzle.rating}
					</span>
					{theme ? ` · ${theme}` : null}
				</p>
			</div>
			<MiniBoard
				fen={puzzle.fen}
				orientation={puzzle.color}
				marks={marks}
				theme={preferences.board}
				pieces={preferences.pieces}
				coordinates={preferences.coordinates}
				label={m.chaal_home_puzzle_label({ side })}
				className="w-full"
			/>
			<div className="flex items-center justify-between gap-4">
				<ToMoveMark side={puzzle.color} />
				<Button asChild className="ch-press px-6" data-testid="chaal-home-solve">
					<Link {...chaalLinks.puzzles()}>{m.chaal_home_solve()}</Link>
				</Button>
			</div>
		</section>
	);
}
