/**
 * Syntax highlighting for the Learn course's code, done once when the data is built (decision
 * 0447). Shiki reads the code with the editors' grammars and gives each line its tokens; the page
 * gets `[kind, text]` pairs and renders them as spans with a class per kind, so no highlighter and
 * no HTML string reaches the browser.
 *
 * The theme here is not a look: each scope maps to a sentinel colour that stands for one kind, and
 * the kinds' colours are the page's (`TOKEN_CLASSES` in the feature).
 */
import type { ThemeRegistrationRaw } from "shiki/core";
import { createHighlighterCoreSync } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import json from "shiki/langs/json.mjs";
import shellscript from "shiki/langs/shellscript.mjs";
import sql from "shiki/langs/sql.mjs";
import tsx from "shiki/langs/tsx.mjs";
import typescript from "shiki/langs/typescript.mjs";

/** The kinds a token can have, by index: `[kind, text]` names one of these. */
export const TOKEN_KINDS = [
	"plain",
	"keyword",
	"string",
	"comment",
	"constant",
	"function",
	"type",
	"property",
	"punctuation",
] as const;

/** One token of a line: its kind (an index of TOKEN_KINDS) and its text. */
export type Token = [kind: number, text: string];

/** The scopes of each kind; the more specific scope wins, as in an editor's theme. */
const SCOPES: Record<Exclude<(typeof TOKEN_KINDS)[number], "plain">, string[]> = {
	keyword: [
		"keyword",
		"storage",
		"storage.type",
		"storage.modifier",
		"keyword.control",
		// Word operators (`typeof`, `new`, `in`, `keyof`) read as keywords, not as `=` or `+`.
		"keyword.operator.expression",
		"keyword.operator.new",
		"variable.language",
		"markup.heading",
	],
	string: ["string", "string.template", "punctuation.definition.string", "markup.inline.raw"],
	comment: ["comment", "punctuation.definition.comment", "string.comment"],
	constant: [
		"constant",
		"constant.numeric",
		"constant.language",
		"support.constant",
		"constant.character.escape",
		"variable.other.constant",
	],
	function: ["entity.name.function", "support.function", "meta.function-call entity.name.function"],
	type: [
		"entity.name.type",
		"entity.name.class",
		"entity.other.inherited-class",
		"support.type",
		"support.class",
		"entity.name.tag",
		"support.class.component",
		"entity.name.type.module",
	],
	property: [
		"variable.other.property",
		"variable.other.object.property",
		"meta.object-literal.key",
		"support.type.property-name",
		"entity.other.attribute-name",
		"support.variable.property",
	],
	punctuation: [
		"punctuation",
		"keyword.operator",
		"meta.brace",
		"punctuation.definition.template-expression",
		"storage.type.function.arrow",
	],
};

/** A colour per kind: `#0000<index>`, read back into the kind. */
const sentinel = (index: number) => `#0000${index.toString(16).padStart(2, "0")}`;

const THEME: ThemeRegistrationRaw = {
	name: "learn-kinds",
	type: "light",
	settings: [
		{ settings: { foreground: sentinel(0), background: "#ffffff" } },
		...TOKEN_KINDS.slice(1).map((kind, offset) => ({
			scope: SCOPES[kind as keyof typeof SCOPES],
			settings: { foreground: sentinel(offset + 1) },
		})),
	],
};

/** The languages it reads, by the name a fence or a file's extension gives. */
const LANGS: Record<string, string> = {
	ts: "typescript",
	typescript: "typescript",
	tsx: "tsx",
	bash: "shellscript",
	sh: "shellscript",
	shell: "shellscript",
	sql: "sql",
	json: "json",
};

let highlighter: ReturnType<typeof createHighlighterCoreSync> | undefined;
const shiki = () => {
	highlighter ??= createHighlighterCoreSync({
		themes: [THEME],
		langs: [typescript, tsx, shellscript, sql, json],
		engine: createJavaScriptRegexEngine(),
	});
	return highlighter;
};

const kindOf = (color: string | undefined) => {
	const index = color ? Number.parseInt(color.slice(1), 16) : 0;
	return index > 0 && index < TOKEN_KINDS.length ? index : 0;
};

/**
 * The code's lines, each a list of tokens, neighbours of one kind joined. A language it doesn't
 * read gives each line as one plain token.
 */
export function highlight(code: string, lang: string): Token[][] {
	const source = code.replace(/\r\n/g, "\n");
	const grammar = LANGS[lang];
	if (!grammar) return source.split("\n").map((line) => (line ? [[0, line]] : []));
	const { tokens } = shiki().codeToTokens(source, { lang: grammar, theme: THEME.name ?? "" });
	return tokens.map((line) => {
		const out: Token[] = [];
		for (const token of line) {
			// Whitespace takes its neighbour's kind, so a line is fewer spans.
			const kind = token.content.trim() ? kindOf(token.color) : (out.at(-1)?.[0] ?? 0);
			const last = out.at(-1);
			if (last && last[0] === kind) last[1] += token.content;
			else out.push([kind, token.content]);
		}
		return out;
	});
}
