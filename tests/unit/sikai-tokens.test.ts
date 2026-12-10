import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sikaiFontPreloads } from "@/features/sikai/lib/fonts";
import { contrast, parseOklch, readRules, resolve, tokensWhere } from "../utils/css-tokens";

/**
 * Sikai's design system, the card catalogue (src/styles/sikai.css, decision 0449): every text pair
 * reads at 4.5:1 in both themes, code's token colours on the code's ground included, and the rod
 * and the focus ring at 3:1.
 */

type Theme = "light" | "dark";
const THEMES: ReadonlyArray<Theme> = ["light", "dark"];

const CSS = "src/styles/sikai.css";
const rules = readRules(CSS);
const LIGHT = 'html[data-section="sikai"]';
const DARK = 'html[data-section="sikai"].dark';

const tokensFor = (theme: Theme) =>
	tokensWhere(rules, (selector) => selector === LIGHT || (theme === "dark" && selector === DARK));

const colour = (tokens: Record<string, string>, name: string) => parseOklch(resolve(tokens, name));
const ratio = (tokens: Record<string, string>, a: string, b: string) => contrast(colour(tokens, a), colour(tokens, b));

const TOKEN_KINDS = ["keyword", "string", "constant", "function", "type", "property"] as const;

const TEXT_PAIRS: ReadonlyArray<readonly [string, string]> = [
	// The reading column, the drawer's floor, a guide card and a pulled card.
	["--sk-ink", "--sk-card"],
	["--sk-ink", "--sk-ground"],
	["--sk-ink", "--sk-guide"],
	["--sk-ink", "--sk-sel"],
	["--sk-ink", "--sk-code"],
	["--sk-muted", "--sk-card"],
	["--sk-muted", "--sk-ground"],
	["--sk-muted", "--sk-guide"],
	["--sk-muted", "--sk-sel"],
	["--sk-muted", "--sk-code"],
	// The masthead.
	["--sk-on-steel", "--sk-steel"],
	["--sk-on-steel", "--sk-steel-deep"],
	["--sk-on-steel-muted", "--sk-steel"],
	["--sk-on-steel-muted", "--sk-steel-deep"],
	// Brass: a button's text, and brass read as text (links, a call number pressed).
	["--sk-on-brass", "--sk-brass"],
	["--sk-brass-ink", "--sk-card"],
	["--sk-brass-ink", "--sk-ground"],
	["--sk-brass-ink", "--sk-sel"],
	// The date stamp of a card marked read, on a card (decision 0451).
	["--sk-stamp", "--sk-card"],
	// A quiz's slip (decision 0452): its verdict stamp and links on the slip, "The answer" on its tinted row.
	["--sk-stamp", "--sk-code"],
	["--sk-stamp", "--sk-sel"],
	["--sk-brass-ink", "--sk-code"],
	// Code's inks, on the code's ground, and on a "click the line" quiz's card and its picked line.
	...TOKEN_KINDS.flatMap((kind) =>
		(["--sk-code", "--sk-card", "--sk-sel"] as const).map((ground) => [`--sk-tok-${kind}`, ground] as const),
	),
	// The shared kit, through Graphite's names.
	["--foreground", "--background"],
	["--muted-foreground", "--muted"],
	["--muted-foreground", "--card"],
	["--primary-foreground", "--primary"],
	["--card-foreground", "--card"],
	["--popover-foreground", "--popover"],
	["--secondary-foreground", "--secondary"],
	["--accent-foreground", "--accent"],
];

// Non-text marks at 3:1: the rod and the focus ring, on the floor and on a card.
const MARK_PAIRS: ReadonlyArray<readonly [string, string]> = [
	["--sk-rod", "--sk-ground"],
	["--sk-focus", "--sk-card"],
	["--sk-focus", "--sk-ground"],
	["--sk-brass", "--sk-steel"],
	// A quiz: the focus ring and a picked choice's radio on the slip, a picked line's bar on its tint.
	["--sk-focus", "--sk-code"],
	["--sk-brass-ink", "--sk-code"],
	["--sk-brass-ink", "--sk-sel"],
	// A flow (decision 0467): its path and holes, the rod's steel on the code's ground.
	["--sk-rod", "--sk-code"],
];

describe("Sikai tokens", () => {
	it("reaches 4.5:1 for every text pair, in both themes", () => {
		const failures: string[] = [];
		for (const theme of THEMES) {
			const tokens = tokensFor(theme);
			for (const [text, background] of TEXT_PAIRS) {
				const value = ratio(tokens, text, background);
				if (value < 4.5) failures.push(`${theme}: ${text} on ${background} is ${value.toFixed(2)}:1`);
			}
		}
		expect(failures).toEqual([]);
	});

	it("reaches 3:1 for the rod and the focus ring, in both themes", () => {
		const failures: string[] = [];
		for (const theme of THEMES) {
			const tokens = tokensFor(theme);
			for (const [mark, background] of MARK_PAIRS) {
				const value = ratio(tokens, mark, background);
				if (value < 3) failures.push(`${theme}: ${mark} on ${background} is ${value.toFixed(2)}:1`);
			}
		}
		expect(failures).toEqual([]);
	});

	it("moves only transform, box-shadow and background, with one ease, and only under no-preference", () => {
		const css = readFileSync(CSS, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
		const motionAt = css.indexOf("@media (prefers-reduced-motion: no-preference)");
		expect(motionAt).toBeGreaterThan(0);
		expect(css.slice(0, motionAt)).not.toMatch(/\b(transition[\w-]*|animation)\s*:/);
		const motion = css.slice(motionAt);
		expect(motion).toMatch(/transition-timing-function:\s*var\(--sk-ease\)/);
		expect(motion).not.toMatch(/\banimation\s*:/);
	});
});

describe("Sikai's font preloads", () => {
	afterEach(() => vi.unstubAllEnvs());

	it("preloads Martel Sans in English and only the Devanagari text face in Nepali, in production only", () => {
		expect(sikaiFontPreloads("en")).toEqual([]);
		vi.stubEnv("DEV", false);
		expect(sikaiFontPreloads("en").map((link) => link.href)).toEqual([
			expect.stringContaining("martel-sans-latin-400"),
			expect.stringContaining("martel-sans-latin-800"),
		]);
		const nepali = sikaiFontPreloads("ne");
		expect(nepali).toHaveLength(1);
		expect(nepali[0]?.href).toContain("noto-sans-devanagari");
	});
});
