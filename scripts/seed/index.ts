/**
 * Every seed, in the order `pnpm db:seed all` runs them (decision 0303). `admin` runs only by name:
 * it needs an address and makes a real account. A layer's seed sits on a line marked for
 * `pnpm strip-demo`.
 */
import { chaalSeed } from "./chaal.ts"; // @chaal
import { adminSeed, coreSeed } from "./core.ts";
import { kharchaSeed } from "./kharcha.ts"; // @kharcha
import type { Seed } from "./kit.ts";
import { marqueeSeed } from "./marquee.ts"; // @marquee
import { portfolioSeed } from "./portfolio.ts"; // @portfolio
import { tasklineSeed } from "./taskline.ts"; // @taskline

/** Every seed `pnpm db:seed` knows, in the order `all` runs them. */
export const SEEDS: ReadonlyArray<Seed> = [
	adminSeed,
	coreSeed,
	portfolioSeed, // @portfolio
	tasklineSeed, // @taskline
	marqueeSeed, // @marquee
	chaalSeed, // @chaal
	kharchaSeed, // @kharcha
];

/** The seeds `all` names: every one but `admin`. */
export const DEMO_SEEDS: ReadonlyArray<Seed> = SEEDS.filter((seed) => seed.name !== "admin");

/** The seeds a name on the command line means, or null for an unknown name. */
export const seedsNamed = (name: string): ReadonlyArray<Seed> | null => {
	if (name === "all") return DEMO_SEEDS;
	const seed = SEEDS.find((each) => each.name === name);
	return seed ? [seed] : null;
};
