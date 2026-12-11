import { ScriptOnce } from "@tanstack/react-router";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { useLayoutEffect } from "react";
import { type Preferences, THEMES, type ThemePreference } from "@/lib/stores/preferences";
import { m } from "@/paraglide/messages";

const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Attributes for <html>: the theme, the Graphite presets (accent, radius, density) and the
 * reader's text size and motion (src/styles/app.css). They come from the preference cookies,
 * so the server renders them and nothing flashes; a change in the store re-renders them at
 * once. An explicit "dark" choice is dark from the first byte. "system" can only be resolved
 * in the browser: SystemThemeScript does that before first paint.
 */
export const preferenceHtmlProps = ({
	theme,
	accent,
	radius,
	density,
	textSize,
	motion,
}: Pick<Preferences, "theme" | "accent" | "radius" | "density" | "textSize" | "motion">) => ({
	className: theme === "dark" ? "dark" : undefined,
	"data-theme": theme,
	"data-accent": accent,
	"data-radius": radius,
	"data-density": density,
	"data-text-size": textSize,
	"data-motion": motion,
});

/**
 * Inline, render-blocking script in <head> (TanStack Router's ScriptOnce: emitted
 * only in the SSR HTML, removes itself, picks up the CSP nonce). For "system" it
 * adds .dark before the body paints when the OS is in dark mode, so there is no
 * light flash. <html> has suppressHydrationWarning because this class is added
 * before React hydrates.
 */
export function SystemThemeScript() {
	return (
		<ScriptOnce>
			{`(function(){var d=document.documentElement;if(d.dataset.theme==="system"&&window.matchMedia("${DARK_QUERY}").matches)d.classList.add("dark")})()`}
		</ScriptOnce>
	);
}

/** Keeps <html class="dark"> in sync with the theme in force (the preference as the section resolves it) and, for "system", with OS changes. */
export function ThemeSync({ theme }: { theme: ThemePreference }) {
	// Layout effect: React clears className when leaving "dark"; re-apply before paint.
	useLayoutEffect(() => {
		const root = document.documentElement;
		const media = window.matchMedia(DARK_QUERY);
		const apply = () => root.classList.toggle("dark", theme === "dark" || (theme === "system" && media.matches));
		apply();
		if (theme !== "system") return;
		media.addEventListener("change", apply);
		return () => media.removeEventListener("change", apply);
	}, [theme]);
	return null;
}

/** Icon and name of each theme, for every place that offers the choice (toggle, user menu, palette, appearance). */
export const THEME_ICONS = { light: SunIcon, dark: MoonIcon, system: MonitorIcon } as const;
/** Each theme preference's label, called at render time. */
export const THEME_LABELS: Record<ThemePreference, () => string> = {
	light: m.theme_light,
	dark: m.theme_dark,
	system: m.theme_system,
};

/** Whether a string is a theme preference. */
export const isTheme = (value: string): value is ThemePreference => (THEMES as ReadonlyArray<string>).includes(value);
