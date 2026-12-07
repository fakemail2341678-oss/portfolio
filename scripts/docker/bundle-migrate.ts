/**
 * Bundles scripts/docker/migrate.ts with drizzle-orm and pg into `.output/migrate.mjs`, the
 * Docker image's migration runner (decision 0344). The Dockerfile runs it after `pnpm build`.
 * Vite's own build, without the app's config: one Node entry, every dependency inlined except
 * pg-native, an optional addon pg never loads here.
 */
import { build } from "vite";

await build({
	configFile: false,
	logLevel: "warn",
	ssr: { noExternal: true, target: "node" },
	build: {
		ssr: "scripts/docker/migrate.ts",
		outDir: ".output",
		emptyOutDir: false,
		minify: false,
		target: "node24",
		rolldownOptions: {
			external: ["pg-native"],
			output: { format: "esm", entryFileNames: "migrate.mjs" },
		},
	},
});
