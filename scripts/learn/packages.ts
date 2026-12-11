/**
 * The Learn page's table of every package in `package.json` (`<!-- table: packages -->` in
 * `docs/manual/course.md`): its name, the version range, whether it is a dependency or a dev dependency, and
 * what it is for here. The names and versions come from `package.json`, so the table
 * follows it; a package without a line in `PACKAGE_USES` fails the Learn page's test.
 */
import type { Tree } from "../standard/tree.ts";
import { type Block, parseInline } from "./markdown.ts";

/** The manifest the table is built from. */
export const PACKAGE_FILE = "package.json";

/** What each package is for in this repository, by its name in `package.json`. */
export const PACKAGE_USES: Readonly<Record<string, string>> = {
	// The framework and its data layer.
	"@tanstack/react-start": "The framework: server rendering, server functions, middleware, the Nitro server",
	"@tanstack/react-router": "File routes, typed search params, loaders, route masking",
	"@tanstack/react-router-ssr-query": "Dehydrates the Query cache into the server-rendered page",
	"@tanstack/react-query": "Server data: `ensureQuery` in loaders, `useSuspenseQuery` in components",
	"@tanstack/react-db": "Collections over a list's rows: optimistic writes (`useCrudMutation`)",
	"@tanstack/react-form": "Forms (`useAppForm`, `useCrudForm`), validated by the feature's Zod schema",
	"@tanstack/react-store": "The preferences store (theme, density, tables), kept in cookies",
	"@tanstack/pacer": "Debounce, throttle, queues outside React (`createJobQueue`)",
	"@tanstack/react-pacer": "Debounce and throttle hooks (`useDebouncedValue`, `usePacedRefresh`)",
	"@tanstack/react-hotkeys": "Every shortcut, through `useShortcuts`",
	"@tanstack/react-table": "The table engine under `DataTable`",
	"@tanstack/react-virtual": "Windowed rows in `FeedList`",
	"@tanstack/ai": "AI calls on the server (decision 0378)",
	"@tanstack/ai-gemini": "The Google Gemini adapter for TanStack AI",
	"@tanstack/ai-react": "AI chat hooks on the client (the portfolio's Ask)",
	"@tanstack/react-devtools": 'The devtools shell in dev, with the Learn page\'s "This page" panel',
	"@tanstack/react-query-devtools": "Query's panel in the devtools",
	"@tanstack/react-router-devtools": "Router's panel in the devtools",
	"@tanstack/react-form-devtools": "Form's panel in the devtools",
	"@tanstack/devtools-vite": "The devtools' Vite plugin: source links, removed from builds",
	nitro: "The server output Start builds on (Node for Coolify, Vercel's functions)",
	react: "UI, with the React Compiler",
	"react-dom": "React for the browser and the server",
	zod: "Every input, on both sides (imported as `zod`: the jitless `src/lib/zod.ts`)",
	"@t3-oss/env-core": "The environment's schema (`src/server/env.ts`, `src/lib/env`)",

	// Database and auth.
	"drizzle-orm": "Tables, queries and transactions (`src/server/db`)",
	pg: "The Postgres driver (Neon or Coolify's Postgres)",
	"better-auth": "Sign-in, sessions, email codes, two-factor",
	"@better-auth/drizzle-adapter": "Better Auth's tables through Drizzle",
	"@better-auth/passkey": "Passkeys (decision 0374)",
	"@vercel/functions": "`waitUntil` after a response, and the pool's attach on Vercel",

	// UI.
	tailwindcss: "Styles: design tokens and utilities",
	"@tailwindcss/vite": "Tailwind's Vite plugin",
	"@tailwindcss/typography": "Prose styles for rich text",
	"tw-animate-css": "Tailwind animation utilities for the shadcn components",
	"radix-ui": "Accessible primitives under `src/components/ui`",
	"class-variance-authority": "Component variants (`cva`)",
	clsx: "Class names, through `cn`",
	"tailwind-merge": "Merges conflicting Tailwind classes in `cn`",
	"lucide-react": "Icons",
	sonner: "Toasts (`toast`, `undoToast`)",
	cmdk: "The command palette and comboboxes",
	"react-day-picker": "Date fields and the date range filter",
	"input-otp": "One-time code fields (sign-in codes, two-factor)",
	recharts: "Charts (`AreaChart`, `BarChart`, `DonutChart`), loaded lazily",
	"@dnd-kit/react": "Drag and drop: sortable lists, Taskline's board, the form builder",
	"@dnd-kit/dom": "dnd-kit's DOM layer",
	"@dnd-kit/helpers": "`move()`: several sortable lists reordered in React while a drag goes on (`useSortableGroups`)",
	"@tiptap/core": "The rich text editor's core",
	"@tiptap/react": "The rich text field",
	"@tiptap/pm": "ProseMirror, under Tiptap",
	"@tiptap/starter-kit": "The editor's basic marks and blocks",
	"@tiptap/extension-mention": "@-mentions in the editor",
	"@tiptap/suggestion": "The mention list's suggestions",
	uqr: "QR codes (two-factor setup, short links)",
	"@fontsource-variable/inter": "The admin's and the kit's typeface",
	"@fontsource-variable/eczar": "The portfolio's display face",
	"@fontsource-variable/jetbrains-mono": "The portfolio's and Sikai's monospace",
	"@fontsource/anek-devanagari": "Marquee's typeface in Devanagari",
	"@fontsource/mukta": "Chaal's typeface",
	"@fontsource/laila": "Kharcha's typeface",
	"@fontsource/martel-sans": "Sikai's typeface, in both scripts (the course at /dev/learn)",

	// Products and services.
	"chess.js": "Chaal's move rules, FEN and PGN",
	"fractional-indexing": "Order keys between two rows (`src/lib/fractional-index.ts`)",
	uuid: "`newId()`: v7 ids made on the client for safe optimistic creates",
	"libphonenumber-js": "Phone number parsing and formatting",
	"sanitize-html": "Cleans rich text on the server",
	htmlparser2: "Reads a note's rich text into Markdown for the Notes export (decision 0481)",
	"nepali-date-pro-max": "Bikram Sambat month table and conversions (`src/lib/i18n/bikram-sambat.ts`, decision 0478)",
	ably: "Realtime channels (Taskline's live board, Marquee's watch party)",
	"web-push": "Web push notifications from the server (decision 0380)",
	resend: "Sending email",
	"react-email": "Email templates as React",
	"@sentry/tanstackstart-react": "Errors and traces (Sentry)",
	"posthog-js": "Product analytics in the browser, after consent",
	"posthog-node": "Analytics and feature flags on the server",
	"@vercel/analytics": "Vercel's page analytics on Vercel",
	"web-vitals": "Core Web Vitals reports",

	// Build and type checking.
	vite: "The dev server and the build",
	"@vitejs/plugin-react": "React in Vite",
	"@rolldown/plugin-babel": "Runs the React Compiler through Babel in the build",
	"@babel/core": "Babel, for the React Compiler plugin",
	"babel-plugin-react-compiler": "The React Compiler: memoizes components (no hand-written `useMemo`)",
	typescript: "TypeScript 6 for the editor and the tools",
	typescript7: "TypeScript 7's native `tsc` for `pnpm typecheck`",
	"@types/node": "Node's types",
	"@types/react": "React's types",
	"@types/react-dom": "React DOM's types",
	"@types/pg": "pg's types",
	"@types/sanitize-html": "sanitize-html's types",
	"@types/web-push": "web-push's types",
	"@types/ws": "ws's types",
	"@types/jsdom": "jsdom's types",
	"@types/k6": "k6's types, for the load script G35 runs (`scripts/gates/k6-script.ts`)",
	"@types/babel__core": "Babel's types",
	"schema-dts": "Types for JSON-LD structured data (`src/lib/structured-data.ts`)",

	// Messages.
	"@inlang/paraglide-js": "Messages compiled to functions (`m.key()`)",
	"@inlang/cli": "`pnpm i18n:check` and `pnpm i18n:translate`",
	"@inlang/plugin-message-format": "The message files' format for inlang",
	"@inlang/plugin-m-function-matcher": "Finds `m.key()` calls for inlang's tools",

	// Database tooling.
	"drizzle-kit": "Migrations (`pnpm db:generate`, `db:migrate`, `db:studio`)",
	"@electric-sql/pglite": "Postgres in WebAssembly: tests, `dev:local`, `dev:offline`, the e2e harness",
	"@testcontainers/postgresql": "Real Postgres 17 in Docker for `pnpm test:postgres` (G34)",
	auth: "Better Auth's CLI (`pnpm auth:schema`)",

	// Quality and tests.
	"@biomejs/biome": "Lint and format (`pnpm check`)",
	knip: "Unused files, exports and dependencies (`pnpm knip`)",
	lefthook: "Git hooks: Biome before a commit, typecheck before a push",
	vitest: "Unit, component, server and story tests",
	"@lhci/cli": "Lighthouse CI: every landing's scores against their floors for `pnpm test:lighthouse` (G32)",
	"@vitest/browser": "Vitest in a real browser (stories)",
	"@vitest/browser-playwright": "Vitest's browser through Playwright",
	"@vitest/coverage-v8": "Coverage (`pnpm test:coverage`)",
	jsdom: "The DOM for component tests",
	"@testing-library/react": "Renders components in tests",
	"@testing-library/dom": "DOM queries in tests",
	"@testing-library/user-event": "User interaction in tests",
	"@testing-library/jest-dom": "DOM matchers (`toBeInTheDocument`)",
	"fast-check": "Property tests (order keys, lists, Kharcha's access)",
	"fake-indexeddb": "IndexedDB in Node and jsdom, for the outbox's tests (`src/lib/crud/outbox.ts`)",
	"@guidepup/virtual-screen-reader":
		"What a screen reader says, in the component tests (G44, `tests/utils/screen-reader.ts`)",
	"@stryker-mutator/core": "Mutation tests (`pnpm test:mutation`)",
	"@stryker-mutator/vitest-runner": "Stryker's Vitest runner",
	"@playwright/test": "End-to-end flows and the browser review (`pnpm test:e2e`)",
	playwright: "Chrome automation for the scripts (`marquee:probe`, screenshots)",
	gifenc: "The README's tour as a GIF (`pnpm portfolio:screens --gif`, `e2e/screens/tour/gif.ts`)",
	"@axe-core/playwright": "Accessibility checks in the browser review",
	ws: "WebSockets in the e2e harness (the realtime stand-in)",
	storybook: "Storybook (`pnpm storybook`)",
	"@storybook/react-vite": "Storybook for React on Vite",
	"@storybook/addon-vitest": "Runs the stories as Vitest tests",
	"@storybook/addon-a11y": "axe in Storybook",

	// The Learn course.
	shiki: "Highlights the Learn course's code when its data is built; the page gets tokens, not a highlighter",

	// Chaal's engine.
	stockfish: "Chaal's chess engine, copied into each language's Chaal (`pnpm engine:copy`)",
};

