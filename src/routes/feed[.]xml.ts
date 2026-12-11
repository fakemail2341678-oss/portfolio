import { createFileRoute } from "@tanstack/react-router";
import { db } from "@/server/db/client";
import { feedLocale, journalFeed, journalFeedPaths } from "@/server/portfolio/feed";
import { textResponse } from "@/server/seo/response";

/** /feed.xml and /ne/feed.xml: the journal's Atom feed in that language (src/server/portfolio/feed.ts). */
export const Route = createFileRoute("/feed.xml")({
	server: {
		handlers: {
			GET: async ({ request }) =>
				textResponse(request, journalFeedPaths(), "application/atom+xml", () =>
					journalFeed(db, feedLocale(new URL(request.url).pathname)),
				),
		},
	},
});
