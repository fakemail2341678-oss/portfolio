import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CircleStopIcon, PlayIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { tasklineKeys } from "../../keys";
import { tasklineLinks } from "../../links";
import { tasklineMutations, tasklineNavQueryOptions } from "../../queries";
import { parseTaskRef } from "../../schema";
import { type RunningTimer, SANDBOX_SEGMENT, type TasklineNav } from "../../types";
import { elapsedClock, formatDuration } from "../lib/duration";

/**
 * The timer (Task 53, decision 0218): one runs per person, started from a task and
 * stopped from it or from the topbar's pill. The server stamps the start; the page
 * only counts from it, so a reload (or another tab) shows the same time. Neither is sent
 * again after a lost answer (decision 0324), but both show at once (0398): Start puts a
 * provisional timer (no id yet) in the topbar's pill and turns the button to Stop, and the
 * server's timer replaces it; Stop takes the pill away. A refusal puts back what was there.
 */

/** The id of a timer shown before the server has started it: it can't be stopped yet. */
const PROVISIONAL = "";

/** Sets the nav's timer, and returns the one it replaces (to put back on a failure). */
function useNavTimer(userId: string) {
	const queryClient = useQueryClient();
	return (timer: RunningTimer | null): RunningTimer | null => {
		const before = queryClient.getQueryData<TasklineNav>(tasklineKeys.nav(userId))?.timer ?? null;
		queryClient.setQueryData<TasklineNav>(tasklineKeys.nav(userId), (nav) =>
			nav ? { ...nav, timer, readAt: new Date().toISOString() } : nav,
		);
		return before;
	};
}

/**
 * Now, ticking every second after hydration. It starts at `from` (when the server
 * read the timer), so the server's render and the browser's first one agree.
 */
function useSecondClock(from: number): number {
	const [now, setNow] = useState(from);
	useEffect(() => {
		setNow(Date.now());
		// timer: ticks each second to show the running timer, a clock and no debounce or throttle
		const id = window.setInterval(() => setNow(Date.now()), 1000);
		return () => window.clearInterval(id);
	}, []);
	return now;
}

/** Stops the caller's timer; says what it logged (or that it ran under a minute and was dropped). */
function useStopTimer(userId: string) {
	const setTimer = useNavTimer(userId);
	// What Stop took away, put back if the server refuses.
	const stopped = useRef<RunningTimer | null>(null);
	// On the mutation, not on `mutate()`: Stop unmounts the pill at once, and a `mutate()`
	// callback doesn't run once its component is gone (the mutation's own do).
	const stop = useCrudMutation(
		{
			...tasklineMutations.stopTimer(),
			onSuccess: (result) => {
				toast.success(
					result
						? m.taskline_timer_stopped({ duration: formatDuration(result.minutes) })
						: m.taskline_timer_discarded(),
				);
			},
		},
		{
			invalidate: [tasklineKeys.user(userId)],
			onFailure: (error) => {
				setTimer(stopped.current);
				toast.error(errorMessage(error));
			},
		},
	);
	return {
		pending: stop.isPending,
		stop: () => {
			stopped.current = setTimer(null);
			stop.mutate(undefined);
		},
	};
}

/** The topbar's pill while a timer runs: the task, the time so far, and Stop. */
export function TimerPill({ timer, readAt, userId }: { timer: RunningTimer; readAt: string; userId: string }) {
	const now = useSecondClock(Date.parse(readAt) || Date.parse(timer.startedAt));
	const { stop, pending } = useStopTimer(userId);
	const label = timer.ref ?? timer.projectKey;
	return (
		<div
			className="flex h-8 max-w-56 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 ps-2.5 pe-0.5"
			data-testid="timer-pill"
		>
			<span className="size-2 shrink-0 animate-pulse rounded-full bg-primary motion-reduce:animate-none" aria-hidden />
			{timer.ref ? (
				<Link
					{...tasklineLinks.task(timer.ws, timer.ref)}
					className="min-w-0 truncate font-mono text-caption hover:underline"
					title={timer.title}
				>
					{label}
				</Link>
			) : (
				<span className="min-w-0 truncate font-mono text-caption">{label}</span>
			)}
			<span role="timer" className="text-caption tabular-nums" data-testid="timer-elapsed">
				{elapsedClock(timer.startedAt, now)}
			</span>
			<Button
				variant="ghost"
				size="sm"
				className="h-7 shrink-0 gap-1 rounded-full px-2 text-primary hover:text-primary"
				disabled={pending || timer.id === PROVISIONAL}
				onClick={stop}
				data-testid="timer-pill-stop"
			>
				<CircleStopIcon aria-hidden />
				<span aria-hidden>{m.taskline_timer_stop_short()}</span>
				<span className="sr-only">{m.taskline_timer_stop_on({ task: label })}</span>
			</Button>
		</div>
	);
}

/** Start or Stop on a task: Stop while the caller's timer runs on this task, else Start (which stops any other). */
export function TimerButton({
	ws,
	taskRef,
	title,
	userId,
}: {
	ws: string;
	taskRef: string;
	title: string;
	userId: string;
}) {
	const { data: nav } = useQuery({ ...tasklineNavQueryOptions(userId), enabled: userId !== "" });
	const setTimer = useNavTimer(userId);
	// What Start replaced (another task's timer, or none), put back if the server refuses.
	const replaced = useRef<RunningTimer | null>(null);
	const start = useCrudMutation(
		{
			...tasklineMutations.startTimer(),
			onSuccess: (timer) => {
				setTimer(timer);
				toast.success(m.taskline_timer_started({ task: timer.ref ?? taskRef }));
			},
		},
		{
			invalidate: [tasklineKeys.user(userId)],
			onFailure: (error) => {
				setTimer(replaced.current);
				toast.error(errorMessage(error));
			},
		},
	);
	const { stop, pending } = useStopTimer(userId);
	const running = nav?.timer && nav.timer.ws === ws && nav.timer.ref === taskRef;
	if (running) {
		return (
			<Button
				variant="outline"
				size="sm"
				className="text-primary hover:text-primary"
				disabled={pending || start.isPending}
				onClick={stop}
				data-testid="task-timer-stop"
			>
				<CircleStopIcon aria-hidden />
				{m.taskline_timer_stop()}
			</Button>
		);
	}
	return (
		<Button
			variant="outline"
			size="sm"
			disabled={start.isPending}
			onClick={() => {
				replaced.current = setTimer({
					id: PROVISIONAL,
					ws,
					workspaceKind: ws === SANDBOX_SEGMENT ? "sandbox" : "team",
					projectKey: parseTaskRef(taskRef)?.key ?? "",
					ref: taskRef,
					title,
					startedAt: new Date().toISOString(),
				});
				start.mutate({ ws, ref: taskRef });
			}}
			data-testid="task-timer-start"
		>
			<PlayIcon aria-hidden />
			{m.taskline_timer_start()}
		</Button>
	);
}
