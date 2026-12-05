import { describe, expect, it } from "vitest";
import { arrangeGroup, groupOrder, groupPlace } from "@/lib/sortable-groups";

/** Several sortable lists as a drag orders them (decision 0394): the board's columns, the backlog's sprints. */
const item = (id: string) => ({ id });
const todo = [item("a"), item("b"), item("c")];
const doing = [item("x")];
const all = [...todo, ...doing];

describe("sortable groups", () => {
	it("takes the lists' order as ids by group", () => {
		expect(
			groupOrder([
				["todo", todo],
				["doing", doing],
				["done", []],
			]),
		).toEqual({ todo: ["a", "b", "c"], doing: ["x"], done: [] });
	});

	it("shows each list as the drag ordered it", () => {
		// b dragged into doing, above x.
		const order = { todo: ["a", "c"], doing: ["b", "x"] };
		expect(arrangeGroup(order, "todo", todo, all).map((each) => each.id)).toEqual(["a", "c"]);
		expect(arrangeGroup(order, "doing", doing, all).map((each) => each.id)).toEqual(["b", "x"]);
	});

	it("shows a list as it is when no drag goes on", () => {
		expect(arrangeGroup(null, "todo", todo, all)).toBe(todo);
	});

	it("keeps an item the order doesn't name at the end of its list, and skips one that is gone", () => {
		const order = { todo: ["c", "gone", "a"], doing: ["b", "x"] };
		const arrived = [...todo, item("new")];
		expect(arrangeGroup(order, "todo", arrived, [...all, item("new")]).map((each) => each.id)).toEqual([
			"c",
			"a",
			"new",
		]);
		// A list the drag isn't in (another lane): as it is.
		const other = [item("p"), item("q")];
		expect(arrangeGroup(order, "lane2|todo", other, [...all, ...other])).toEqual(other);
	});

	it("says where an item is in the order", () => {
		const order = { todo: ["a", "c"], doing: ["b", "x"] };
		expect(groupPlace(order, "b")).toEqual({ group: "doing", index: 0 });
		expect(groupPlace(order, "c")).toEqual({ group: "todo", index: 1 });
		expect(groupPlace(order, "nope")).toBeNull();
	});
});
