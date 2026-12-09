/**
 * The harness's production build on its own, for CI's `build-e2e` job (decision 0420): one job
 * builds `.output` and caches it under the build's hash, and every job that serves the app restores
 * it instead of building again. Imports only Node and the harness's settings, so `--hash` runs
 * before `pnpm install`.
 *
 *   node e2e/harness/build.ts --hash   # prints the hash of the source and settings (the cache key)
 *   node e2e/harness/build.ts          # builds, unless `.output` is already this source's build
 */
import { buildCache, ensureBuild } from "./build-hash.ts";
import { E2E_PUBLIC_ENV } from "./config.ts";

if (process.argv.includes("--hash")) console.log(buildCache(E2E_PUBLIC_ENV).hash);
else ensureBuild(E2E_PUBLIC_ENV, (message) => console.log(`[e2e] ${message}`));
