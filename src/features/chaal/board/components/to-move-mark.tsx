import { m } from "@/paraglide/messages";
import type { Color } from "../../chess/lib/rules";
import { sideName } from "../../chess/lib/speech";

/**
 * "White to move" with its square swatch (the comp's line over a puzzle): an ink-bordered
 * square, filled with ink for Black and paper for White, then the words. The home's puzzle
 * of the day and the puzzle page show it.
 */
export function ToMoveMark({ side, className }: { side: Color; className?: string }) {
	return (
		<p className={`flex items-center gap-2 font-semibold ${className ?? ""}`} data-testid="chaal-to-move">
			<span
				aria-hidden
				className={`inline-block size-4 shrink-0 border-2 border-ch-ink ${side === "black" ? "bg-ch-ink" : "bg-ch-paper"}`}
			/>
			{m.chaal_board_to_move({ side: sideName(side) })}
		</p>
	);
}
