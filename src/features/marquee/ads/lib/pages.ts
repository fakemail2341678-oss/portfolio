/**
 * Marquee's pages that show ads (decision 0301): the ones a visitor browses, in both
 * languages. Not where they watch or sign in:
 * - the player and a watch party (a popunder or a vignette over a film is the worst place);
 * - signing in and up, the account and the profiles (forms).
 * A kids' profile sees none anywhere (`useMarqueeAds`).
 *
 * Plain data with no import: the CSP middleware and the browser read the same rule.
 */
const MARQUEE = /^\/app\/marquee(?:\/|$)/;
const NO_ADS = /^\/app\/marquee\/(?:watch|party|sign-in|sign-up|account|profiles)(?:\/|$)/;

/** Whether ads may show at `pathname` (`/ne/app/marquee/search` and `/app/marquee/search` alike). */
export const isMarqueeAdPath = (pathname: string): boolean => {
	const path = pathname.replace(/^\/ne(?=\/|$)/, "") || "/";
	return MARQUEE.test(path) && !NO_ADS.test(path);
};
