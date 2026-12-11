import { createFileRoute } from "@tanstack/react-router";
import { indexNowKeyResponse } from "@/server/seo/indexnow";

/** /indexnow.txt: IndexNow's key, or a 404 without one (src/server/seo/indexnow.ts, decision 0498). */
export const Route = createFileRoute("/indexnow.txt")({
	server: {
		handlers: {
			GET: ({ request }) => indexNowKeyResponse(request),
		},
	},
});
