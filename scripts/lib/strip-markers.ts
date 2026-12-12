/**
 * The markers `pnpm strip-demo` (scripts/strip-demo.ts) removes code by, one set per layer:
 *
 * - Blocks: a comment line `<layer>:start` … a comment line `<layer>:end`, in any comment
 *   style at the start of the line (`//`, `/*`, `{/*`, `<!--`, `#`). Both lines go too.
 * - Lines: a line ending in `// @<layer>` (imports: Biome keeps a trailing comment on
 *   its line when it sorts them, but moves a comment line above one), or holding an
 *   HTML comment `@<layer>` (Markdown, e.g. at the end of a table row's last cell).
 *
 * Mentions in prose (mid-line, or in backticks) are not markers. The records of past
 * work (docs/decisions/) are never edited.
 */
import { LAYERS, type Layer } from "./layers.ts";

// The list lives in layers.ts, which the standard reads and strip-demo never removes.
export { LAYERS, type Layer };

/** Not a layer: what exists only for the script (CI's template job), removed once no layer is left. */
export const TOOL = "strip-demo";

/** Files whose text is a record, not code: never stripped, never checked. */
export const RECORDS = /^docs\/decisions\//;

/** Text files that may hold markers. */
export const TEXT = /\.(?:[cm]?[jt]sx?|css|md|json|ya?ml|html|tpl)$/;

const blockMarker = (layer: string, edge: "start" | "end") =>
	new RegExp(`^\\s*(?://|/\\*|\\{/\\*|<!--|#)\\s*${layer}:${edge}\\b`);
const lineMarker = (layer: string) => new RegExp(`//\\s*@${layer}\\s*$|(?<!\`)<!--\\s*@${layer}\\s*-->(?!\`)`);

/** Problems with a file's markers for one layer (unbalanced or nested blocks). Empty when fine. */
export function markerProblems(content: string, layer: string): string[] {
	const start = blockMarker(layer, "start");
	const end = blockMarker(layer, "end");
	const problems: string[] = [];
	let open: number | null = null;
	for (const [index, line] of content.split("\n").entries()) {
		if (start.test(line)) {
			if (open !== null) problems.push(`line ${index + 1}: ${layer}:start inside the block opened on line ${open}`);
			open = index + 1;
		} else if (end.test(line)) {
			if (open === null) problems.push(`line ${index + 1}: ${layer}:end without ${layer}:start`);
			open = null;
		}
	}
	if (open !== null) problems.push(`line ${open}: ${layer}:start without ${layer}:end`);
	return problems;
}

/** The content without the layer's marked blocks and lines; null when nothing was marked. */
export function stripLayer(content: string, layer: string): string | null {
	const start = blockMarker(layer, "start");
	const end = blockMarker(layer, "end");
	const single = lineMarker(layer);
	const kept: string[] = [];
	let inside = false;
	let found = false;
	for (const line of content.split("\n")) {
		if (start.test(line)) {
			inside = true;
			found = true;
		} else if (end.test(line)) {
			inside = false;
		} else if (single.test(line)) {
			found = true;
		} else if (!inside) {
			kept.push(line);
		}
	}
	return found ? kept.join("\n") : null;
}

/** Part 3's single `demo` layer, converted in Task 35: none may come back. */
export const LEGACY_MARKER =
	/^\s*(?:\/\/|\/\*|\{\/\*|<!--)\s*demo:(?:start|end)\b|\/\/\s*@demo\s*$|(?<!`)<!--\s*@demo\s*-->(?!`)/m;

/**
 * Files more than one layer uses: `pnpm strip-demo` removes them only when every one of those layers
 * goes (tests/unit/strip-markers.test.ts reads it too: a removed file has no unused import).
 */
export const SHARED: ReadonlyArray<{ paths: string[]; layers: Layer[]; packageScripts?: string[] }> = [
	{ paths: ["src/components/forms/csv-source.tsx"], layers: ["taskline", "kharcha"] },
	// The offline flows' helpers (decisions 0470 to 0474): /apps's, Chaal's and Kharcha's pwa-<layer> specs.
	{ paths: ["e2e/support/offline.ts"], layers: ["apps", "chaal", "kharcha"] },
	{ paths: ["src/server/db/quota.ts"], layers: ["apps", "portfolio", "taskline", "marquee", "kharcha"] },
	{ paths: [".impeccable/config.json"], layers: ["portfolio", "marquee"] },
	{ paths: ["src/components/data-display/scroll-region.tsx"], layers: ["taskline", "marquee", "chaal", "kharcha"] },
	// The horizontal rail (Task 61) is core, but only Marquee uses it so far.
	{ paths: ["src/components/data-display/rail.tsx"], layers: ["marquee"] },
	// The server's LRU cache (decision 0255) is core; Marquee's TMDB answers and Chaal's Lichess answers use it.
	{ paths: ["src/server/cache/lru.ts", "tests/unit/lru-cache.test.ts"], layers: ["marquee", "chaal"] },
	// The weekly check of the TMDB and Lichess fixtures against the live APIs (decision 0428).
	{
		paths: ["scripts/check-api-contracts.ts", ".github/workflows/api-contracts.yml"],
		layers: ["marquee", "chaal"],
		packageScripts: ["api:contracts"],
	},
	// The segmented nav (Task 79) is core; only Marquee's, Chaal's and Kharcha's pages use it so far (Task 85's matrix).
	{ paths: ["src/components/navigation/segment-nav.tsx"], layers: ["marquee", "chaal", "kharcha"] },
	// The realtime service's token and publish (decision 0383): Taskline's live boards and Marquee's watch parties.
	{ paths: ["src/server/realtime/ably.ts", "tests/unit/realtime-ably.test.ts"], layers: ["taskline", "marquee"] },
	// The AI client and its daily allowance (decision 0378): the portfolio's Ask, Kharcha's receipt, Taskline's helpers.
	{ paths: ["src/server/ai"], layers: ["portfolio", "taskline", "kharcha"] },
	// Dragging between several lists (decision 0394) is core, but only Taskline's board and backlog use it so far.
	{
		paths: [
			"src/hooks/use-sortable-groups.ts",
			"src/lib/sortable-groups.ts",
			"tests/components/use-sortable-groups.test.tsx",
			"tests/unit/sortable-groups.test.ts",
		],
		layers: ["taskline"],
	},
	// A case study's "Try it with demo data": the portfolio's, used only by the apps', Taskline's and Kharcha's links.
	{
		paths: ["src/features/portfolio/components/case-study/try-demo-button.tsx"],
		layers: ["apps", "taskline", "kharcha"],
	},

	// The outside services down (G41): Marquee's, Chaal's, Taskline's and Kharcha's blocks, nothing else.
	{ paths: ["e2e/network/services.spec.ts"], layers: ["taskline", "marquee", "chaal", "kharcha"] },
];
