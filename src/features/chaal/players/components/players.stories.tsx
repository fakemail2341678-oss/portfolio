import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { expect, userEvent, waitFor } from "storybook/test";
import { withChaal } from "../../../../../.storybook/mocks/chaal";
import { leaderboard, playerGames, replay } from "../../../../../.storybook/mocks/functions/chaal/players";
import { MistakesTrainer } from "../../game/components/mistakes-page";
import { ReplayBoard } from "../../game/components/replay-page";
import { GameRow } from "./game-row";
import { Leaderboard } from "./players-page";

/**
 * Players and games (Task 81): a leaderboard, a player's games as rows, a finished
 * game's replay with Lichess's analysis (the eval graph, each side's summary, the
 * judgements beside the moves) or without it, and its mistakes on the trainer (Task 54). Play functions find things by test id, never
 * by English text (the second pass is Nepali).
 */

const meta = {
	title: "Chaal/Players",
	decorators: [withChaal],
	parameters: { layout: "fullscreen" },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const Ground = ({ children }: { children: ReactNode }) => (
	<main className="min-h-dvh bg-ch-ground p-6 text-ch-ink">{children}</main>
);

export const LeaderboardTable: Story = {
	render: () => (
		<Ground>
			<Leaderboard board={leaderboard} />
		</Ground>
	),
	play: async ({ canvasElement }) => {
		await expect(canvasElement.querySelectorAll("[data-testid=chaal-leaderboard] tbody tr")).toHaveLength(3);
	},
};

export const GameRows: Story = {
	render: () => (
		<Ground>
			<ul className="ch-rule flex max-w-xl flex-col">
				{playerGames.games.map((game) => (
					<GameRow key={game.id} game={game} perspective="kathmandu_knight" />
				))}
			</ul>
		</Ground>
	),
	play: async ({ canvasElement }) => {
		await expect(canvasElement.querySelectorAll("[data-testid=chaal-game-row]")).toHaveLength(3);
	},
};

export const ReplayAnalysed: Story = {
	render: () => <ReplayBoard game={replay} />,
	play: async ({ canvasElement }) => {
		await expect(canvasElement.querySelector("[data-testid=chaal-replay-summary]")).not.toBeNull();
		// Black's one blunder is there to practise.
		await expect(canvasElement.querySelector("[data-testid=chaal-replay-practise]")).not.toBeNull();
		// It opens at the end: the mate is on the board; the first step goes back to the start.
		await waitFor(() => expect(canvasElement.querySelector('[data-at="f7"][data-piece="wQ"]')).not.toBeNull());
		// The controls' first button goes to the start.
		const first = canvasElement.querySelector<HTMLButtonElement>("[data-testid=chaal-controls] button");
		if (!first) throw new Error("no controls");
		await userEvent.click(first);
		await waitFor(() => expect(canvasElement.querySelector('[data-at="d1"][data-piece="wQ"]')).not.toBeNull());
	},
};

export const ReplayNotAnalysed: Story = {
	render: () => (
		<ReplayBoard
			game={{
				...replay,
				analysis: null,
				white: { ...replay.white, analysis: null },
				black: { ...replay.black, analysis: null },
			}}
		/>
	),
	play: async ({ canvasElement }) => {
		await expect(canvasElement.querySelector("[data-testid=chaal-replay-not-analysed]")).not.toBeNull();
	},
};

export const Mistakes: Story = {
	render: () => <MistakesTrainer game={replay} side="all" />,
	play: async ({ canvasElement }) => {
		const board = () => canvasElement.querySelector("[data-testid=chaal-puzzle-board]");
		// The opponent's move plays, then it's the player's turn: Black, before 3…Nd4??.
		await waitFor(() => expect(board()?.getAttribute("data-phase")).toBe("play"));
		await expect(canvasElement.querySelectorAll("[data-testid=chaal-mistakes-list] button")).toHaveLength(1);
		const solution = canvasElement.querySelector<HTMLButtonElement>("[data-testid=chaal-puzzle-solution]");
		if (!solution) throw new Error("no solution button");
		await userEvent.click(solution);
		// The solution shows: the position is missed, and the facts say both moves.
		await waitFor(() => expect(board()?.getAttribute("data-phase")).toBe("failed"));
		await expect(canvasElement.querySelector("[data-result=missed]")).not.toBeNull();
		await expect(canvasElement.querySelector("[data-testid=chaal-mistakes-facts]")).not.toBeNull();
	},
};
