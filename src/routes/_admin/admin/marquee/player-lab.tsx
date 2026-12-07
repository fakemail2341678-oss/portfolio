import { createFileRoute } from "@tanstack/react-router";
import { PlayerLabPage } from "@/features/marquee/admin/player-lab/components/player-lab-page";
import { playerLabSearch } from "@/features/marquee/admin/search";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { staticCrumb } from "@/lib/breadcrumbs";
import { titleHead } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /admin/marquee/player-lab: tries each source and logs its messages (marquee:configure). */
export const Route = createFileRoute("/_admin/admin/marquee/player-lab")({
	validateSearch: playerLabSearch,
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "marquee:configure"),
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeLabSourcesQueryOptions } = await import("@/features/marquee/admin/queries");
		await ensureQuery(context.queryClient, marqueeLabSourcesQueryOptions());
	},
	staticData: { breadcrumb: staticCrumb(m.marquee_lab_title) },
	head: titleHead(m.marquee_lab_title),
	component: PlayerLabPage,
});
