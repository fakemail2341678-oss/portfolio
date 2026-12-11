// Prints the pull request's bundle-size comment (Markdown) from two `check-bundle.ts --json` files
// (decision 0483). .github/workflows/bundle-comment.yml runs it, as it is on main, and posts what it
// prints; nothing is printed when the head's file is missing or isn't one, so no comment is posted.
//
//   node scripts/bundle-diff.ts <base.json> <head.json> [--base-sha=<sha>] [--head-sha=<sha>]
import { existsSync, readFileSync } from "node:fs";
import { bundleComment, parseBundleSizes } from "./lib/bundle-sizes.ts";

const [basePath, headPath] = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const option = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length);
const read = (path: string | undefined) =>
	path && existsSync(path) ? parseBundleSizes(readFileSync(path, "utf8")) : undefined;

const head = read(headPath);
if (head) {
	process.stdout.write(bundleComment(read(basePath), head, { base: option("base-sha"), head: option("head-sha") }));
} else {
	console.error(`bundle-diff: ${headPath ?? "<head.json>"} holds no bundle sizes; nothing to post.`);
}
