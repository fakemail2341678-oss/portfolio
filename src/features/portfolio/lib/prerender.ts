/**
 * Speculation Rules for the portfolio (decision 0382): Chromium prerenders the page in the other
 * language while the visitor reaches for the language switch, so the switch, a full document load
 * (`LanguageSwitcher`), shows at once. Only those links: every other link here is the router's,
 * which changes the page without loading a document (a prerendered one would be thrown away) and
 * already preloads the next page's code and data on intent (`defaultPreload: "intent"`).
 *
 * The element around a switch says when, in `data-prerender`: `hover` in the header (desktop,
 * Chromium's "moderate": a 200 ms hover) and `press` in the phone menu ("conservative": on touch;
 * "moderate" on a phone prerenders links as they come into view, so every opened menu would).
 * The router gives the script the request's nonce, as it does every head script, and its JSON
 * has no "<", which the Trusted Types default policy lets through when React writes it.
 */
export type PrerenderTrigger = "hover" | "press";

const EAGERNESS: Record<PrerenderTrigger, "moderate" | "conservative"> = {
	hover: "moderate",
	press: "conservative",
};

/** The other language's link inside an element marked `data-prerender={trigger}`. */
const languageLink = (trigger: PrerenderTrigger) => `[data-prerender=${trigger}] a[hreflang]:not([aria-current])`;

/** The `_site` layout's head script: prerender the other language on the triggers above. */
export const portfolioSpeculationRules = () => ({
	type: "speculationrules",
	children: JSON.stringify({
		prerender: (Object.keys(EAGERNESS) as PrerenderTrigger[]).map((trigger) => ({
			where: { selector_matches: languageLink(trigger) },
			eagerness: EAGERNESS[trigger],
		})),
	}),
});
