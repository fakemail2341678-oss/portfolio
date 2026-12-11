/**
 * The README's tour (decision 0475), recorded by `pnpm portfolio:screens --gif`
 * (scripts/portfolio-screens.ts), which sets PORTFOLIO_SCREENS so the `screens` project exists;
 * `pnpm test:e2e` never runs it.
 *
 * A new guest presses "Try it" on Habits, checks a habit in for today, opens its year, reads it in
 * Nepali and turns the lights off: guest sessions, an optimistic write, a chart, both languages
 * and both themes, on the harness's production build and seeds. Chrome's screencast records it
 * and gif.ts beside it encodes it; a drawn cursor shows where each click lands.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { THEMES } from "../../../src/lib/stores/preferences.ts";
import { E2E } from "../../harness/config.ts";
import { test } from "../../support/fixtures.ts";
import { encodeGif, type Frame, onClock } from "./gif.ts";

/** Where the GIF goes: beside the README's other pictures of the repository. */
const OUT = path.join(".github", "readme", "habits-tour.gif");

/** The window recorded: a laptop's, small enough that the README shows it near its size. */
const SIZE = { width: 1120, height: 700 } as const;

/** The GIF's clock: 10 frames a second is smooth enough for a cursor and keeps the file small. */
const TICK = 100;

/**
 * The drawn cursor, run in every document the tour opens: an arrow that follows the mouse,
 * shrinks while pressed, and starts where the last page left it. Added once the page has loaded,
 * so it is never part of what React hydrates; placed through CSSOM, which the CSP allows.
 */
function drawCursor() {
	const draw = () => {
		const cursor = document.createElementNS("http://www.w3.org/2000/svg", "svg");
		cursor.setAttribute("viewBox", "0 0 24 24");
		cursor.setAttribute("width", "28");
		cursor.setAttribute("height", "28");
		cursor.setAttribute("aria-hidden", "true");
		const arrow = document.createElementNS("http://www.w3.org/2000/svg", "path");
		arrow.setAttribute("d", "M4 2.5 L4 19.5 L8.6 15.4 L11.6 22 L14.6 20.7 L11.7 14.2 L18 14.2 Z");
		arrow.setAttribute("fill", "#111");
		arrow.setAttribute("stroke", "#fff");
		arrow.setAttribute("stroke-width", "1.5");
		arrow.setAttribute("stroke-linejoin", "round");
		cursor.append(arrow);
		Object.assign(cursor.style, {
			position: "fixed",
			left: "0",
			top: "0",
			zIndex: "2147483647",
			pointerEvents: "none",
			transformOrigin: "4px 2px",
			transition: "scale 90ms ease-out",
		});
		const place = (x: number, y: number) => {
			cursor.style.translate = `${x - 4}px ${y - 2}px`;
			sessionStorage.setItem("tour-cursor", JSON.stringify([x, y]));
		};
		const [x, y] = JSON.parse(sessionStorage.getItem("tour-cursor") ?? "[-50, -50]") as [number, number];
		place(x, y);
		addEventListener("mousemove", (event) => place(event.clientX, event.clientY), true);
		addEventListener("mousedown", () => (cursor.style.scale = "0.8"), true);
		addEventListener("mouseup", () => (cursor.style.scale = "1"), true);
		document.body.append(cursor);
	};
	addEventListener("load", draw, { once: true });
}

/** The mouse, moved the way a hand does: eased over about half a second, then a press. */
function hand(page: Page) {
	let at = { x: SIZE.width * 0.6, y: SIZE.height * 0.7 };
	const glide = async (target: Locator) => {
		await target.scrollIntoViewIfNeeded();
		const box = await target.boundingBox();
		if (!box) throw new Error(`${target}: not on screen`);
		const from = at;
		const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		const steps = 18;
		for (let step = 1; step <= steps; step++) {
			const t = step / steps;
			const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
			await page.mouse.move(from.x + (to.x - from.x) * eased, from.y + (to.y - from.y) * eased);
			// timer: the screencast records the move only if it takes time.
			await page.waitForTimeout(28);
		}
		at = to;
	};
	return {
		glide,
		press: async (target: Locator) => {
			await glide(target);
			// timer: a beat on the target before the press, as a person's.
			await page.waitForTimeout(250);
			await page.mouse.down();
			await page.waitForTimeout(110);
			await page.mouse.up();
		},
		/** Puts the drawn cursor where the mouse is, on a page just opened. */
		show: () => page.mouse.move(at.x + 1, at.y),
	};
}

/** Chrome's screencast of the page, as PNG frames with the times they were painted. */
async function record(page: Page) {
	const cdp = await page.context().newCDPSession(page);
	const frames: Frame[] = [];
	cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
		frames.push({ png: Buffer.from(data, "base64"), at: metadata.timestamp ?? Date.now() / 1000 });
		cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => undefined);
	});
	await cdp.send("Page.startScreencast", { format: "png", everyNthFrame: 1 });
	return async () => {
		const until = Date.now() / 1000;
		await cdp.send("Page.stopScreencast");
		await cdp.detach();
		return { frames, until };
	};
}

/** The page as shown: its fonts in, nothing in flight. */
async function settled(page: Page) {
	await page.waitForLoadState("networkidle");
	await page.evaluate(() => document.fonts.ready);
}

test.use({ viewport: SIZE, deviceScaleFactor: 1 });

test("the README's tour", async ({ page, harness, guard }) => {
	test.setTimeout(120_000);
	// The picture is the point here; the browser review checks these pages' consoles.
	guard.allow(/.*/);
	await harness.resetRateLimits();
	await page.context().addCookies([{ name: "theme", value: "light", url: E2E.baseURL }]);
	await page.emulateMedia({ colorScheme: "light" });
	await page.addInitScript(drawCursor);
	await page.goto("/apps/habits");
	await settled(page);
	const mouse = hand(page);
	await mouse.show();

	const stop = await record(page);
	const pause = (ms: number) => page.waitForTimeout(ms);
	await pause(1200);
	await mouse.press(page.getByTestId("try-app"));
	await page.getByTestId("try-app").waitFor({ state: "detached" });
	const row = page.getByTestId("habits-row").filter({ hasText: "Read for 20 minutes" });
	await row.getByTestId("habits-streak").waitFor();
	await settled(page);
	await pause(1200);

	await mouse.press(row.getByTestId("habits-checkin").last());
	await row.getByTestId("habits-streak").filter({ hasText: "10" }).waitFor();
	await pause(1400);

	await mouse.press(row.getByTestId("habits-open"));
	await page.getByTestId("habit-heatmap").waitFor();
	await settled(page);
	await pause(1600);

	await mouse.press(page.locator('header a[hreflang="ne"]'));
	await page.waitForURL(/\/ne\//);
	await settled(page);
	await mouse.show();
	await pause(1600);

	await mouse.press(page.getByTestId("theme-toggle"));
	const dark = page.getByRole("menuitemradio").nth(THEMES.indexOf("dark"));
	await dark.waitFor();
	await pause(400);
	await mouse.press(dark);
	await page.locator("html.dark").waitFor({ state: "attached" });
	await mouse.glide(page.getByTestId("habit-heatmap"));
	await pause(2400);

	const { frames, until } = await stop();
	const gif = encodeGif(onClock(frames, TICK, until));
	mkdirSync(path.dirname(OUT), { recursive: true });
	writeFileSync(OUT, gif);
	console.log(`${OUT}: ${frames.length} frames painted, ${(gif.length / 1024).toFixed(0)} kB`);
});
