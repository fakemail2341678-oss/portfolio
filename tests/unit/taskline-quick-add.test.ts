import { describe, expect, it } from "vitest";
import { parseQuickAdd, type QuickAddNames, quickAddLine } from "@/features/taskline/lib/quick-add";

/** Quick add's rules (decision 0479): what a line sets, what stays in the title, and the line a draft reads back as. */

// A Thursday.
const today = "2026-12-10";
const names: QuickAddNames = {
	members: [
		{ id: "m-asha", name: "Asha Rai" },
		{ id: "m-ashok", name: "Ashok Thapa" },
		{ id: "m-bina", name: "Bina Shrestha" },
		{ id: "m-sita", name: "सीता" },
	],
	labels: [
		{ id: "l-bug", name: "Bug" },
		{ id: "l-front", name: "Front end" },
		{ id: "l-docs", name: "Docs" },
	],
	today,
};
const read = (line: string, max = 10) => parseQuickAdd(line, names, max);

describe("parseQuickAdd", () => {
	it("reads the plan's example", () => {
		expect(read("Fix login @asha #bug due fri p1")).toEqual({
			title: "Fix login",
			assigneeId: "m-asha",
			labelIds: ["l-bug"],
			dueOn: "2026-12-11",
			priority: 4,
			unmatched: [],
		});
	});

	it("leaves a plain line as the title", () => {
		expect(read("  Write   the release notes ")).toEqual({
			title: "Write the release notes",
			assigneeId: null,
			labelIds: [],
			dueOn: null,
			priority: null,
			unmatched: [],
		});
	});

	it("matches a whole name, then a first name, then the start of one; two at a step match no one", () => {
		expect(read("x @asha-rai").assigneeId).toBe("m-asha");
		expect(read("x @Bina").assigneeId).toBe("m-bina");
		expect(read("x @bin").assigneeId).toBe("m-bina");
		expect(read("x @ash")).toMatchObject({ assigneeId: null, title: "x @ash", unmatched: ["@ash"] });
		expect(read("x @सीता").assigneeId).toBe("m-sita");
	});

	it("keeps what matches nothing in the title, as typed", () => {
		expect(read("Ship #release @nobody")).toMatchObject({
			title: "Ship #release @nobody",
			labelIds: [],
			unmatched: ["#release", "@nobody"],
		});
	});

	it("reads several labels, once each, up to the limit", () => {
		expect(read("x #bug #front-end #bug")).toMatchObject({ labelIds: ["l-bug", "l-front"], title: "x" });
		expect(read("x #bug #front #docs", 2)).toMatchObject({ labelIds: ["l-bug", "l-front"], title: "x #docs" });
	});

	it("reads each kind once: a second one stays in the title", () => {
		expect(read("p2 Fix p1 @bina @asha")).toMatchObject({
			priority: 3,
			assigneeId: "m-bina",
			title: "Fix p1 @asha",
		});
	});

	it("maps p1 to urgent and p4 to low, in Latin or Nepali digits", () => {
		expect([read("a p1"), read("a P2"), read("a p3"), read("a p4"), read("a p१")].map((d) => d.priority)).toEqual([
			4, 3, 2, 1, 4,
		]);
		expect(read("a p5")).toMatchObject({ priority: null, title: "a p5" });
	});

	it.each([
		["due today", "2026-12-10"],
		["due tomorrow", "2026-12-11"],
		["due tmr", "2026-12-11"],
		["due thu", "2026-12-10"],
		["due Friday", "2026-12-11"],
		["due mon", "2026-12-14"],
		["due next fri", "2026-12-18"],
		["due in 3 days", "2026-12-13"],
		["due in 2 weeks", "2026-12-24"],
		["due 2027-01-05", "2027-01-05"],
		["due dec 20", "2026-12-20"],
		["due 20 Dec", "2026-12-20"],
		["due jan 3", "2027-01-03"],
		["due December 9", "2027-12-09"],
		["म्याद भोलि", "2026-12-11"],
		["due पर्सि", "2026-12-12"],
		["due शुक्रबार", "2026-12-11"],
		["due २०२७-०१-०५", "2027-01-05"],
	])("reads %s", (words, day) => {
		expect(read(`Call the bank ${words} p3`)).toMatchObject({ title: "Call the bank", dueOn: day, priority: 2 });
	});

	it("keeps due in the title when no date follows it", () => {
		expect(read("Pay the dues due soon")).toMatchObject({ dueOn: null, title: "Pay the dues due soon" });
		expect(read("x due feb 30")).toMatchObject({ dueOn: null, title: "x due feb 30" });
	});
});

describe("quickAddLine", () => {
	it("writes a draft as a line the rules read back the same", () => {
		const draft = {
			title: "Fix login",
			assigneeId: "m-ashok",
			labelIds: ["l-front", "l-bug"],
			dueOn: "2027-01-05",
			priority: 3 as const,
		};
		const line = quickAddLine(draft, names);
		expect(line).toBe("Fix login @ashok-thapa #front-end #bug due 2027-01-05 p2");
		expect(read(line)).toEqual({ ...draft, unmatched: [] });
	});

	it("leaves out what the draft doesn't set", () => {
		expect(quickAddLine({ title: "Plan", assigneeId: null, labelIds: [], dueOn: null, priority: null }, names)).toBe(
			"Plan",
		);
	});
});
