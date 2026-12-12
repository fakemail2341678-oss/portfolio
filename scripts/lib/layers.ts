/**
 * The demo's removable layers, as their strip markers name them (scripts/lib/strip-markers.ts).
 * A file of its own because the standard reads it too (a file holding a layer's lines may get
 * shorter after `pnpm strip-demo`), and the standard stays when the script and its markers go.
 */

/** Every layer `pnpm strip-demo` can remove, by the name its markers use. */
export const LAYERS = ["portfolio", "apps", "taskline", "marquee", "chaal", "kharcha"] as const;
/** A removable layer, named as its strip markers name it. */
export type Layer = (typeof LAYERS)[number];
