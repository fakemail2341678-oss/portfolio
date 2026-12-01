import { describe, expect, it } from "vitest";
import { RULES } from "../../../scripts/standard/rules";
import { diskTree } from "../../../scripts/standard/tree";

/**
 * The standard (docs/guides/conventions.md; decisions 0297, 0363), rule by rule, on the whole
 * tree: every rule holds everywhere, so any deviation fails with its line and what to do.
 *
 * `pnpm standard` is the same check from the command line; `pnpm standard --list <rule>` prints a
 * rule's deviations with their lines.
 */
describe("the standard", () => {
	const tree = diskTree();

	it.each(RULES.map((rule) => [rule.id, rule] as const))("%s", (_id, rule) => {
		const found = rule
			.check(tree)
			.map(
				(deviation) =>
					`${deviation.key}${deviation.line === undefined ? "" : `:${deviation.line}`}  ${deviation.message}`,
			);
		expect(found.length > 0 ? `${rule.rule}\n${found.join("\n")}` : "").toBe("");
	});
});
