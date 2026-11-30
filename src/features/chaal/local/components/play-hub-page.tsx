import { useSearch } from "@tanstack/react-router";
import { CpuIcon, UsersIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { useChaalStatus } from "@/features/chaal/shell/hooks/use-chaal-status";
import { useSession } from "@/hooks/use-session";
import { m } from "@/paraglide/messages";
import { formatTimeControl } from "../../chess/lib/clock";
import { OnlinePlay } from "../../play/components/online-play-panel";
import { sideChoiceText } from "../../play/labels";
import { playSearch } from "../../search";
import { useRememberedChoices } from "../hooks/use-remembered-choices";
import { useStartLocalGame } from "../hooks/use-start";
import { boardChoicesSchema, computerChoicesSchema } from "../schema";
import { type BoardLayout, LOCAL_LEVELS, LOCAL_TIME_CONTROLS, type LocalSetup } from "../types";
import { Choice, ChoicesDisclosure } from "./choice-picker";
import { GameHistory } from "./game-history-list";

/** A clock choice's value: "none", or "300+3". */
type ClockValue = "none" | `${number}+${number}`;

const clockOptions = () => [
	{ value: "none" as ClockValue, label: m.chaal_local_no_clock() },
	...LOCAL_TIME_CONTROLS.map((control) => ({
		value: `${control.initial}+${control.increment}` as ClockValue,
		label: formatTimeControl(control),
	})),
];

const clockOf = (value: ClockValue) => {
	if (value === "none") return null;
	const [initial, increment] = value.split("+").map(Number);
	return { initial: initial ?? 0, increment: increment ?? 0 };
};

/**
 * /app/chaal/play (PLAN Tasks 76 and 77): the play hub. Online on Lichess first (the
 * Lichess AI, a player by name or a link, and what's live now), then offline: against the
 * computer (Stockfish at a level 1–8, a side, an optional clock) or over the board (two
 * people at this screen, a clock with increment, the board flipping or face to face), then
 * the games played here.
 */
export function ChaalPlayHub() {
	const session = useSession();
	const status = useChaalStatus();
	const off = status?.features.local === false;
	// Not the route's own API: the hub renders in stories too, outside its route.
	const search = playSearch.parse(useSearch({ strict: false }));
	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="chaal-play">
			<div className="flex w-full flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
				<header className="flex flex-col gap-2">
					<h1 className="ch-display text-ch-title">{m.chaal_play_title()}</h1>
					<p className="max-w-prose text-ch-muted">{m.chaal_play_lead()}</p>
				</header>
				<OnlinePlay search={search} />
				<section
					id="offline"
					className="flex scroll-mt-20 flex-col gap-5"
					aria-labelledby="chaal-offline-title"
					data-testid="chaal-offline"
				>
					<div className="flex flex-col gap-1">
						<h2 id="chaal-offline-title" className="ch-display text-ch-head">
							{m.chaal_offline_title()}
						</h2>
						<p className="max-w-prose text-ch-muted text-sm">
							{session ? m.chaal_play_lead_account() : m.chaal_play_lead_device()}
						</p>
					</div>
					{off ? (
						<p className="ch-rule py-4" data-testid="chaal-play-off">
							{m.chaal_play_local_off()}
						</p>
					) : (
						<div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
							<ComputerSetup />
							<BoardSetup />
						</div>
					)}
				</section>
				<GameHistory signedIn={Boolean(session)} />
			</div>
		</main>
	);
}

/**
 * One way to play (Task 119a): a ruled panel with its icon, name and line, then the line of
 * its last choices with Start beside it (one tap) and Change, which opens the choices.
 */
function SetupPanel({
	icon,
	title,
	body,
	summary,
	children,
	onStart,
	starting,
	testId,
}: {
	icon: ReactNode;
	title: string;
	body: string;
	summary: string;
	children: ReactNode;
	onStart: () => void;
	starting: boolean;
	testId: string;
}) {
	return (
		<section className="ch-rule flex flex-col gap-3 pt-4" aria-labelledby={`${testId}-title`} data-testid={testId}>
			<div className="flex items-start gap-3">
				<span className="mt-1 text-ch-ink" aria-hidden>
					{icon}
				</span>
				<div className="flex flex-col gap-1">
					<h3 id={`${testId}-title`} className="ch-display text-xl">
						{title}
					</h3>
					<p className="text-pretty text-ch-muted text-sm">{body}</p>
				</div>
			</div>
			<div className="flex items-start gap-4 border-ch-hair border-t pt-2">
				<ChoicesDisclosure summary={summary} testId={`${testId}-choices`}>
					{children}
				</ChoicesDisclosure>
				<Button
					type="button"
					onClick={onStart}
					disabled={starting}
					size="lg"
					className="ch-press shrink-0 px-6"
					data-testid={`${testId}-start`}
				>
					{m.chaal_play_start()}
				</Button>
			</div>
		</section>
	);
}

