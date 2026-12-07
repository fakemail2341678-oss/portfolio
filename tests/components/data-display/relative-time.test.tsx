// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RelativeTime } from "@/components/data-display/relative-time";

/**
 * `RelativeTime` reads "3 minutes ago" from the time the data was read, then from a clock
 * that ticks once a minute: something saved since the last tick is "now" (Task 113), while
 * a real future time still reads as one.
 */
describe("<RelativeTime>", () => {
	const now = "2026-11-24T10:00:00.000Z";
	// After hydration the component reads the browser's clock: it reads this one.
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(now));
	});
	afterEach(() => vi.useRealTimers());

	it("says how long ago", () => {
		render(<RelativeTime value="2026-11-24T09:57:00.000Z" now={now} />);
		expect(screen.getByText("3 minutes ago")).toHaveAttribute("dateTime", "2026-11-24T09:57:00.000Z");
	});

	it("reads a time saved since the clock's last tick as now, not in 20 seconds", () => {
		render(<RelativeTime value="2026-11-24T10:00:20.000Z" now={now} />);
		expect(screen.getByText("now")).toBeInTheDocument();
	});

	it("keeps a time more than a minute ahead in the future", () => {
		render(<RelativeTime value="2026-11-24T12:00:00.000Z" now={now} />);
		expect(screen.getByText("in 2 hours")).toBeInTheDocument();
	});
});
