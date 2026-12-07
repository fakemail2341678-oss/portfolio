// @vitest-environment jsdom
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { Board } from "@/features/chaal/board/components/board";
import { type PlayedMove, START_FEN } from "@/features/chaal/chess/lib/rules";
import { pieceWord, sideName, spokenTurn } from "@/features/chaal/chess/lib/speech";
import { m } from "@/paraglide/messages";
import { announced, inLocale, LOCALES, listen } from "../../utils/screen-reader";

/**
 * What a screen reader says on Chaal's board (G44, decision 0262): the grid by name with its keys
 * and the square under the cursor, each square with its piece, and every pick-up, put-back,
 * refusal and move through the board's live region. A harness plays the moves back, as a page does.
 */
function Harness() {
	const [state, setState] = useState<{ fen: string; last: PlayedMove | null }>({ fen: START_FEN, last: null });
	return (
		<Board
			movable="both"
			fen={state.fen}
			lastMove={state.last}
			onMove={(move) => setState({ fen: move.fen, last: move })}
		/>
	);
}

describe.each(LOCALES)("Chaal's board, read aloud (%s)", (locale) => {
	beforeEach(() => inLocale(locale));

	it("names the board and its squares, and says each step of a move from the keyboard", async () => {
		const user = userEvent.setup();
		render(<Harness />);
		const reader = await listen();
		const square = (at: string, piece: string) =>
			m.chaal_board_square_piece({ square: at, side: sideName("white"), piece: pieceWord(piece) });
		const grid = (active: string) =>
			`grid, ${m.chaal_board_label()}, ${m.chaal_board_keys()}, active descendant ${active}`;

		// Tabbing in: the grid, how to use it, and the square under the cursor.
		await user.tab();
		expect(await reader.said()).toContain(grid(square("e2", "p")));

		// Picking up and putting back are said; so is a square the piece cannot reach.
		await user.keyboard("{Enter}");
		expect(announced(await reader.said())).toEqual([m.chaal_board_picked({ piece: pieceWord("p"), square: "e2" })]);
		await user.keyboard("{Escape}");
		expect(announced(await reader.said())).toEqual([m.chaal_board_put_back()]);
		await user.keyboard("{Enter}{ArrowUp}{ArrowUp}{ArrowUp}{Enter}");
		expect(announced(await reader.said()).at(-1)).toBe(m.chaal_board_illegal());

		// Back to e2: picked up, two squares up, put down, and the move said in words.
		await user.keyboard("{Escape}{ArrowDown}{ArrowDown}{ArrowDown}{Enter}{ArrowUp}{ArrowUp}{Enter}");
		expect(announced(await reader.said()).at(-1)).toBe(spokenTurn("e4", "white"));

		// Read through, the cursor is on the moved pawn and every square says what is on it.
		const read = await reader.readAll();
		expect(read).toContain(grid(`${square("e4", "p")}, ${m.chaal_board_last_move()}`));
		expect(read.filter((phrase) => phrase.startsWith("gridcell, "))).toHaveLength(64);
		expect(read).toContain(`gridcell, ${square("e4", "p")}, ${m.chaal_board_last_move()}, not selected`);
		expect(read).toContain(`gridcell, e2, ${m.chaal_board_last_move()}, not selected`);
	});
});
