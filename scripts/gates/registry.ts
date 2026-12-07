/**
 * The 44 gates (decision 0399; the table in docs/guides/testing.md, "The 44 gates"). Each has an id
 * (G1–G44), a short name for `--only`, the stage it runs in, what it needs, and how it runs: its own
 * plan, a share of a group run (scripts/gates/groups.ts), "not built yet" (with the plan task that
 * builds it) or "CI only".
 */
import path from "node:path";
import { type Tool, toolPath } from "../lib/tools.ts";
import { type Changes, checkPlan, type Plan, pnpm, schemaPlan, storyPlan, whole } from "./scope.ts";

/** What a gate needs before it can run; the runner provides it or reports the gate "not run". */
export type Need = "docker" | "harness" | Tool | `env:${string}`;

/**
 * When a gate runs in `--full`, in this order, so the stages share work: the static checks, the
 * Vitest run, the stories, the builds, everything against the built server, the long suites, Docker.
 */
export const STAGES = ["static", "vitest", "stories", "build", "served", "long", "docker"] as const;

/** A gate's stage. */
export type Stage = (typeof STAGES)[number];

/** How a gate runs. */
export type How =
	| { plan: (changes: Changes) => Plan }
	| { group: "vitest" | "e2e" }
	| { notBuilt: number }
	| { ciOnly: string };

/** One gate of the 44. */
export type Gate = {
	id: string;
	/** The name `--only` and `--skip` take, beside the id. */
	name: string;
	title: string;
	stage: Stage;
	/** Part of a narrowed `pnpm gates`; the others run with `--full`, `--only` or `--failed`. */
	narrowed: boolean;
	needs?: Need[];
	/**
	 * Run by Playwright, whose `webServer` (playwright.config.ts) starts the harness itself in CI,
	 * where it reuses none: there the runner leaves the harness to it (decision 0413).
	 */
	playwright?: true;
	/** Runs only on this platform, with the reason it doesn't elsewhere. */
	platform?: { only: NodeJS.Platform; reason: string };
	how: How;
};

const run = (plan: (changes: Changes) => Plan): How => ({ plan });
const always = (...command: string[]): How => run(() => whole(...command));

