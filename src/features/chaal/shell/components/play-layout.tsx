import { ShrinkIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { m } from "@/paraglide/messages";

/**
 * The play pages' layout (a game on Lichess, a local game, a replay, watching; Task 78,
 * decision 0267; Task 119, decision 0337). Board first: on a phone held upright the strips sit
 * above and below the board and the controls under it, within reach of a thumb. On a phone on
 * its side (`land:`) the board is as tall as the screen with the strips and controls beside it.
 * From `lg` the board takes the viewport's height and the strips, the clocks, the moves, the
 * steps and the game's actions are the column beside it, as the comp draws the game page.
 * Zen hides the rest. The areas are `.ch-play` in `src/styles/chaal.css`.
 */
export function PlayLayout({
	top,
	board,
	bottom,
	steps,
	actions,
	extra,
	side,
	zen = false,
	busy,
	className,
	...rest
}: {
	/** The strip of the player at the top of the board (the opponent). */
	top: ReactNode;
	board: ReactNode;
	/** The strip of the player at the foot of the board. */
	bottom: ReactNode;
	/** Stepping through the moves (`GameControls`). */
	steps?: ReactNode;
	/** The game's own actions (`PlayAction`s): beside the steps on a phone, under your strip from `lg`. */
	actions?: ReactNode;
	/** What asks for an answer or a key: typed moves, offers, berserk, the phone's move strip. */
	extra?: ReactNode;
	/** The page's column: the game's facts, the result, the move table, the chat. */
	side?: ReactNode;
	zen?: boolean;
	busy?: boolean;
	className?: string;
} & Omit<ComponentProps<"div">, "children">) {
	return (
		<div
			{...rest}
			data-zen={zen || undefined}
			aria-busy={busy || undefined}
			className={`ch-play w-full pt-2 pb-8 sm:px-6 lg:px-8 lg:pt-6 lg:pb-6 land:pb-2 ${className ?? ""}`}
		>
			<div className="ch-play-top px-4 sm:px-0">{top}</div>
			<div className="ch-play-board">{board}</div>
			<div className="ch-play-bottom px-4 sm:px-0">{bottom}</div>
			{steps ? <div className="ch-play-steps px-4 sm:px-0">{steps}</div> : null}
			{actions ? (
				// biome-ignore lint/a11y/useSemanticElements: a row of buttons, not form controls (as GameControls).
				<div
					role="group"
					aria-label={m.chaal_actions_label()}
					className="ch-play-actions flex items-center gap-1 pe-4 sm:pe-0 lg:gap-2 lg:pe-0"
				>
					{actions}
				</div>
			) : null}
			{extra ? <div className="ch-play-extra flex min-w-0 flex-col gap-2 px-4 sm:px-0">{extra}</div> : null}
			{side ? <div className="ch-play-side flex min-w-0 flex-col gap-4 px-4 sm:px-0">{side}</div> : null}
		</div>
	);
}

/**
 * The board's place before there's a game (a game read after hydration, or said missing): the
 * same grid, strips' heights and square as the game, so nothing moves when it arrives.
 */
export function BoardPlace({ children, busy }: { children?: ReactNode; busy?: boolean }) {
	return (
		<PlayLayout
			busy={busy}
			top={<div className="h-12" />}
			board={children ?? <Skeleton className="aspect-square w-full rounded-none" />}
			bottom={<div className="h-12" />}
		/>
	);
}

/** Said in the board's place: a framed square of the board's size, for a title, a line and what to do. */
export const SAID_PLATE =
	"ch-frame flex aspect-square w-full flex-col items-start justify-center gap-4 bg-ch-plate p-6 sm:p-10";

/**
 * One of the game's actions (Takeback, Offer draw, Resign…): an icon on a phone, where it shares
 * the steps' row, and a labelled outline button from `lg`, as the comp has them. Its name is its
 * label either way.
 */
export function PlayAction({
	icon,
	label,
	end = false,
	className,
	...props
}: {
	icon: ReactNode;
	label: string;
	/** Pushed to the row's end from `lg` (Resign, away from the others). */
	end?: boolean;
} & Omit<ComponentProps<typeof Button>, "children" | "variant" | "size">) {
	return (
		<Button
			type="button"
			variant="ghost"
			size="icon"
			title={label}
			className={`ch-press lg:h-10 lg:w-auto lg:border lg:border-ch-ink lg:px-4 ${end ? "lg:ms-auto" : ""} ${className ?? ""}`}
			{...props}
		>
			<span aria-hidden className="contents lg:hidden">
				{icon}
			</span>
			<span className="max-lg:sr-only">{label}</span>
		</Button>
	);
}

/** Zen's way out on a touch screen (the keyboard has `z`): a quiet button above the board. */
export function ZenExit({ onExit }: { onExit: () => void }) {
	return (
		<div className="flex w-full justify-end px-4 pt-2 sm:px-6 lg:px-8">
			<Button type="button" variant="outline" size="sm" onClick={onExit} data-testid="chaal-zen-exit">
				<ShrinkIcon aria-hidden />
				{m.chaal_zen_exit()}
			</Button>
		</div>
	);
}
