/**
 * The browser review: every page in REVIEWED_PAGES, in en/ne × light/dark × 390/768/1280.
 * A route missing from the list fails tests/unit/pages-review.test.ts.
 */

import { E2E } from "./harness/config.ts"; // @marquee
import { auditWidths } from "./support/audit.ts";
import { RESOURCE_STATUS, signedIn, test } from "./support/fixtures.ts";
import { FIRST_LOAD_ASKS, localizedPath, pageName, queryBudget, REVIEWED_PAGES } from "./support/pages.ts";
import { resolvePath } from "./support/resolve-path.ts";
import { reviewPage } from "./support/review.ts";

const THEMES = ["light", "dark"] as const;
/** An audit run (AUDIT_WIDTHS, e2e/support/audit.ts) replaces the widths; the review's are these three. */
const WIDTHS = auditWidths([390, 768, 1280]);
const LOCALES = ["en", "ne"] as const;

for (const page of REVIEWED_PAGES) {
	const name = pageName(page);
	const asks = FIRST_LOAD_ASKS[name];
	const queries = queryBudget(name);
	test.describe(name, () => {
		if (page.as) test.use(signedIn(page.as));
		for (const theme of THEMES) {
			for (const width of WIDTHS) {
				test.describe(`${theme} ${width}`, () => {
					test.use({ colorScheme: theme, viewport: { width, height: 900 } });
					for (const locale of LOCALES) {
						test(locale, async ({ page: browserPage, harness, guard }) => {
							if (page.status) guard.allow(RESOURCE_STATUS(page.status));
							const path = await resolvePath(page, harness);
							// marquee:start
							// Marquee resolves "system" to dark (0232), so its light pass needs the explicit choice.
							if (theme === "light" && page.route.startsWith("/app/marquee")) {
								await browserPage.context().addCookies([{ name: "theme", value: "light", url: E2E.baseURL }]);
							}
							// marquee:end
							await reviewPage(browserPage, localizedPath(path, locale), {
								...(page.status ? { status: page.status } : {}),
								...(page.live ? { live: true } : {}),
								...(asks ? { asks } : {}),
								...(queries === undefined ? {} : { queries }),
							});
						});
					}
				});
			}
		}
	});
}
