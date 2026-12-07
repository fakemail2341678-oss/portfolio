/**
 * The portfolio's social cards (decision 0343), rendered by `pnpm portfolio:og`
 * (scripts/portfolio-screens.ts --og), which sets PORTFOLIO_SCREENS so the `screens` project
 * exists; `pnpm test:e2e` never runs it.
 *
 * Each card is `OgCard` rendered to markup here and shown in the harness's production build
 * with the site's own stylesheets, so the type, the tokens and the range are the site's, and
 * the browser shapes the Devanagari. Its text is the owner's content (scripts/lib/portfolio-data)
 * and the pages' own messages, so a card says what its page says. Saved as PNG at 1200 × 630.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { profile, projects } from "../../scripts/lib/portfolio-data/index.ts";
import { OgCard, type OgCardProps } from "../../src/features/portfolio/components/art/og-card.tsx";
import { PORTFOLIO_OG_PAGES, PORTFOLIO_OG_PROJECTS } from "../../src/features/portfolio/constants.ts";
import { OG_SIZE, type OgCardKey, ogCardFile } from "../../src/features/portfolio/lib/og-image.ts";
import { test } from "../support/fixtures.ts";

const LOCALES = ["en", "ne"] as const;
type Locale = (typeof LOCALES)[number];

const messages: Record<Locale, Record<string, string>> = {
	en: JSON.parse(readFileSync("messages/en.json", "utf8")),
	ne: JSON.parse(readFileSync("messages/ne.json", "utf8")),
};

/** What each card says in one language. */
function card(key: OgCardKey, locale: Locale): Omit<OgCardProps, "lang"> {
	const text = messages[locale];
	const byline = `${profile.name[locale]} · ${profile.role[locale]}`;
	if (key === "home") {
		return {
			title: profile.name[locale],
			line: profile.role[locale],
			byline: profile.location[locale],
			seed: profile.initials,
		};
	}
	if (key.startsWith("work/")) {
		const project = projects.find((one) => `work/${one.slug}` === key);
		if (!project) throw new Error(`${key}: not one of the owner's projects`);
		const { slug, title, summary, cover } = project;
		return { title, line: summary[locale], byline, seed: slug, landform: cover.motif };
	}
	return {
		title: text[`portfolio_${key}_title`] ?? key,
		line: text[`portfolio_${key}_description`] ?? "",
		byline,
		seed: profile.initials,
	};
}

const KEYS: ReadonlyArray<OgCardKey> = [
	...PORTFOLIO_OG_PAGES,
	...PORTFOLIO_OG_PROJECTS.map((slug) => `work/${slug}` as const),
];

test.describe.configure({ mode: "parallel" });
test.use({ viewport: OG_SIZE, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });

for (const key of KEYS) {
	test(`og ${key}`, async ({ page, guard }) => {
		// The cards are the point here; the browser review checks these pages' consoles.
		guard.allow(/.*/);
		for (const locale of LOCALES) {
			// The site's page in this language, for its stylesheets (and so its fonts' faces).
			await page.goto(locale === "en" ? "/" : "/ne", { waitUntil: "networkidle" });
			const sheets = await page.evaluate(() =>
				[...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((link) => link.href),
			);
			const markup = renderToStaticMarkup(createElement(OgCard, { lang: locale, ...card(key, locale) }));
			await page.setContent(
				`<!doctype html><html lang="${locale}" class="light"><head>${sheets
					.map((href) => `<link rel="stylesheet" href="${href}">`)
					.join("")}</head><body style="margin:0">${markup}</body></html>`,
				{ waitUntil: "networkidle" },
			);
			await page.evaluate(() => document.fonts.ready);
			const file = path.join("public", ogCardFile(key, locale));
			mkdirSync(path.dirname(file), { recursive: true });
			writeFileSync(file, await page.screenshot({ type: "png" }));
		}
	});
}
