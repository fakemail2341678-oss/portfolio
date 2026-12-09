import { describe, expect, it } from "vitest";
import {
	assignableMembers,
	changeItem,
	dateOf,
	estimateOf,
	pointsOf,
	toggledLabels,
	typesOffered,
} from "@/features/taskline/task/lib/fields";
import { ESTIMATE_MAX_MINUTES, POINTS_MAX, type TasklineMember } from "@/features/taskline/types";

/** The task panel's field rules (Task 28): what each field accepts as typed, and what its selects offer. */

describe("readers: a value, null for an empty field, undefined for one not accepted", () => {
	it("reads story points as a whole number in range", () => {
		expect(pointsOf("")).toBeNull();
		expect(pointsOf("  ")).toBeNull();
		expect(pointsOf("0")).toBe(0);
		expect(pointsOf(" 8 ")).toBe(8);
		expect(pointsOf(String(POINTS_MAX))).toBe(POINTS_MAX);
		expect(pointsOf(String(POINTS_MAX + 1))).toBeUndefined();
		expect(pointsOf("-1")).toBeUndefined();
		expect(pointsOf("2.5")).toBeUndefined();
		expect(pointsOf("three")).toBeUndefined();
	});

	it("reads an estimate as a duration, up to the cap", () => {
		expect(estimateOf("")).toBeNull();
		expect(estimateOf("1h 30m")).toBe(90);
		expect(estimateOf("4h")).toBe(240);
		expect(estimateOf("soon")).toBeUndefined();
		expect(estimateOf(`${ESTIMATE_MAX_MINUTES + 1}m`)).toBeUndefined();
	});

	it("saves a date only when it is whole", () => {
		expect(dateOf("")).toBeNull();
		expect(dateOf("2026-12-09")).toBe("2026-12-09");
		expect(dateOf("2026-12")).toBeUndefined();
		expect(dateOf("12/09/2026")).toBeUndefined();
	});
});

describe("lists", () => {
	it("turns a label on once, sorted, and off", () => {
		expect(toggledLabels(["b", "c"], "a", true)).toEqual(["a", "b", "c"]);
		expect(toggledLabels(["a", "b"], "a", true)).toEqual(["a", "b"]);
		expect(toggledLabels(["a", "b"], "a", false)).toEqual(["b"]);
		expect(toggledLabels([], "a", false)).toEqual([]);
	});

	it("offers the project's types, and the task's own even when the project dropped it", () => {
		expect(typesOffered("task", ["task", "bug"])).toEqual(["task", "bug"]);
		expect(typesOffered("epic", ["task", "bug"])).toEqual(["task", "bug", "epic"]);
	});

	it("offers active members, and the assignee even once deactivated", () => {
		const member = (id: string, deactivated: boolean): TasklineMember => ({
			id,
			userId: id,
			name: id,
			role: "member",
			title: "",
			placeholder: false,
			deactivated,
		});
		const members = [member("asha", false), member("bikash", true), member("sita", true)];
		expect(assignableMembers(members, null).map((each) => each.id)).toEqual(["asha"]);
		expect(assignableMembers(members, "sita").map((each) => each.id)).toEqual(["asha", "sita"]);
	});

	it("changes one checklist item and leaves the others", () => {
		const items = [
			{ id: "1", text: "Draft", done: false },
			{ id: "2", text: "Review", done: false },
		];
		expect(changeItem(items, "2", { done: true })).toEqual([
			{ id: "1", text: "Draft", done: false },
			{ id: "2", text: "Review", done: true },
		]);
		expect(changeItem(items, "9", { done: true })).toEqual(items);
	});
});
