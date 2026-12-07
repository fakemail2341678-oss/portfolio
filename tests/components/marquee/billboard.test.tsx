// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { Billboard, type BillboardItem } from "@/features/marquee/kit/components/billboard-hero";

/**
 * The home's billboard moves by swipe, mouse drag and the arrows on its dots (decision 0346),
 * and an up-and-down drag (the page's scroll) moves nothing.
 */
const item = (n: number): BillboardItem => ({
	key: `movie:${n}`,
	title: `Title ${n}`,
	tagline: "",
	year: 2020 + n,
	runtime: 100,
	certification: null,
	rating: null,
	backdrop: null,
	poster: null,
});
const ITEMS = [item(1), item(2), item(3)];

beforeAll(() => {
	// jsdom has neither; the billboard asks for reduced motion and captures the mouse.
	window.matchMedia ??= ((query: string) => ({
		matches: false,
		media: query,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
	})) as unknown as typeof window.matchMedia;
	HTMLElement.prototype.setPointerCapture ??= () => undefined;
});

const title = () => screen.getByRole("heading", { level: 2 }).textContent;

const drag = (from: { x: number; y: number }, to: { x: number; y: number }, pointerType = "touch") => {
	const target = screen.getByTestId("billboard-screen");
	const base = { pointerId: 1, pointerType, button: 0 };
	fireEvent.pointerDown(target, { ...base, clientX: from.x, clientY: from.y });
	fireEvent.pointerMove(target, { ...base, clientX: to.x, clientY: to.y });
	fireEvent.pointerUp(target, { ...base, clientX: to.x, clientY: to.y });
};

describe("Billboard", () => {
	it("starts over when the list read again is shorter than the slide shown", () => {
		const { rerender } = render(<Billboard items={ITEMS} />);
		drag({ x: 300, y: 100 }, { x: 150, y: 110 });
		drag({ x: 300, y: 100 }, { x: 150, y: 110 });
		expect(title()).toBe("Title 3");
		rerender(<Billboard items={ITEMS.slice(0, 2)} />);
		expect(title()).toBe("Title 1");
	});

	it("moves to the next slide on a swipe left and back on a swipe right", () => {
		render(<Billboard items={ITEMS} />);
		expect(title()).toBe("Title 1");
		drag({ x: 300, y: 100 }, { x: 150, y: 110 });
		expect(title()).toBe("Title 2");
		drag({ x: 100, y: 100 }, { x: 260, y: 100 });
		expect(title()).toBe("Title 1");
		drag({ x: 100, y: 100 }, { x: 260, y: 100 });
		expect(title()).toBe("Title 3");
	});

	it("moves on a mouse drag too", () => {
		render(<Billboard items={ITEMS} />);
		drag({ x: 500, y: 200 }, { x: 380, y: 200 }, "mouse");
		expect(title()).toBe("Title 2");
	});

	it("leaves an up-and-down drag alone", () => {
		render(<Billboard items={ITEMS} />);
		drag({ x: 200, y: 100 }, { x: 150, y: 300 });
		expect(title()).toBe("Title 1");
	});

	it("moves with the arrows on its dots, and the focus follows", () => {
		render(<Billboard items={ITEMS} />);
		const dots = screen.getAllByRole("button", { name: /Title/ });
		dots[0]?.focus();
		fireEvent.keyDown(dots[0] as HTMLElement, { key: "ArrowRight" });
		expect(title()).toBe("Title 2");
		expect(document.activeElement).toBe(dots[1]);
		fireEvent.keyDown(dots[1] as HTMLElement, { key: "ArrowLeft" });
		fireEvent.keyDown(dots[0] as HTMLElement, { key: "ArrowLeft" });
		expect(title()).toBe("Title 3");
	});
});
