/**
 * The products' screenshots for the portfolio's case studies (decision 0342), taken by
 * `pnpm portfolio:screens` (scripts/portfolio-screens.ts), which sets PORTFOLIO_SCREENS so
 * the `screens` project exists; `pnpm test:e2e` never runs it.
 *
 * Each screen is a page of a product on the harness's production build and seeds, taken at
 * SCREEN_SIZE in en/ne × light/dark, and saved as WebP at SCREEN_WIDTHS by the browser itself
 * (a canvas on a blank page), so no image library is needed. Each is also taken at a phone's
 * size (NARROW_SCREEN, as a touch screen), saved once at the size taken, for the web app
 * manifests (decision 0469): `pnpm portfolio:screens narrow` retakes only those.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { PORTFOLIO_SCREENS, type PortfolioScreen } from "../../src/features/portfolio/constants.ts";
import {
	NARROW_SCREEN,
	narrowScreenFile,
	SCREEN_SIZE,
	SCREEN_THEMES,
	SCREEN_WIDTHS,
	screenFile,
} from "../../src/features/portfolio/lib/screens.ts";
import { E2E } from "../harness/config.ts";
import { type Harness, signedIn, test } from "../support/fixtures.ts";
import { localizedPath, type ReviewedPage } from "../support/pages.ts";
import { resolvePath } from "../support/resolve-path.ts";

/**
 * Where each screen is: a reviewed page's shape, so resolvePath finds seeded ids, and the text of
 * a row to click once it has loaded (`open`). `guest`: taken by a new guest per language, who
 * pressed "Try it" on the page and got the app's sample rows in that language (decision 0186).
 */
type Shot = ReviewedPage & { open?: string; guest?: boolean };

const SHOTS: Partial<Record<PortfolioScreen, Shot>> = {
	// taskline:start
	"taskline-board": { route: "/app/taskline/$ws/p/$key/board", as: "admin", path: "/app/taskline/team/p/WEB/board" },
	"taskline-list": {
		route: "/app/taskline/$ws/p/$key/list",
		as: "admin",
		path: "/app/taskline/team/p/WEB/list?group=status",
	},
	"taskline-task": { route: "/app/taskline/$ws/t/$ref", as: "admin", path: "/app/taskline/team/t/WEB-1" },
	// taskline:end
	// kharcha:start
	"kharcha-thread": { route: "/app/kharcha/g/$groupId", as: "kharcha", params: { from: "kharcha-thread" } },
	// The thread with an expense open in its third column (from 1280 px wide, decision 0330).
	"kharcha-expense": {
		route: "/app/kharcha/g/$groupId",
		as: "kharcha",
		params: { from: "kharcha-thread" },
		open: "Lakeside hotel, 2 nights",
	},
	"kharcha-spend": { route: "/app/kharcha/spend", as: "kharcha" },
	// kharcha:end
	// chaal:start
	"chaal-home": { route: "/app/chaal" },
	"chaal-puzzle": { route: "/app/chaal/puzzles" },
	"chaal-analysis": { route: "/app/chaal/analysis", path: "/app/chaal/analysis?moves=e2e4" },
	// chaal:end
	// marquee:start
	// The harness answers TMDB's images with one grey placeholder; the screens draw stand-in artwork (standInArt).
	"marquee-home": { route: "/app/marquee" },
	"marquee-title": { route: "/app/marquee/$type/$id", params: { from: "marquee", page: "movie" } },
	"marquee-search": { route: "/app/marquee/search", path: "/app/marquee/search?q=star" },
	// marquee:end
	// apps:start
	// The small apps with a guest's sample rows; Forms' builder as the member, whose form has every kind of question.
	"notes-list": { route: "/apps/notes", guest: true },
	"links-list": { route: "/apps/links", guest: true },
	"habits-overview": { route: "/apps/habits", guest: true },
	"forms-builder": { route: "/apps/forms/$formId", as: "member", params: { from: "form-id" } },
	// apps:end
};

const OUT = path.resolve("public");

/**
 * Stand-in artwork for Marquee's posters and backdrops: a gradient whose hues come from the image's
 * path, so each title differs and a retake draws the same. The case study's captions say so.
 */
function standInArt(url: string) {
	let hash = 0;
	for (const char of url) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
	const hue = hash % 360;
	const second = (hue + 40 + (hash % 80)) % 360;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 45% 38%)"/><stop offset="1" stop-color="hsl(${second} 55% 16%)"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/></svg>`;
}

/** The page as shown: loaded, fonts in, animations finished, scrolled to the top. */
async function settle(page: Page, url: string) {
	const response = await page.goto(url, { waitUntil: "networkidle" });
	if (!response?.ok()) throw new Error(`${url}: ${response?.status()}`);
	await page.evaluate(async () => {
		await document.fonts.ready;
		await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
	});
	await page.mouse.move(0, 0);
	// timer: the products' own fades (a toast, a skeleton's swap) have no event to wait for.
	await page.waitForTimeout(800);
}

