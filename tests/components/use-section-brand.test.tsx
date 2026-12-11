// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSectionBrand } from "@/hooks/use-section-brand";
import type { SectionBrand } from "@/lib/section-brand";

/**
 * What the document reads of the deepest section's brand: its id, accent, scheme and colours (never
 * its links function), or only an unbranded section's own browser colours, or nothing.
 */
type StaticData = { brand?: SectionBrand; themeColors?: { light: string; dark: string } };
const router = vi.hoisted(() => ({ matches: [] as Array<{ staticData: StaticData }> }));
vi.mock("@tanstack/react-router", () => ({
	useMatches: ({ select }: { select: (matches: unknown) => unknown }) => select(router.matches),
}));

const COLORS = { light: "#ffffff", dark: "#000000" };
const brand: SectionBrand = {
	id: "demo",
	accent: "rose",
	defaultScheme: "dark",
	themeColors: COLORS,
	icons: [],
	links: () => [],
};

beforeEach(() => {
	router.matches = [];
});

describe("useSectionBrand", () => {
	it("gives the deepest brand without its links", () => {
		router.matches = [{ staticData: {} }, { staticData: { brand } }];
		const { result } = renderHook(() => useSectionBrand());
		expect(result.current).toEqual({ id: "demo", accent: "rose", defaultScheme: "dark", themeColors: COLORS });
	});

	it("gives only the colours of an unbranded section that sets them", () => {
		router.matches = [{ staticData: { themeColors: COLORS } }];
		const { result } = renderHook(() => useSectionBrand());
		expect(result.current).toEqual({ themeColors: COLORS });
	});

	it("gives nothing outside every section", () => {
		router.matches = [{ staticData: {} }];
		const { result } = renderHook(() => useSectionBrand());
		expect(result.current).toBeUndefined();
	});
});