/** A remembered clock that the hub still offers, else the default. */
const offeredClock = (value: string, fallback: ClockValue): ClockValue =>
	clockOptions().some((option) => option.value === value) ? (value as ClockValue) : fallback;

const clockText = (value: ClockValue) => clockOptions().find((option) => option.value === value)?.label ?? "";

function ComputerSetup() {
	const start = useStartLocalGame();
	const [choices, setChoices] = useRememberedChoices("computer", computerChoicesSchema, {
		level: "3",
		color: "random",
		clock: "none",
	});
	const { level, color } = choices;
	const clock = offeredClock(choices.clock, "none");
	const [starting, setStarting] = useState(false);
	const onStart = async () => {
		setStarting(true);
		const setup: LocalSetup = { mode: "engine", level: Number(level), color, clock: clockOf(clock) };
		await start(setup).finally(() => setStarting(false));
	};
	return (
		<SetupPanel
			icon={<CpuIcon className="size-6" />}
			title={m.chaal_local_vs_computer()}
			body={m.chaal_play_computer_body()}
			summary={[m.chaal_play_summary_level({ level }), sideChoiceText(color), clockText(clock)].join(" · ")}
			onStart={() => void onStart()}
			starting={starting}
			testId="chaal-play-computer"
		>
			<Choice
				legend={m.chaal_play_level()}
				name="level"
				value={level}
				onChange={(next) => setChoices({ ...choices, level: next })}
				columns={4}
				options={LOCAL_LEVELS.map((value) => ({ value: String(value), label: String(value) }))}
				testId="chaal-play-level"
			/>
			<Choice
				legend={m.chaal_play_side()}
				name="side"
				value={color}
				onChange={(next) => setChoices({ ...choices, color: next })}
				columns={3}
				options={[
					{ value: "white", label: m.chaal_white() },
					{ value: "random", label: m.chaal_play_side_random() },
					{ value: "black", label: m.chaal_black() },
				]}
				testId="chaal-play-side"
			/>
			<Choice
				legend={m.chaal_play_clock()}
				name="computer-clock"
				value={clock}
				onChange={(next) => setChoices({ ...choices, clock: next })}
				columns={4}
				options={clockOptions()}
				testId="chaal-play-computer-clock"
			/>
		</SetupPanel>
	);
}

function BoardSetup() {
	const start = useStartLocalGame();
	const [choices, setChoices] = useRememberedChoices("board", boardChoicesSchema, { clock: "600+5", layout: "flip" });
	const clock = offeredClock(choices.clock, "600+5");
	const { layout } = choices;
	const [starting, setStarting] = useState(false);
	const onStart = async () => {
		setStarting(true);
		await start({ mode: "board", clock: clockOf(clock), layout }).finally(() => setStarting(false));
	};
	return (
		<SetupPanel
			icon={<UsersIcon className="size-6" />}
			title={m.chaal_local_over_board()}
			body={m.chaal_play_board_body()}
			summary={[clockText(clock), layout === "flip" ? m.chaal_play_layout_flip() : m.chaal_play_layout_tablet()].join(
				" · ",
			)}
			onStart={() => void onStart()}
			starting={starting}
			testId="chaal-play-board"
		>
			<Choice
				legend={m.chaal_play_clock()}
				name="board-clock"
				value={clock}
				onChange={(next) => setChoices({ ...choices, clock: next })}
				columns={4}
				options={clockOptions()}
				testId="chaal-play-board-clock"
			/>
			<Choice
				legend={m.chaal_play_layout()}
				name="layout"
				value={layout}
				onChange={(next: BoardLayout) => setChoices({ ...choices, layout: next })}
				columns={2}
				options={[
					{ value: "flip", label: m.chaal_play_layout_flip(), hint: m.chaal_play_layout_flip_hint() },
					{ value: "tablet", label: m.chaal_play_layout_tablet(), hint: m.chaal_play_layout_tablet_hint() },
				]}
				testId="chaal-play-layout"
			/>
		</SetupPanel>
	);
}