/** Every gate, by id. */
export const GATES: Gate[] = [
	{
		id: "G1",
		name: "typecheck",
		title: "Typecheck",
		stage: "static",
		narrowed: true,
		how: run((changes) => ({
			scope: changes.full ? "everything" : "what changed (incremental)",
			steps: [{ command: pnpm("typecheck") }],
		})),
	},
	{ id: "G2", name: "check", title: "Lint and format (Biome)", stage: "static", narrowed: true, how: run(checkPlan) },
	{
		id: "G3",
		name: "knip",
		title: "Unused code and dependencies",
		stage: "static",
		narrowed: true,
		how: always(...pnpm("knip")),
	},
	{
		id: "G4",
		name: "standard",
		title: "The standard",
		stage: "static",
		narrowed: true,
		how: always(...pnpm("standard")),
	},
	{
		id: "G5",
		name: "db-lint",
		title: "Migration lint",
		stage: "static",
		narrowed: true,
		how: always(...pnpm("db:lint")),
	},
	{
		id: "G6",
		name: "schema",
		title: "Migrations match the schema",
		stage: "static",
		narrowed: true,
		how: run(schemaPlan),
	},
	{
		id: "G7",
		name: "i18n",
		title: "i18n completeness",
		stage: "static",
		narrowed: true,
		how: always(...pnpm("i18n:check")),
	},
	{
		id: "G8",
		name: "decisions",
		title: "Decisions index up to date",
		stage: "vitest",
		narrowed: true,
		how: { group: "vitest" },
	},
	{
		id: "G9",
		name: "commits",
		title: "Commit message check",
		stage: "static",
		narrowed: true,
		how: always("node", "scripts/check-commit-msg.ts", "--unpushed"),
	},
	{ id: "G10", name: "unit", title: "Unit tests", stage: "vitest", narrowed: true, how: { group: "vitest" } },
	{
		id: "G11",
		name: "components",
		title: "Component tests",
		stage: "vitest",
		narrowed: true,
		how: { group: "vitest" },
	},
	{
		id: "G12",
		name: "server",
		title: "Server and integration tests (PGlite)",
		stage: "vitest",
		narrowed: true,
		how: { group: "vitest" },
	},
	{ id: "G13", name: "properties", title: "Property tests", stage: "vitest", narrowed: true, how: { group: "vitest" } },
	{
		id: "G14",
		name: "guards",
		title: "Guard tests (guards, SEO, access matrices)",
		stage: "vitest",
		narrowed: true,
		how: { group: "vitest" },
	},
	{ id: "G15", name: "coverage", title: "Coverage floors", stage: "vitest", narrowed: false, how: { group: "vitest" } },
	{
		id: "G16",
		name: "storybook",
		title: "Storybook story tests and a11y",
		stage: "stories",
		narrowed: true,
		how: run((changes) => storyPlan(changes, pnpm("test:storybook"))),
	},
	{
		id: "G17",
		name: "build-storybook",
		title: "Storybook build",
		stage: "build",
		narrowed: true,
		how: run((changes) => storyPlan(changes, pnpm("build-storybook"))),
	},
	{
		id: "G18",
		name: "flows",
		playwright: true,
		title: "E2E flows (Chrome)",
		stage: "served",
		narrowed: true,
		needs: ["harness"],
		how: { group: "e2e" },
	},
	{
		id: "G19",
		name: "review",
		playwright: true,
		title: "Browser review (axe, CSP, layout shift, 390px, idle)",
		stage: "served",
		narrowed: true,
		needs: ["harness"],
		how: { group: "e2e" },
	},
	{
		id: "G20",
		name: "keyboard",
		playwright: true,
		title: "Keyboard-only and no-JS flows",
		stage: "served",
		narrowed: true,
		needs: ["harness"],
		how: { group: "e2e" },
	},
	{
		id: "G21",
		name: "build",
		title: "Production build",
		stage: "build",
		narrowed: true,
		// The build a deploy ships, which G22 measures: without the /dev pages a local .env may turn on
		// (a production deploy refuses them, src/lib/env/client-schema.ts; decision 0413).
		how: run(() => ({
			scope: "everything, without the /dev pages (as a deploy builds)",
			steps: [{ command: pnpm("build"), env: { VITE_DEV_ROUTES: "false" } }],
		})),
	},
	{
		id: "G22",
		name: "bundle",
		title: "Bundle budget",
		stage: "build",
		narrowed: true,
		how: always("node", "scripts/check-bundle.ts"),
	},
	{
		id: "G23",
		name: "visual",
		playwright: true,
		title: "Visual snapshots (Windows images)",
		stage: "served",
		narrowed: false,
		needs: ["harness"],
		platform: { only: "win32", reason: "the snapshots are Windows images; Linux has G43" },
		how: always(...pnpm("test:visual")),
	},
	{
		id: "G24",
		name: "mutation",
		title: "Mutation (money, lists, access, auth)",
		stage: "long",
		narrowed: false,
		how: always(...pnpm("test:mutation")),
	},
	{
		id: "G25",
		name: "load",
		title: "Load smoke (p95 budgets)",
		stage: "served",
		narrowed: false,
		needs: ["harness"],
		how: always(...pnpm("test:load")),
	},
	// strip-demo:start (the template's own check: a new project loses it with the script)
	{
		id: "G26",
		name: "template",
		title: "Template rows (strip-demo, new:feature)",
		stage: "long",
		narrowed: false,
		how: always("node", "scripts/template-rows.ts"),
	},
	// strip-demo:end
	{
		id: "G27",
		name: "audit",
		title: "Dependency audit",
		stage: "static",
		narrowed: false,
		how: run(() => ({
			scope: "production at moderate, everything at high (as security.yml)",
			steps: [
				{ command: pnpm("audit", "--prod", "--audit-level", "moderate") },
				{ command: pnpm("audit", "--audit-level", "high") },
			],
		})),
	},
	{
		id: "G28",
		name: "dependency-review",
		title: "New-dependency review",
		stage: "static",
		narrowed: false,
		how: { ciOnly: "a GitHub action on pull requests" },
	},
	{
		id: "G29",
		name: "secrets",
		title: "Secret scan (gitleaks)",
		stage: "static",
		narrowed: false,
		needs: ["gitleaks"],
		how: run(() => ({
			scope: "the whole history (.gitleaks.toml)",
			// The absolute path: cmd.exe takes a relative one with forward slashes for switches.
			steps: [{ command: [path.resolve(toolPath("gitleaks")), "git", "--no-banner", "--redact", "."] }],
		})),
	},
	{
		id: "G30",
		name: "codeql",
		title: "Code analysis (CodeQL)",
		stage: "static",
		narrowed: false,
		how: { ciOnly: "CodeQL in security.yml, failing on any finding (0417)" },
	},
	// marquee:start
	{
		id: "G31",
		name: "probe",
		title: "Marquee source probe",
		// After the served gates: its first step runs Marquee's daily cron on the harness.
		stage: "long",
		narrowed: false,
		needs: ["harness"],
		how: always("node", "scripts/gates/probe-local.ts"),
	},
	// marquee:end
	{
		id: "G32",
		name: "lighthouse",
		title: "Lighthouse (performance, a11y, SEO, best practices)",
		stage: "served",
		narrowed: false,
		needs: ["harness"],
		how: always(...pnpm("test:lighthouse")),
	},
	{
		id: "G33",
		name: "api",
		title: "API and HTTP contract",
		stage: "served",
		narrowed: false,
		needs: ["harness"],
		how: always(...pnpm("test:api")),
	},
	{
		id: "G34",
		name: "postgres",
		title: "Real Postgres 17 (server tests, migrations from zero)",
		stage: "docker",
		narrowed: false,
		needs: ["docker"],
		how: always(...pnpm("test:postgres")),
	},
	{
		id: "G35",
		name: "k6",
		title: "Load, soak, spike (k6)",
		stage: "served",
		narrowed: false,
		needs: ["harness", "k6"],
		how: always(...pnpm("test:k6")),
	},
	{
		id: "G36",
		name: "zap",
		title: "Running-app security scan (ZAP)",
		stage: "docker",
		narrowed: false,
		needs: ["harness", "docker"],
		how: always(...pnpm("test:zap")),
	},
	{
		id: "G37",
		name: "semgrep",
		title: "Code security scan (Semgrep)",
		stage: "docker",
		narrowed: false,
		needs: ["docker"],
		how: always(...pnpm("test:semgrep")),
	},
	{
		id: "G38",
		name: "osv",
		title: "Dependency vulnerabilities (osv-scanner)",
		stage: "static",
		narrowed: false,
		needs: ["osv-scanner"],
		how: run(() => ({
			scope: "pnpm-lock.yaml (accepted advisories: scripts/gates/osv-scanner.toml)",
			steps: [
				{
					// The absolute path, as for gitleaks (G29).
					command: [
						path.resolve(toolPath("osv-scanner")),
						"scan",
						"source",
						"--lockfile=pnpm-lock.yaml",
						"--config=scripts/gates/osv-scanner.toml",
					],
				},
			],
		})),
	},
	{
		id: "G39",
		name: "fuzz",
		title: "Fuzzing every server function",
		stage: "vitest",
		narrowed: false,
		how: always(...pnpm("test:fuzz")),
	},
	{
		id: "G40",
		name: "browsers",
		playwright: true,
		title: "Firefox and WebKit flows",
		stage: "served",
		narrowed: false,
		// Off Linux the browsers run in Playwright's Docker image (scripts/test-browsers.ts, decision 0407).
		needs: process.platform === "linux" ? ["harness"] : ["harness", "docker"],
		how: always(...pnpm("test:browsers")),
	},
	{
		id: "G41",
		name: "network",
		playwright: true,
		title: "Network faults (offline, slow, outside services down)",
		stage: "served",
		narrowed: false,
		needs: ["harness"],
		how: always(...pnpm("test:network")),
	},
	{
		id: "G42",
		name: "docker",
		title: "Docker image smoke",
		stage: "docker",
		narrowed: false,
		needs: ["docker"],
		how: always(...pnpm("test:docker")),
	},
	{
		id: "G43",
		name: "visual-linux",
		playwright: true,
		title: "Linux visual snapshots",
		stage: "served",
		narrowed: false,
		// Chromium in Playwright's Docker image on every machine, so CI and Windows compare one set (decision 0410).
		needs: ["harness", "docker"],
		how: always(...pnpm("test:visual", "--linux")),
	},
	{
		id: "G44",
		name: "screen-reader",
		title: "Screen reader announcements",
		stage: "vitest",
		narrowed: true,
		// Guidepup's virtual screen reader over jsdom, in the components project: its files in the shared run (decision 0411).
		how: { group: "vitest" },
	},
];

/** Names that stand for several gates: the runner's names before the 44 (`test`, `e2e`). */
export const ALIASES: Record<string, string[]> = {
	test: ["G8", "G10", "G11", "G12", "G13", "G14", "G44"],
	e2e: ["G18", "G19", "G20"],
};
