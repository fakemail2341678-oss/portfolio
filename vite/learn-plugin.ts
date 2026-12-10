import type { Plugin } from "vite";
import {
	buildLearn,
	buildSikai,
	LEARN_FILES,
	LEARN_ROOTS,
	type Learn,
	learnTree,
	type SikaiCourse,
} from "../scripts/learn/learn.ts";
import { buildPages } from "../scripts/learn/pages.ts";

/**
 * Serves the Learn course's data (`/dev/docs`) as the module `virtual:learn`: the course from
 * `docs/manual/` with its code from the real files, and the reference of every shared export.
 * It is built from the source when the server first imports it, and again after a source file
 * changes in dev, so nothing is committed and nothing goes stale (decisions 0316, 0447).
 *
 * Only the server imports it (`src/server/learn/service.ts`). A build without the /dev pages
 * (no VITE_DEV_ROUTES) gets an empty one, so a production server carries none of it.
 *
 * `virtual:sikai` is Sikai's course (`docs/course/`, /dev/learn, decision 0449), built the same way
 * and only for the same builds; only `src/server/sikai/service.ts` imports it.
 *
 * `virtual:learn-pages` is the devtools' "This page" panel's: every route with its file, feature,
 * loader's reads, guards and guide (decision 0317). Only that panel imports it, and
 * `@tanstack/devtools-vite` removes the panel from builds, so it is in no build's JavaScript.
 */
const ID = "virtual:learn";
const PAGES_ID = "virtual:learn-pages";
const SIKAI_ID = "virtual:sikai";
const RESOLVED = `\0${ID}`;
const PAGES_RESOLVED = `\0${PAGES_ID}`;
const SIKAI_RESOLVED = `\0${SIKAI_ID}`;

const EMPTY: Learn = { course: { intro: [], modules: [] }, lessons: [], areas: [] };
const EMPTY_SIKAI: SikaiCourse = { course: { intro: [], modules: [] }, lessons: [], quizzes: [] };

const RESOLVED_IDS: Record<string, string> = { [ID]: RESOLVED, [PAGES_ID]: PAGES_RESOLVED, [SIKAI_ID]: SIKAI_RESOLVED };

// JSON.parse of a string is faster to load than the same object as a literal.
const jsonModule = (value: unknown) => `export default JSON.parse(${JSON.stringify(JSON.stringify(value))});`;

export function learnPlugin({ enabled }: { enabled: boolean }): Plugin {
	return {
		name: "learn",
		resolveId: (source) => RESOLVED_IDS[source],
		load(id) {
			if (id === RESOLVED) return jsonModule(enabled ? buildLearn() : EMPTY);
			if (id === PAGES_RESOLVED) return jsonModule(enabled ? buildPages(learnTree()) : []);
			if (id === SIKAI_RESOLVED) return jsonModule(enabled ? buildSikai() : EMPTY_SIKAI);
			return undefined;
		},
		configureServer(server) {
			const base = server.config.root.replace(/\\/g, "/");
			const watched = LEARN_ROOTS.map((root) => `${base}/${root}/`);
			const files = LEARN_FILES.map((name) => `${base}/${name}`);
			server.watcher.on("change", (path) => {
				const file = path.replace(/\\/g, "/");
				if (!watched.some((root) => file.startsWith(root)) && !files.includes(file)) return;
				for (const environment of Object.values(server.environments)) {
					for (const resolved of Object.values(RESOLVED_IDS)) {
						const module = environment.moduleGraph.getModuleById(resolved);
						if (module) environment.moduleGraph.invalidateModule(module);
					}
				}
			});
		},
	};
}
