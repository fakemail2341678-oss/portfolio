import { DomUtils, ElementType, parseDocument } from "htmlparser2";
import type { SafeHtml } from "@/lib/safe-html";

/**
 * Sanitized rich text as Markdown (CommonMark with GFM's strikethrough), for Notes'
 * export (Task 55, decision 0481). It reads only what `sanitizeRichText` lets through
 * (the editor's StarterKit with h2/h3, links and mentions); anything else keeps its text.
 * Underline has no Markdown form and stays as `<u>`, which CommonMark passes through.
 * Text is escaped, so a `*` or a leading `#` typed in a note stays text.
 */
type Node = ReturnType<typeof parseDocument>["children"][number];
type Element = Extract<Node, { attribs: Record<string, string> }>;

const isElement = (node: Node): node is Element => node.type === ElementType.Tag;

/** Inline characters Markdown would read as syntax, and an entity-looking `&`. */
const escapeInline = (text: string) => text.replace(/[\\`*_[\]<>~|]/g, "\\$&").replace(/&(?=#?\w+;)/g, "\\&");

/** A line that would start a heading, quote, list, rule or setext underline. */
const escapeLineStart = (line: string) =>
	line.replace(/^(\s*)([#>+\-=])/, "$1\\$2").replace(/^(\s*\d+)([.)])/, "$1\\$2");

/** `marker` around `text`, with its outer spaces moved outside (`** a**` isn't bold). */
const wrap = (marker: string, text: string) => {
	const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
	const [, before = "", inner = "", after = ""] = match ?? [];
	return inner ? `${before}${marker}${inner}${marker}${after}` : text;
};

/** A run of backticks longer than any in `text`. */
const fenceFor = (text: string, least: number) =>
	"`".repeat(Math.max(least, ...[...text.matchAll(/`+/g)].map((run) => run[0].length + 1)));

const codeSpan = (text: string) => {
	if (!text) return "";
	const fence = fenceFor(text, 1);
	const pad = /^`|`$/.test(text) || (text.startsWith(" ") && text.endsWith(" ") && text.trim()) ? " " : "";
	return `${fence}${pad}${text}${pad}${fence}`;
};

const link = (text: string, href: string) => {
	if (!href) return text;
	const target = /[\s()<>]/.test(href) ? `<${href.replace(/[<>]/g, encodeURIComponent)}>` : href;
	return `[${text || escapeInline(href)}](${target})`;
};

const inline = (nodes: ReadonlyArray<Node>): string => nodes.map(inlineNode).join("");

function inlineNode(node: Node): string {
	if (node.type === ElementType.Text) return escapeInline(node.data.replace(/[ \t\r\n]+/g, " "));
	if (!isElement(node)) return "";
	switch (node.name) {
		case "strong":
			return wrap("**", inline(node.children));
		case "em":
			return wrap("*", inline(node.children));
		case "s":
			return wrap("~~", inline(node.children));
		case "u": {
			const text = inline(node.children);
			return text.trim() ? `<u>${text}</u>` : text;
		}
		case "code":
			return codeSpan(DomUtils.textContent(node));
		case "br":
			return "\\\n";
		case "a":
			return link(inline(node.children), node.attribs.href ?? "");
		default:
			return inline(node.children);
	}
}

const BLOCKS = new Set(["p", "h2", "h3", "ul", "ol", "li", "blockquote", "pre", "hr"]);
const isBlock = (node: Node) => isElement(node) && BLOCKS.has(node.name);
const isList = (node: Node) => isElement(node) && (node.name === "ul" || node.name === "ol");

/** A paragraph's text: trimmed, each line safe at its start, nothing when empty. */
const paragraph = (nodes: ReadonlyArray<Node>) =>
	inline(nodes)
		.trim()
		.replace(/\\\n$/, "")
		.split("\n")
		.map((line) => escapeLineStart(line.trimStart()))
		.join("\n");

/** Every line after the first indented by `width`; blank lines stay blank. */
const indent = (text: string, width: number) =>
	text
		.split("\n")
		.map((line, index) => (index === 0 || !line ? line : `${" ".repeat(width)}${line}`))
		.join("\n");

function listItems(list: Element): string {
	const ordered = list.name === "ol";
	let number = ordered ? Number.parseInt(list.attribs.start ?? "1", 10) || 1 : 1;
	return list.children
		.filter(isElement)
		.map((item) => {
			const marker = ordered ? `${number++}.` : "-";
			const parts = blockParts(item.children);
			// A nested list follows its paragraph on the next line (a tight list); paragraphs need a blank line.
			const body = parts.map((part, index) => (index > 0 && !part.list ? `\n${part.text}` : part.text)).join("\n");
			return `${marker} ${indent(body, marker.length + 1)}`.trimEnd();
		})
		.join("\n");
}

function block(node: Element): string {
	switch (node.name) {
		case "h2":
		case "h3": {
			const text = inline(node.children).replace(/\\\n/g, " ").replace(/\s+/g, " ").trim();
			return text ? `${node.name === "h2" ? "##" : "###"} ${text}` : "";
		}
		case "ul":
		case "ol":
			return listItems(node);
		case "blockquote":
			return blocks(node.children)
				.split("\n")
				.map((line) => (line ? `> ${line}` : ">"))
				.join("\n");
		case "pre": {
			const text = DomUtils.textContent(node).replace(/\n$/, "");
			const fence = fenceFor(text, 3);
			return `${fence}\n${text}\n${fence}`;
		}
		case "hr":
			return "---";
		default:
			return paragraph(node.children);
	}
}

/** The blocks of `nodes`, inline runs between them read as paragraphs, empty ones left out. */
function blockParts(nodes: ReadonlyArray<Node>): Array<{ text: string; list: boolean }> {
	const parts: Array<{ text: string; list: boolean }> = [];
	let run: Node[] = [];
	const flush = () => {
		const text = paragraph(run);
		if (text) parts.push({ text, list: false });
		run = [];
	};
	for (const node of nodes) {
		if (!isBlock(node) || !isElement(node)) {
			run.push(node);
			continue;
		}
		flush();
		const text = block(node);
		if (text) parts.push({ text, list: isList(node) });
	}
	flush();
	return parts;
}

const blocks = (nodes: ReadonlyArray<Node>) =>
	blockParts(nodes)
		.map((part) => part.text)
		.join("\n\n");

/** Sanitized rich text (`sanitizeRichText`'s output) as Markdown; "" for an empty body. */
export const richTextToMarkdown = (html: SafeHtml): string => blocks(parseDocument(html).children).trim();
