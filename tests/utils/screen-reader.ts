/**
 * The screen reader suite's listener (G44, decision 0411): Guidepup's virtual screen reader over
 * a jsdom page. It hears what a reader would on a focus change or a live region's change, and
 * reads the page in order as a reader's "next" does. Each phrase is the reader's own:
 * "button, Cancel", "polite: Plan moved to Doing", "end of dialog, …".
 */
import { virtual } from "@guidepup/virtual-screen-reader";
import { afterEach } from "vitest";
import { overwriteGetLocale } from "@/paraglide/runtime";

/** What a test hears: the phrases since it last asked, and the page read through. */
export type Listener = {
	/** The phrases spoken since the last call (or since listening began), in order. */
	said: () => Promise<string[]>;
	/** Reads the whole document from its top, as a reader's "next" does (an open modal is the whole document), and returns what it said. */
	readAll: () => Promise<string[]>;
};

let listening = false;

afterEach(async () => {
	if (!listening) return;
	listening = false;
	await virtual.stop();
});

/** Starts the reader over the document; the suite's `afterEach` stops it. Call it after the first render. */
export async function listen(): Promise<Listener> {
	await virtual.start({ container: document.body });
	listening = true;
	let mark = 0;
	const toEnd = async () => {
		// A page longer than this is a reader stuck in a loop, not a page.
		for (let step = 0; step < 400; step++) {
			await virtual.next();
			if ((await virtual.lastSpokenPhrase()) === "end of document") return;
		}
	};
	const said = async () => {
		const log = await virtual.spokenPhraseLog();
		const fresh = log.slice(mark);
		mark = log.length;
		return fresh;
	};
	return {
		said,
		readAll: async () => {
			// To the end from wherever the reader is, then once round from the top (next wraps).
			await toEnd();
			await said();
			await toEnd();
			return said();
		},
	};
}

/** The live regions' phrases ("polite: …", "assertive: …") among what was said, without their politeness. */
export const announced = (phrases: string[]) =>
	phrases.filter((phrase) => /^(polite|assertive): /.test(phrase)).map((phrase) => phrase.replace(/^\w+: /, ""));

/** A text as the reader says it: every run of white space, the no-break space in money too, one space. */
export const spoken = (text: string) => text.replace(/\s+/g, " ");

/** Both locales, for `describe.each`: each sets the messages' locale before its tests. */
export const LOCALES = ["en", "ne"] as const;

/** Sets the locale every `m.key()` call reads (Paraglide's runtime), for a locale's tests. */
export function inLocale(locale: (typeof LOCALES)[number]) {
	overwriteGetLocale(() => locale);
}
