// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { Board } from "@/features/taskline/board/components/board";
import type { TasklineStatus, TaskSummary } from "@/features/taskline/types";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { announced, inLocale, LOCALES, listen } from "../../utils/screen-reader";

/**
 * What a screen reader says on Taskline's board (G44): each column by name, each card, the move
 * handle, and every Alt + arrow move through the board's live region (decision 0188).
 */
const status = (id: string, name: string, position: string): TasklineStatus => ({
	id,
	name,
	category: "started",
	color: "blue",
	position,
	wipLimit: null,
});
const task = (id: string, title: string, statusId: string, position: string): TaskSummary => ({
	id,
	ref: `WEB-${position.slice(1)}`,
	number: 1,
	type: "task",
	title,
	statusId,
	priority: 0,
	assigneeId: null,
	parentId: null,
	labelIds: [],
	position,
	startOn: null,
	dueOn: null,
	completedAt: null,
	checklist: { done: 0, total: 0 },
	updatedAt: "2026-10-31T00:00:00.000Z",
	sprintId: null,
	points: null,
	rank: "c000",
	estimateMinutes: null,
	milestoneId: null,
	blocked: false,
	fields: {},
	recurrence: null,
});

const STATUSES = [status("todo", "To do", "a0"), status("doing", "Doing", "a1")];

/** The board with three tasks; it applies each move, as the page does through its collection. */
function Harness() {
	const [tasks, setTasks] = useState([
		task("plan", "Plan", "todo", "a0"),
		task("build", "Build", "todo", "a1"),
		task("ship", "Ship", "doing", "a0"),
	]);
	return (
		<Board
			statuses={STATUSES}
			lanes={[{ id: "all", label: null, tasks }]}
			allTasks={tasks}
			members={[]}
			labels={[]}
			today="2026-10-31"
			hiddenClosed={new Map()}
			doneColumnDays={14}
			canEdit
			canAdd
			onMove={(moved, move) =>
				setTasks((all) => all.map((each) => (each.id === moved.id ? { ...each, ...move } : each)))
			}
			onAdd={() => {}}
			renderOpen={(_task, children) => children}
		/>
	);
}

describe.each(LOCALES)("Taskline's board, read aloud (%s)", (locale) => {
	beforeEach(() => inLocale(locale));

	it("reads each column and card once, and announces every move from the keyboard", async () => {
		const user = userEvent.setup();
		render(<Harness />);
		const reader = await listen();
		const handle = (title: string) => m.taskline_move_task({ task: title });
		const KEYS = "key shortcuts Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight";

		// Each column is a region named by its status; each card says its handle, type, priority and title, once each.
		const read = await reader.readAll();
		expect(read).toEqual(
			expect.arrayContaining([
				"region, To do",
				"heading, To do, level 3",
				"region, Doing",
				`button, ${m.taskline_add_task()}`,
			]),
		);
		const plan = read.indexOf(`button, ${handle("Plan")}, ${KEYS}`);
		expect(read.slice(plan, plan + 5)).toEqual([
			`button, ${handle("Plan")}, ${KEYS}`,
			`image, ${m.taskline_type_task()}`,
			"WEB-0",
			`image, ${m.taskline_priority_label({ priority: m.taskline_priority_none() })}`,
			"Plan",
		]);

		// Alt + arrows move the card, and the live region says where it went; the focus stays on its handle.
		screen.getByRole("button", { name: handle("Plan") }).focus();
		await reader.said();
		await user.keyboard("{Alt>}{ArrowDown}{/Alt}");
		const place = (status: string, position: number, total: number) =>
			m.taskline_task_moved({ task: "Plan", status, position: formatNumber(position), total: formatNumber(total) });
		expect(announced(await reader.said())).toEqual([place("To do", 2, 2)]);
		await user.keyboard("{Alt>}{ArrowRight}{/Alt}");
		const moved = await reader.said();
		expect(announced(moved)).toEqual([place("Doing", 2, 2)]);
		expect(moved).toContain(`button, ${handle("Plan")}, ${KEYS}`);
	});
});
