import { describe, expect, it } from "vitest";
import { preferenceHtmlProps } from "@/components/layout/theme";
import {
	APP_THEME_COLORS,
	manifestThemeColor,
	type SectionBrand,
	sectionBrandOf,
	sectionManifestOf,
	sectionTheme,
	sectionThemeColorsOf,
} from "@/lib/section-brand";
import { DEFAULT_PREFERENCES } from "@/lib/stores/preferences";

const brand = (extra: Partial<SectionBrand> = {}): SectionBrand => ({
	id: "demo",
	accent: "rose",
	icons: [],
	links: () => [],
	...extra,
});

describe("sectionTheme", () => {
	const darkByDefault = brand({ defaultScheme: "dark" });

	it("resolves system to the section's default scheme, so the server renders it", () => {
		expect(sectionTheme("system", darkByDefault)).toBe("dark");
		const props = preferenceHtmlProps({ ...DEFAULT_PREFERENCES, theme: sectionTheme("system", darkByDefault) });
		expect(props.className).toBe("dark");
		expect(props["data-theme"]).toBe("dark");
	});

	it("lets an explicit choice win", () => {
		expect(sectionTheme("light", darkByDefault)).toBe("light");
		expect(sectionTheme("dark", darkByDefault)).toBe("dark");
	});

	it("leaves the preference alone without a default scheme or a brand", () => {
		expect(sectionTheme("system", brand())).toBe("system");
		expect(sectionTheme("system", undefined)).toBe("system");
	});
});

describe("sectionBrandOf", () => {
	it("takes the deepest match's brand", () => {
		const outer = brand({ id: "outer" });
		const inner = brand({ id: "inner" });
		const matches = [{ staticData: { brand: outer } }, { staticData: {} }, { staticData: { brand: inner } }];
		expect(sectionBrandOf(matches)?.id).toBe("inner");
		expect(sectionBrandOf(undefined)).toBeUndefined();
	});
});

describe("sectionThemeColorsOf", () => {
	const himal = { light: "#f3f7fa", dark: "#0b1622" };
	const red = { light: "#9e1f1a", dark: "#6e1813" };

	it("takes the deepest section that sets colours, a brand's or a section's own", () => {
		expect(sectionThemeColorsOf([{ staticData: { themeColors: himal } }, { staticData: {} }])).toBe(himal);
		expect(
			sectionThemeColorsOf([
				{ staticData: { themeColors: himal } },
				{ staticData: { brand: brand({ themeColors: red }) } },
			]),
		).toBe(red);
	});

	it("leaves a brand without colours on Graphite's, even inside a section with its own", () => {
		expect(
			sectionThemeColorsOf([{ staticData: { themeColors: himal } }, { staticData: { brand: brand() } }]),
		).toBeUndefined();
		expect(sectionThemeColorsOf(undefined)).toBeUndefined();
	});
});

describe("sectionManifestOf", () => {
	it("takes the deepest section's manifest", () => {
		expect(sectionManifestOf([{ staticData: { manifest: "/apps/manifest.webmanifest" } }, { staticData: {} }])).toBe(
			"/apps/manifest.webmanifest",
		);
		expect(sectionManifestOf([{ staticData: {} }])).toBeUndefined();
	});
});

describe("manifestThemeColor", () => {
	it("is the section's colour in its default scheme, Graphite's light without one (decision 0468)", () => {
		expect(manifestThemeColor()).toBe(APP_THEME_COLORS.light);
		expect(manifestThemeColor(brand({ themeColors: { light: "#fff", dark: "#000" } }))).toBe("#fff");
		expect(manifestThemeColor(brand({ themeColors: { light: "#fff", dark: "#000" }, defaultScheme: "dark" }))).toBe(
			"#000",
		);
		expect(manifestThemeColor(brand({ defaultScheme: "dark" }))).toBe(APP_THEME_COLORS.dark);
	});
});
