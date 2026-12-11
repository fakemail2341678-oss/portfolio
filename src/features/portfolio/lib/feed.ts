import { clientEnv } from "@/lib/env/client";
import { localizedUrl } from "@/lib/seo";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { JOURNAL_FEED_PATH } from "../constants";

/**
 * The journal page's link to its Atom feed in the page's language (decision 0497), for the
 * head's `links`: feed readers and browsers find the feed from the page's address.
 */
export const journalFeedLink = () => ({
	rel: "alternate",
	type: "application/atom+xml",
	title: `${m.portfolio_journal_title()} · ${clientEnv.VITE_APP_TITLE}`,
	href: localizedUrl(JOURNAL_FEED_PATH, getLocale()),
});
