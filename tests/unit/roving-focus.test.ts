// @vitest-environment jsdom
import type { KeyboardEvent } from "react";
import { describe, expect, it, vi } from "vitest";
import { leaveRovingGroup } from "@/lib/roving-focus";

const press = (key: string, shiftKey: boolean) => {
	const group = document.createElement("div");
	group.tabIndex = 0;
	const event = { key, shiftKey, currentTarget: group } as unknown as KeyboardEvent<HTMLDivElement>;
	return { group, event };
};

describe("leaveRovingGroup (decision 0407)", () => {
	it("takes the group out of the tab order on Shift+Tab, before Firefox moves the focus onto it", () => {
		const { group, event } = press("Tab", true);
		leaveRovingGroup()(event);
		expect(group.tabIndex).toBe(-1);
	});

	it("leaves it alone on Tab and on any other key", () => {
		for (const [key, shift] of [
			["Tab", false],
			["ArrowLeft", true],
			["Enter", false],
		] as const) {
			const { group, event } = press(key, shift);
			leaveRovingGroup()(event);
			expect(group.tabIndex).toBe(0);
		}
	});

	it("still runs the caller's handler", () => {
		const onKeyDown = vi.fn();
		const { event } = press("Tab", true);
		leaveRovingGroup(onKeyDown)(event);
		expect(onKeyDown).toHaveBeenCalledWith(event);
	});
});
