/**
 * pnpm learn:check [<exercise> [<step>]]
 *
 * Checks your checkout against an exercise of Sikai, the course at /dev/learn (decision 0453;
 * docs/guides/sikai.md, "Exercises"). The expected files come from the exercise's lessons and the
 * generator's templates (scripts/learn/exercise.ts), so they are always what the course shows.
 *
 * - No argument: the exercises and their steps.
 * - `<exercise>`: every step in order, stopping at the first that isn't done.
 * - `<exercise> <step>`: steps 1 to `step`.
 *
 * A step's commands (its ```check block) run once its files pass, each one to exit 0.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { type Checkout, checkStep, type Exercise } from "./learn/exercise.ts";
import { sikaiExercises } from "./learn/learn.ts";
import { migrationFiles } from "./lib/migrations.ts";

/** The most findings a step lists: the first ones say where to start. */
const SHOWN = 12;

/** Where a step's lesson is, with `pnpm dev` running. */
const lessonUrl = (lesson: string) => `http://localhost:3000/dev/learn/${lesson}`;

const checkout: Checkout = {
	read: (file) => (existsSync(file) ? readFileSync(file, "utf8") : undefined),
	migrations: () => migrationFiles(),
};

const [id, stepArg, ...extra] = process.argv.slice(2);
const exercises = sikaiExercises();

const list = (each: Exercise) =>
	`  ${each.id}  (${each.command})\n${each.steps.map((step) => `      ${step.n}. ${step.title}`).join("\n")}`;

if (!id) {
	console.log(`The exercises (pnpm learn:check <exercise> [<step>]):\n${exercises.map(list).join("\n")}`);
	process.exit(0);
}

const exercise = exercises.find((each) => each.id === id);
const last = stepArg === undefined ? exercise?.steps.length : Number(stepArg);
if (!exercise || extra.length > 0 || last === undefined || !Number.isInteger(last) || last < 1) {
	console.error(`usage: pnpm learn:check <exercise> [<step>]\n${exercises.map(list).join("\n")}`);
	process.exit(2);
}
if (last > exercise.steps.length) {
	console.error(`learn:check: ${exercise.id} has ${exercise.steps.length} steps, not ${last}`);
	process.exit(2);
}

console.log(`learn:check: ${exercise.id}, steps 1 to ${last}`);
for (const step of exercise.steps.slice(0, last)) {
	const findings = checkStep(step, checkout);
	if (findings.length === 0) {
		for (const command of step.commands) {
			console.log(`\n  step ${step.n}: running ${command}`);
			const run = spawnSync(command, { shell: true, stdio: "inherit" });
			if (run.status !== 0) findings.push({ file: command, problem: `failed (exit ${run.status ?? "killed"})` });
		}
	}
	if (findings.length === 0) {
		console.log(`  done     ${step.n}. ${step.title}`);
		continue;
	}
	console.log(`  to do    ${step.n}. ${step.title}`);
	for (const finding of findings.slice(0, SHOWN)) console.log(`             ${finding.file}: ${finding.problem}`);
	if (findings.length > SHOWN) console.log(`             and ${findings.length - SHOWN} more`);
	console.log(`\n  The step's lesson shows the expected change: ${lessonUrl(step.lesson)}`);
	process.exit(1);
}
console.log(
	last === exercise.steps.length
		? "\nEvery step is done."
		: `\nSteps 1 to ${last} are done. Next: ${lessonUrl(exercise.steps[last]?.lesson ?? "")}`,
);
