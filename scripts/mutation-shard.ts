#!/usr/bin/env node
/**
 * `node scripts/mutation-shard.ts <n>/<count>` (G24 in CI, decision 0503): one shard of the mutation
 * run. It reads stryker.config.mjs's `mutate` list and gives Stryker every count-th entry, starting
 * at the n-th, as `--mutate`; the rest of the config (runners, thresholds, reports) is the config's.
 * The list comes from the config, so a checkout that strip-demo has cut down shards what it kept.
 * Other arguments go to Stryker.
 */
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const [spec, ...rest] = process.argv.slice(2);
const match = /^(\d+)\/(\d+)$/.exec(spec ?? "");
const shard = Number(match?.[1]);
const count = Number(match?.[2]);
if (!match || shard < 1 || shard > count) {
	process.stderr.write("usage: node scripts/mutation-shard.ts <n>/<count>, as 1/3\n");
	process.exit(2);
}

const config = (await import(pathToFileURL("stryker.config.mjs").href)) as { default: { mutate: string[] } };
const mutate = config.default.mutate.filter((_, index) => index % count === shard - 1);
if (mutate.length === 0) {
	process.stdout.write(`[mutation] shard ${shard}/${count} has nothing to mutate\n`);
	process.exit(0);
}
process.stdout.write(`[mutation] shard ${shard}/${count}: ${mutate.join(", ")}\n`);

const run = spawnSync("pnpm", ["exec", "stryker", "run", "--mutate", mutate.join(","), ...rest], {
	stdio: "inherit",
	shell: process.platform === "win32",
});
process.exit(run.status ?? 1);
