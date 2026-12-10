/**
 * Quizzes in Sikai's lessons (decision 0452). A quiz is a fenced block named `quiz` with an id, in
 * a lesson's section: the question (one paragraph), then its choices, then a blank line and why
 * the answer is right, which the page shows once the learner has answered.
 *
 *     ```quiz guard-order
 *     Which runs first in a protected server function?
 *     - [ ] `withServices`
 *     - [x] `requirePermission`
 *
 *     A refused call builds nothing: the guard refuses before the services are opened.
 *     ```
 *
 * "Click the line" asks about real code instead: the code as a lesson's `<!-- code: … -->` line
 * takes it, and the answer's line anchored as a note is (`text` or /pattern/), so an answer whose
 * line changed, went, or now matches several lines fails the build, as a drifted note does:
 *
 *     ```quiz who-validates
 *     Click the line that checks the input.
 *     <!-- code: src/functions/test-crud.ts#create -->
 *     answer: `.validator(`
 *
 *     Why it is that line.
 *     ```
 *
 * The page gets the question and the choices (or the code), never the answer: that is the quiz's
 * key, which only the server reads (`src/server/sikai/service.ts`) to check an answer.
 */
import { createHash } from "node:crypto";
import { type Block, type Inline, parseInline, parseMarkdown, type Quiz } from "./markdown.ts";
import { matchingLines, parseAnchor, WORDY } from "./notes.ts";

/** What only the server knows of a quiz: its answer, the answers it takes, why, and its version. */
export type QuizKey = {
	/** The lesson's slug. */
	lesson: string;
	/** The quiz's id, unique in its lesson. */
	id: string;
	/**
	 * Changes when the question, the choices, the code or the answer change (not the explanation):
	 * an answer saved to another version is not shown, and the learner answers again.
	 */
	version: string;
	/** The right choice, or the right line of the code, counted from 0. */
	answer: number;
	/** The answers it takes: every choice, or every line with a letter or a digit. */
	valid: number[];
	/** Why the answer is right: shown once the learner has answered. */
	why: Block[];
};

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CHOICE = /^- \[( |x)\] (.+)$/;
const CODE = /^<!--\s*code:\s*(\S+)\s*-->$/;
const ANSWER = /^answer:\s*(.+?)\s*$/;

/** A short hash of what makes a quiz the quiz it is. */
const versionOf = (parts: ReadonlyArray<unknown>) =>
	createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 16);

/** The question, the choices or the code and its answer, and the explanation, as written. */
type Written = {
	question: string;
	choices: { text: string; right: boolean }[];
	code?: string;
	answer?: string;
	why: string[];
};

/** A quiz's text cut into its parts. Throws when it isn't in the quiz's shape. */
function readWritten(body: ReadonlyArray<string>, where: string): Written {
	const question: string[] = [];
	const written: Written = { question: "", choices: [], why: [] };
	let at = 0;
	for (; at < body.length; at++) {
		const line = (body[at] ?? "").trim();
		if (CHOICE.test(line) || CODE.test(line)) break;
		if (!line) throw new Error(`${where}: a blank line in the question (one paragraph, then the choices or the code)`);
		question.push(line);
	}
	if (question.length === 0) throw new Error(`${where}: no question`);
	written.question = question.join(" ");
	for (; at < body.length; at++) {
		const line = (body[at] ?? "").trim();
		if (!line) break;
		const choice = CHOICE.exec(line);
		const code = CODE.exec(line);
		const answer = ANSWER.exec(line);
		if (choice) written.choices.push({ text: choice[2] ?? "", right: choice[1] === "x" });
		else if (code && written.code === undefined) written.code = code[1];
		else if (answer && written.answer === undefined) written.answer = answer[1];
		else
			throw new Error(
				`${where}: "${line}" is not a choice (- [ ] or - [x]), the code (<!-- code: … -->) or its answer (answer: …)`,
			);
	}
	written.why = body.slice(at);
	return written;
}

/**
 * The quizzes of one lesson, for parseMarkdown: each fenced block read into what the page shows,
 * its key pushed to `keys`. `include` takes a line quiz's code, without its notes (they would give
 * the answer away). Throws on a quiz out of shape, two quizzes with one id, and an answer that drifted.
 */
export function quizzer(lesson: string, include: (target: string) => Block, keys: QuizKey[]): Quiz {
	const ids = new Set<string>();
	return (info, body) => {
		const id = info.trim();
		if (!ID.test(id)) throw new Error(`a quiz needs an id after \`\`\`quiz (words joined by dashes), not "${id}"`);
		if (ids.has(id)) throw new Error(`two quizzes named ${id}`);
		ids.add(id);
		const where = `quiz ${id}`;
		const written = readWritten(body, where);
		const noCode = (): Block => {
			throw new Error(`${where}: a code directive in the explanation (show code in the lesson, or ask about it)`);
		};
		const why = parseMarkdown(written.why.join("\n"), noCode);
		if (why.length === 0) throw new Error(`${where}: no explanation after a blank line (shown once answered)`);
		if (why.some((block) => block.kind === "heading")) throw new Error(`${where}: a heading in the explanation`);
		const question: Inline[] = parseInline(written.question);
		if (written.code !== undefined) {
			if (written.choices.length > 0) throw new Error(`${where}: choices and code; a quiz asks one or the other`);
			if (written.answer === undefined) throw new Error(`${where}: no "answer:" line after the code`);
			const anchor = parseAnchor(written.answer);
			if (!anchor) throw new Error(`${where}: answer ${written.answer} is not \`text\` or /pattern/`);
			const code = include(written.code);
			if (code.kind !== "code") throw new Error(`${where}: ${written.code} is not code`);
			const lines = code.code.split("\n");
			const found = matchingLines(anchor, lines);
			const start = code.start ?? 1;
			if (found.length !== 1)
				throw new Error(
					found.length === 0
						? `${where}: ${anchor.source} matches no line of ${written.code}`
						: `${where}: ${anchor.source} matches lines ${found.map((index) => index + start).join(", ")} of ${written.code}; make it match one`,
				);
			const answer = found[0] ?? 0;
			const pick = lines.flatMap((line, index) => (WORDY.test(line) ? [index] : []));
			if (!pick.includes(answer))
				throw new Error(`${where}: ${anchor.source} is line ${answer + start}, which has no letter or digit to pick`);
			keys.push({
				lesson,
				id,
				version: versionOf([written.question, written.code, code.code, answer]),
				answer,
				valid: pick,
				why,
			});
			return { kind: "quiz", id, ask: "line", question, code, pick };
		}
		if (written.answer !== undefined) throw new Error(`${where}: "answer:" is for code; mark the right choice - [x]`);
		if (written.choices.length < 2) throw new Error(`${where}: a quiz needs two choices or more`);
		const rights = written.choices.flatMap((choice, index) => (choice.right ? [index] : []));
		if (rights.length !== 1) throw new Error(`${where}: ${rights.length} choices marked - [x]; mark one`);
		const answer = rights[0] ?? 0;
		keys.push({
			lesson,
			id,
			version: versionOf([written.question, written.choices.map((choice) => choice.text), answer]),
			answer,
			valid: written.choices.map((_, index) => index),
			why,
		});
		return { kind: "quiz", id, ask: "choice", question, choices: written.choices.map((c) => parseInline(c.text)) };
	};
}
