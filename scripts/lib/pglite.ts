import { PGlite, type PGliteOptions } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";

/**
 * A PGlite (Postgres in WebAssembly) with the extensions the migrations create: `pg_trgm`, for
 * typo-tolerant search (migration 0069, decision 0377). PGlite runs an extension's code only when
 * it is passed here, so every PGlite the tests, `pnpm dev:local`, `dev:offline` and the e2e harness
 * start comes from this, also one that opens a data directory where the extension already exists.
 */
export const newPglite = (options: Omit<PGliteOptions, "extensions"> = {}) =>
	new PGlite({ ...options, extensions: { pg_trgm } });
