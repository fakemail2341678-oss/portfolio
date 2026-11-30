import { createFileRoute } from "@tanstack/react-router";
import { surpriseSearchSchema } from "@/features/marquee/search";

/**
 * /app/marquee/surprise?from=movies: "Surprise me" (PLAN Task 63). A redirect to a random
 * title from the page's good lists, so it works as a plain link; nothing to show, so
 * no component. Without a catalogue or a title it goes back to the page it came from.
 */
export const Route = createFileRoute("/_marquee/app/marquee/surprise")({
	validateSearch: surpriseSearchSchema,
	loaderDeps: ({ search }) => ({ from: search.from }),
	loader: async ({ deps }) => {
		const { surpriseRedirect } = await import("@/features/marquee/title/load");
		return surpriseRedirect(deps.from);
	},
});
