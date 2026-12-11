import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CHAAL_BRAND } from "@/features/chaal/lib/brand"; // @chaal
import { KHARCHA_BRAND } from "@/features/kharcha/lib/brand"; // @kharcha
import { MARQUEE_BRAND } from "@/features/marquee/lib/brand"; // @marquee
import { PORTFOLIO_THEME_COLORS } from "@/features/portfolio/constants"; // @portfolio
import { TASKLINE_BRAND } from "@/features/taskline/lib/brand"; // @taskline
import { APP_THEME_COLORS, manifestThemeColor } from "@/lib/section-brand";
import type { Locale } from "@/paraglide/runtime";
import { appsManifest } from "@/server/apps/manifest"; // @apps
import { chaalManifest } from "@/server/chaal/manifest"; // @chaal
import { kharchaManifest } from "@/server/kharcha/manifest"; // @kharcha
import { marqueeManifest } from "@/server/marquee/manifest"; // @marquee
import { productManifest, webManifest } from "@/server/seo/manifest";
import { tasklineManifest } from "@/server/taskline/manifest"; // @taskline

type Manifest = ReturnType<typeof productManifest>;

/** The home page's frame: the portfolio's Himal ground where there is one (decision 0468), Graphite's otherwise. */
const HOME_THEME_COLORS = {
	...APP_THEME_COLORS,
	...PORTFOLIO_THEME_COLORS, // @portfolio
};

/** Every manifest the site answers, and the colour its pages give the browser's frame in their default scheme. */
const MANIFESTS: Array<{ name: string; build: (locale: Locale) => Manifest; theme: string }> = [
	{ name: "the app's", build: webManifest, theme: manifestThemeColor({ themeColors: HOME_THEME_COLORS }) },
	{ name: "/apps", build: appsManifest, theme: APP_THEME_COLORS.light }, // @apps
	{ name: "Taskline", build: tasklineManifest, theme: manifestThemeColor(TASKLINE_BRAND) }, // @taskline
	{ name: "Marquee", build: marqueeManifest, theme: manifestThemeColor(MARQUEE_BRAND) }, // @marquee
	{ name: "Chaal", build: chaalManifest, theme: manifestThemeColor(CHAAL_BRAND) }, // @chaal
	{ name: "Kharcha", build: kharchaManifest, theme: manifestThemeColor(KHARCHA_BRAND) }, // @kharcha
];

describe("web manifest", () => {
	it("is localized and lists the app icons", () => {
		const english = webManifest("en");
		expect(english).toMatchObject({ id: "/", name: "Portfolio", lang: "en", start_url: "/", scope: "/" });
		const manifest = webManifest("ne");
		expect(manifest).toMatchObject({ id: "/", lang: "ne", start_url: "/ne/", scope: "/" });
		expect(manifest.description).not.toBe(english.description);
		expect(manifest.icons.map((icon) => icon.src)).toEqual([
			"/icon-192.png",
			"/icon-512.png",
			"/icon-maskable-512.png",
			"/favicon.svg",
		]);
	});

	it("builds a product's from its address, colours, icons, shortcuts and screens (decisions 0312, 0468, 0469)", () => {
		const spec = {
			base: "/app/sample",
			name: "Sample",
			description: "A sample",
			start: "/app/sample/home",
			background: "#ffffff",
			theme: "#000000",
			icons: "/sample",
			shortcuts: [{ name: "Inbox", url: "/app/sample/inbox" }],
			screenshots: [{ wide: "/sample/wide.webp", narrow: "/sample/narrow.webp", label: "A screen" }],
		};
		expect(productManifest("ne", spec)).toMatchObject({
			id: "/app/sample",
			name: "Sample",
			short_name: "Sample",
			lang: "ne",
			start_url: "/ne/app/sample/home",
			scope: "/ne/app/sample",
			background_color: "#ffffff",
			theme_color: "#000000",
			launch_handler: { client_mode: ["navigate-existing", "auto"] },
			shortcuts: [{ name: "Inbox", url: "/ne/app/sample/inbox" }],
			screenshots: [
				{ src: "/sample/wide.webp", sizes: "1440x960", type: "image/webp", form_factor: "wide", label: "A screen" },
				{ src: "/sample/narrow.webp", sizes: "780x1688", type: "image/webp", form_factor: "narrow", label: "A screen" },
			],
		});
		const { start: _start, shortcuts: _shortcuts, screenshots: _screenshots, ...atBase } = spec;
		expect(productManifest("en", atBase)).toMatchObject({ start_url: "/app/sample", shortcuts: [], screenshots: [] });
		expect(productManifest("en", spec).icons.map((icon) => icon.src)).toEqual([
			"/sample/icon-192.png",
			"/sample/icon-512.png",
			"/sample/icon-maskable-512.png",
			"/sample/icon.svg",
		]);
	});
});

describe.each(MANIFESTS)("$name manifest", ({ build, theme }) => {
	it("keeps one id in both languages, so it installs once (decision 0468)", () => {
		expect(build("ne").id).toBe(build("en").id);
	});

	it("opens in the colour its pages give the browser's frame", () => {
		expect(build("en").theme_color).toBe(theme);
	});

	it.each(["en", "ne"] as const)("meets the browser's install rules in its language (%s)", (locale) => {
		const manifest = build(locale);
		expect(manifest).toMatchObject({ lang: locale, display: "standalone" });
		expect(manifest.name.length).toBeGreaterThan(0);
		// A launcher shows about 12 characters under an icon before it cuts the name.
		expect(manifest.short_name.length).toBeLessThanOrEqual(12);
		// The page it opens at is inside the scope it stays in, and in its own language.
		expect(manifest.start_url.startsWith(manifest.scope)).toBe(true);
		expect(manifest.start_url.startsWith("/ne")).toBe(locale === "ne");
		// Chromium installs with a 192 and a 512 PNG; Android's launcher crops the maskable one.
		const pngs = manifest.icons.filter((icon) => icon.type === "image/png" && !("purpose" in icon));
		expect(pngs.map((icon) => icon.sizes).sort()).toEqual(["192x192", "512x512"]);
		expect(manifest.icons.filter((icon) => "purpose" in icon && icon.purpose === "maskable")).toHaveLength(1);
	});

	it.each(["en", "ne"] as const)("has shortcuts inside its scope and screens that exist (%s)", (locale) => {
		const manifest = build(locale);
		for (const shortcut of manifest.shortcuts) {
			expect(shortcut.url.startsWith(manifest.scope)).toBe(true);
			expect(shortcut.name.length).toBeGreaterThan(0);
		}
		for (const screen of manifest.screenshots) {
			expect(existsSync(path.join("public", screen.src)), screen.src).toBe(true);
			expect(screen.label.length).toBeGreaterThan(0);
		}
		for (const icon of manifest.icons) expect(existsSync(path.join("public", icon.src)), icon.src).toBe(true);
		// Every screen also at a phone's size, so a phone's install dialog shows them too (decision 0469).
		const forms = manifest.screenshots.map((screen) => screen.form_factor);
		expect(forms.filter((form) => form === "narrow")).toHaveLength(forms.filter((form) => form === "wide").length);
	});
});
