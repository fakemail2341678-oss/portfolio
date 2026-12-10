import { useMatches } from "@tanstack/react-router";
import { type SectionBrand, sectionBrandOf, sectionThemeColorsOf } from "@/lib/section-brand";

type DocumentBrand = Partial<Pick<SectionBrand, "id" | "accent" | "defaultScheme" | "themeColors">>;

/**
 * What the document needs of the deepest matched section's brand (a selection can't carry its
 * `links` function), or only the browser UI's colours of an unbranded section that sets them.
 */
export const useSectionBrand = () =>
	useMatches({
		select: (matches): DocumentBrand | undefined => {
			const brand = sectionBrandOf(matches);
			const themeColors = sectionThemeColorsOf(matches);
			if (!brand) return themeColors ? { themeColors } : undefined;
			const { id, accent, defaultScheme } = brand;
			return { id, accent, defaultScheme, themeColors };
		},
		structuralSharing: true,
	});
