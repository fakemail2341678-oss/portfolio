/**
 * pnpm standard [files…] [--summary] [--list <rule>]
 *
 * Checks the source against the standard (docs/guides/conventions.md, "The standard"; decisions
 * 0297, 0363). Every rule holds everywhere: there is no list of known deviations any more, so any
 * deviation fails.
 *
 * - No arguments: every rule on the whole tree. tests/unit/standard/standard.test.ts is the same
 *   check as a test.
 * - `files…`: only the deviations in those files (what the editor hook runs after an edit).
 * - `--summary`: how many deviations each rule finds.
 * - `--list <rule>`: every deviation of one rule with its line.
 */
import { RULES } from "./standard/rules.ts";
import { diskTree } from "./standard/tree.ts";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const listed = flag("--list") ? args[args.indexOf("--list") + 1] : undefined;
const files = args
	.filter((arg, index) => !arg.startsWith("--") && args[index - 1] !== "--list")
	.map((file) => file.replaceAll("\\", "/").replace(/^\.\//, ""));

const tree = diskTree();
const results = RULES.map((rule) => ({ rule, deviations: rule.check(tree) }));

const where = (deviation: { key: string; line?: number }) => {
	const [file = ""] = deviation.key.split("#");
	return `${file}${deviation.line === undefined ? "" : `:${deviation.line}`}`;
};

if (flag("--summary")) {
	for (const result of results) {
		console.log(`${String(result.deviations.length).padStart(5)} found  ${result.rule.id}`);
	}
} else if (listed) {
	const result = results.find((item) => item.rule.id === listed);
	if (!result) {
		console.error(`No rule "${listed}". The rules: ${RULES.map((rule) => rule.id).join(", ")}`);
		process.exit(2);
	}
	console.log(result.rule.rule);
	for (const deviation of result.deviations) console.log(`${where(deviation)}  ${deviation.message}`);
} else {
	const inScope = (key: string) =>
		files.length === 0 || files.some((file) => key === file || key.startsWith(`${file}#`));
	let failed = false;
	for (const result of results) {
		const found = result.deviations.filter((deviation) => inScope(deviation.key));
		if (found.length === 0) continue;
		failed = true;
		const lines = found.map((deviation) => `  ${where(deviation)}  ${deviation.message}`);
		console.error(`\n${result.rule.id}: ${result.rule.rule}\n${lines.join("\n")}`);
	}
	if (failed) {
		console.error("\nThe standard: docs/guides/conventions.md. Fix the code.");
		process.exit(1);
	}
	if (files.length === 0) console.log(`The standard holds: ${RULES.length} rules, no deviation.`);
}
