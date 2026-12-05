// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { defaultPolicyRules, parseInertHtml, trustedScriptUrl } from "@/lib/trusted-types";

const PAGE = "https://app.example";
const rules = defaultPolicyRules(["https://eu-assets.i.posthog.com"], PAGE);
/** The browser calls the default policy at a sink with the type's and the sink's names. */
const atSink = (input: string) => rules.createHTML?.(input, "TrustedHTML", "Element innerHTML");
const scriptAt = (url: string) => rules.createScriptURL?.(url, "TrustedScriptURL", "HTMLScriptElement src");

describe("the default policy (decision 0375)", () => {
	it("lets through only HTML that makes no element, and React's empty script shell", () => {
		expect(atSink("<script></script>")).toBe("<script></script>");
		const jsonLd = '{"@type":"BreadcrumbList","name":"\\u003cb\\u003e"}';
		expect(atSink(jsonLd)).toBe(jsonLd);
		expect(atSink(".ProseMirror { position: relative; }")).toBe(".ProseMirror { position: relative; }");
		expect(atSink("<img src=x onerror=alert(1)>")).toBeNull();
		expect(atSink("<script>alert(1)</script>")).toBeNull();
		expect(atSink("<p>text</p>")).toBeNull();
	});

	it("trusts a library's own named call (ProseMirror's clipboard parser), which isn't a sink", () => {
		expect(rules.createHTML?.("<p>pasted</p>")).toBe("<p>pasted</p>");
	});

	it("allows scripts from this origin and the listed hosts only", () => {
		expect(scriptAt("/assets/chunk.js")).toBe("/assets/chunk.js");
		expect(scriptAt(`${PAGE}/assets/chunk.js`)).toBe(`${PAGE}/assets/chunk.js`);
		expect(scriptAt("https://eu-assets.i.posthog.com/static/recorder.js")).toBe(
			"https://eu-assets.i.posthog.com/static/recorder.js",
		);
		expect(scriptAt("https://evil.example/x.js")).toBeNull();
		expect(scriptAt("data:text/javascript,alert(1)")).toBeNull();
		expect(scriptAt("javascript:alert(1)")).toBeNull();
	});

	it("never makes script text from a string", () => {
		expect(rules.createScript?.("alert(1)", "TrustedScript", "HTMLScriptElement text")).toBeNull();
	});
});

describe("without Trusted Types (jsdom, older browsers)", () => {
	it("returns the values unchanged", () => {
		expect(trustedScriptUrl("/engine/sf.js")).toBe("/engine/sf.js");
		const body = parseInertHtml("<p>One</p><p>Two</p>");
		expect([...body.children].map((element) => element.textContent)).toEqual(["One", "Two"]);
		expect(body.ownerDocument).not.toBe(document);
	});
});