type Manifest = { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };

/** Every package of the manifest: name, version range and whether it is a runtime dependency. */
export function manifestPackages(tree: Tree): Array<{ name: string; version: string; runtime: boolean }> {
	const manifest = JSON.parse(tree.read(PACKAGE_FILE)) as Manifest;
	const list = (deps: Record<string, string> | undefined, runtime: boolean) =>
		Object.entries(deps ?? {}).map(([name, version]) => ({ name, version, runtime }));
	return [...list(manifest.dependencies, true), ...list(manifest.devDependencies, false)];
}

/** The packages table. Throws on a package with no line in `PACKAGE_USES`. */
export function packagesTable(tree: Tree): Block {
	const packages = manifestPackages(tree);
	const missing = packages.filter((entry) => !PACKAGE_USES[entry.name]).map((entry) => entry.name);
	if (missing.length > 0) throw new Error(`${PACKAGE_FILE}: no line in PACKAGE_USES for ${missing.join(", ")}`);
	return {
		kind: "table",
		head: ["Package", "Version", "Kind", "For"].map((text) => parseInline(text)),
		rows: packages.map((entry) => [
			[{ kind: "code", text: entry.name }],
			[{ kind: "text", text: entry.version }],
			[{ kind: "text", text: entry.runtime ? "dependency" : "dev" }],
			parseInline(PACKAGE_USES[entry.name] ?? ""),
		]),
	};
}