/** A new guest on the app's landing, who pressed "Try it": the landing re-renders as the app with its samples. */
async function startGuest(page: Page, harness: Harness, url: string, theme: string) {
	await page.context().clearCookies();
	await page.context().addCookies([{ name: "theme", value: theme, url: E2E.baseURL }]);
	await harness.resetRateLimits();
	await page.goto(url, { waitUntil: "networkidle" });
	await page.getByTestId("try-app").click();
	await page.getByTestId("try-app").waitFor({ state: "detached" });
}

/** A PNG as WebP files, one per width, encoded by the browser on a blank page (no CSP there). */
async function toWebp(blank: Page, png: Buffer, widths: ReadonlyArray<number>) {
	return blank.evaluate(
		async ({ data, widths }) => {
			const image = new Image();
			image.src = `data:image/png;base64,${data}`;
			await image.decode();
			const out: Record<number, string> = {};
			for (const width of widths) {
				const canvas = document.createElement("canvas");
				canvas.width = width;
				canvas.height = Math.round((image.height * width) / image.width);
				const context = canvas.getContext("2d");
				if (!context) throw new Error("no 2d context");
				context.imageSmoothingQuality = "high";
				context.drawImage(image, 0, 0, canvas.width, canvas.height);
				out[width] = canvas.toDataURL("image/webp", 0.8).split(",")[1] ?? "";
			}
			return out;
		},
		{ data: png.toString("base64"), widths: [...widths] },
	);
}

/** Where a take's files go: the case study's widths, or the phone-sized one at the pixels taken. */
const FORMS = {
	wide: {
		widths: SCREEN_WIDTHS,
		file: (screen: PortfolioScreen, locale: string, theme: Theme, width: number) =>
			screenFile(screen, locale, theme, width),
	},
	narrow: {
		widths: [NARROW_SCREEN.width * NARROW_SCREEN.scale],
		file: (screen: PortfolioScreen, locale: string, theme: Theme) => narrowScreenFile(screen, locale, theme),
	},
} as const;
type Form = keyof typeof FORMS;
type Theme = (typeof SCREEN_THEMES)[number];

async function take(page: Page, harness: Harness, screen: PortfolioScreen, shot: Shot, form: Form) {
	const { widths, file: fileOf } = FORMS[form];
	const target = await resolvePath(shot, harness);
	await page.route("**/tmdb/img/**", (route) =>
		route.fulfill({ contentType: "image/svg+xml", body: standInArt(route.request().url()) }),
	);
	const blank = await page.context().newPage();
	for (const theme of SCREEN_THEMES) {
		await page.context().addCookies([{ name: "theme", value: theme, url: E2E.baseURL }]);
		await page.emulateMedia({ colorScheme: theme });
		for (const locale of ["en", "ne"] as const) {
			if (shot.guest) await startGuest(page, harness, localizedPath(target, locale), theme);
			await settle(page, localizedPath(target, locale));
			if (shot.open) {
				await page.getByText(shot.open, { exact: true }).first().click();
				// Open once its heading shows: the third column, or on a phone the sheet, which loads after the click.
				await page.getByRole("heading", { name: shot.open }).first().waitFor();
				// timer: the column's or the sheet's entrance has no event to wait for.
				await page.waitForTimeout(800);
			}
			const files = await toWebp(blank, await page.screenshot({ type: "png" }), widths);
			for (const width of widths) {
				const file = path.join(OUT, fileOf(screen, locale, theme, width));
				mkdirSync(path.dirname(file), { recursive: true });
				writeFileSync(file, Buffer.from(files[width] ?? "", "base64"));
			}
		}
	}
	await blank.close();
}

test.describe.configure({ mode: "parallel" });
test.use({ viewport: SCREEN_SIZE, deviceScaleFactor: 1 });

for (const screen of PORTFOLIO_SCREENS) {
	const shot = SHOTS[screen];
	if (!shot) continue;
	test.describe(screen, () => {
		if (shot.as) test.use(signedIn(shot.as));
		test("taken", async ({ page, harness, guard }) => {
			test.setTimeout(120_000);
			// The pictures are the point here; the browser review checks these pages' consoles.
			guard.allow(/.*/);
			await take(page, harness, screen, shot, "wide");
		});
		test.describe("narrow", () => {
			test.use({
				viewport: { width: NARROW_SCREEN.width, height: NARROW_SCREEN.height },
				deviceScaleFactor: NARROW_SCREEN.scale,
				isMobile: true,
				hasTouch: true,
			});
			test("taken", async ({ page, harness, guard }) => {
				test.setTimeout(120_000);
				guard.allow(/.*/);
				await take(page, harness, screen, shot, "narrow");
			});
		});
	});
}
