import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Chaal speaks as Chaal (decision 0489): a message names Lichess only where the visitor must
 * know which outside service they deal with. These are the keys of the keep-list the owner
 * approved at Task 60 (docs/PLAN.md, "Task 60: the keep-list"); any other message that names
 * Lichess fails here. A new key joins this list only by a decision.
 */
const KEEP_LIST: Record<string, string> = {
	// Row 1: the next page is lichess.org's sign-in, so the visitor knows which site to check.
	chaal_connect_where: "under every Connect button",
	// Row 2: where the visitor sees and ends what is connected.
	chaal_settings_connection_description: "settings, the connection section",
	// Row 3: the About page's disclosure (the credit, not affiliated, what connecting shares, fair play).
	chaal_about_lichess_body: "about: where the games come from",
	chaal_about_lichess_api: "about: the link to the API",
	chaal_about_not_affiliated: "about: not affiliated",
	chaal_about_fair_play: "about: why the engine turns off",
	chaal_about_account_body: "about: what connecting shares",
	chaal_about_account_token: "about: where the token lives",
	// Row 5: names the environment variable LICHESS_APP_TOKEN, which keeps its name.
	chaal_lab_app_token: "the admin lab's app-token field",
	// Row 6: never shown; they let the owner find the pages by typing "lichess".
	admin_keywords_chaal_lab: "admin search keywords",
	admin_keywords_chaal_connections: "admin search keywords",
};

const root = path.resolve(import.meta.dirname, "../..");
const load = (locale: string) =>
	JSON.parse(readFileSync(path.join(root, "messages", `${locale}.json`), "utf8")) as Record<string, string>;

/** "Lichess" in Latin letters or in Devanagari (लिचेस). */
const NAMES_LICHESS = /lichess|लिचेस/i;

describe("Chaal speaks as Chaal", () => {
	for (const locale of ["en", "ne"]) {
		it(`no ${locale} message names Lichess outside the keep-list`, () => {
			const messages = load(locale);
			const naming = Object.entries(messages)
				.filter(([key, value]) => key !== "$schema" && NAMES_LICHESS.test(value))
				.map(([key]) => key);
			expect(naming.filter((key) => !(key in KEEP_LIST))).toEqual([]);
		});
	}

	it("every key on the keep-list still exists", () => {
		const messages = load("en");
		expect(Object.keys(KEEP_LIST).filter((key) => !(key in messages))).toEqual([]);
	});
});
