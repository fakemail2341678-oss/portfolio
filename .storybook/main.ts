import type { StorybookConfig } from "@storybook/react-vite";

/**
 * Storybook (Vite builder). It uses its own Vite config (.storybook/vite.config.ts),
 * not the app's: TanStack Start, Nitro and env validation have no place in a
 * component workshop, and server functions are swapped for mocks there.
 */

/**
 * `STORIES_ONLY` narrows Storybook to some folders or story files, comma-separated and
 * relative to the repository root, so a task builds and tests only what it touched (0280):
 * `$env:STORIES_ONLY="src/features/kharcha"; pnpm build-storybook`. Unset, every story.
 * Not `STORYBOOK_`-prefixed: Storybook copies those variables into the preview bundle.
 */
const only = (process.env.STORIES_ONLY ?? "")
	.split(",")
	.map((entry) => entry.trim().replaceAll("\\", "/").replace(/\/+$/, ""))
	.filter(Boolean);
const stories =
	only.length > 0
		? only.map((entry) => (/\.stories\.tsx?$/.test(entry) ? `../${entry}` : `../${entry}/**/*.stories.@(ts|tsx)`))
		: ["../src/**/*.stories.@(ts|tsx)"];

const config: StorybookConfig = {
	stories,
	addons: ["@storybook/addon-a11y", "@storybook/addon-vitest"],
	framework: {
		name: "@storybook/react-vite",
		options: { builder: { viteConfigPath: ".storybook/vite.config.ts" } },
	},
	staticDirs: ["../public"],
	core: { disableTelemetry: true },
	// No docgen (0280): it only infers the Controls panel's props, nothing here uses autodocs
	// or argTypes, and it took 1,048 of a narrowed build's 1,052 seconds (2,859 modules).
	// Storybook 11 adds a docgen server (TypeScript's compiler in a worker, on by default when
	// `typescript` is installed) beside the builder's docgen: both stay off (0379).
	typescript: { reactDocgen: false },
	features: { docgenServer: false },
	viteFinal: (config) => ({
		...config,
		build: {
			...config.build,
			// The preview iframe bundles Storybook's runtime with every component (2.4 MB with
			// TanStack DB, which the stories' providers mount as the admin layout does, 0294).
			// It is a dev tool, never served to users, so the app's 500 kB budget doesn't apply.
			chunkSizeWarningLimit: 2600,
			// Rolldown's timings note names the React Compiler, Tailwind and Paraglide on every
			// build, as in the app's vite.config.ts: nothing to act on.
			rolldownOptions: {
				...config.build?.rolldownOptions,
				checks: { ...config.build?.rolldownOptions?.checks, pluginTimings: false },
			},
		},
	}),
};

export default config;
