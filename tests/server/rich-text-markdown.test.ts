import { describe, expect, it } from "vitest";
import { richTextToMarkdown } from "@/server/rich-text/markdown";
import { sanitizeRichText } from "@/server/rich-text/sanitize";

/** Notes' Markdown export (Task 55, decision 0481): every tag the editor makes, and text that stays text. */
const md = (html: string) => richTextToMarkdown(sanitizeRichText(html));

describe("richTextToMarkdown", () => {
	it("writes paragraphs, headings and inline marks", () => {
		expect(
			md(
				"<h2>Plan</h2><p>Pack <strong>boots</strong>, <em>socks</em>, <s>tent</s> and <u>rope</u>.</p><h3>Day 1</h3><p>Walk</p>",
			),
		).toBe("## Plan\n\nPack **boots**, *socks*, ~~tent~~ and <u>rope</u>.\n\n### Day 1\n\nWalk");
	});

	it("keeps spaces outside the marks and leaves empty marks and paragraphs out", () => {
		expect(md("<p>a<strong> b </strong>c<em></em></p><p></p><p>d</p>")).toBe("a **b** c\n\nd");
	});

	it("writes line breaks, links and mentions", () => {
		expect(md('<p>one<br>two <a href="https://example.com/a">site</a></p>')).toBe(
			"one\\\ntwo [site](https://example.com/a)",
		);
		expect(md('<p><a href="https://example.com/a_(b)">x</a></p>')).toBe("[x](<https://example.com/a_(b)>)");
		expect(md('<p><a href="javascript:alert(1)">x</a></p>')).toBe("x");
		const mention =
			'<span data-type="mention" data-id="0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b" data-label="Asha">@Asha</span>';
		expect(md(`<p>Ask ${mention}</p>`)).toBe("Ask @Asha");
	});

	it("writes code spans and blocks with a fence longer than any backtick inside", () => {
		expect(md("<p>Run <code>pnpm dev</code> or <code>a`b</code></p>")).toBe("Run `pnpm dev` or ``a`b``");
		expect(md("<pre><code>const a = 1;\n```\n</code></pre>")).toBe("````\nconst a = 1;\n```\n````");
		expect(md("<pre><code>x *not* bold</code></pre>")).toBe("```\nx *not* bold\n```");
	});

	it("writes lists, nested lists, a start number, quotes and rules", () => {
		expect(md("<ul><li><p>one</p></li><li><p>two</p><ul><li><p>deep</p></li></ul></li></ul>")).toBe(
			"- one\n- two\n  - deep",
		);
		expect(md('<ol start="3"><li><p>c</p></li><li><p>d</p><p>more</p></li></ol>')).toBe("3. c\n4. d\n\n   more");
		expect(md("<blockquote><p>said</p><p>twice</p></blockquote><hr><p>end</p>")).toBe(
			"> said\n>\n> twice\n\n---\n\nend",
		);
	});

	it("escapes text that Markdown would read as syntax", () => {
		expect(md("<p># not a heading</p><p>- not a list</p><p>1. nor this</p>")).toBe(
			"\\# not a heading\n\n\\- not a list\n\n1\\. nor this",
		);
		expect(md("<p>a*b*_c_ [x](y) &lt;b&gt; &amp;amp; ~~s~~</p>")).toBe(
			"a\\*b\\*\\_c\\_ \\[x\\](y) \\<b\\> \\&amp; \\~\\~s\\~\\~",
		);
	});

	it("keeps Devanagari and returns nothing for an empty body", () => {
		expect(md("<p>नमस्ते <strong>संसार</strong></p>")).toBe("नमस्ते **संसार**");
		expect(md("")).toBe("");
	});
});
