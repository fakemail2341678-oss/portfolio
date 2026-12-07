import { createFileRoute } from "@tanstack/react-router";
import { ChaalLabPage } from "@/features/chaal/admin/lab/components/lab-page";
import { chaalLabSearch } from "@/features/chaal/admin/search";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { staticCrumb } from "@/lib/breadcrumbs";
import { titleHead } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /admin/chaal/lab: connect Lichess, see the account and scopes, time the event stream (chaal:configure, Task 71). */
export const Route = createFileRoute("/_admin/admin/chaal/lab")({
	validateSearch: chaalLabSearch,
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "chaal:configure"),
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const [{ chaalLabQueryOptions }, { chaalConnectionQueryOptions, chaalStatusQueryOptions }] = await Promise.all([
			import("@/features/chaal/admin/queries"),
			import("@/features/chaal/queries"),
		]);
		await Promise.all([
			ensureQuery(context.queryClient, chaalLabQueryOptions()),
			// An admin blocked from Chaal is refused their own connection: the lab says so in its place.
			ensureQuery(context.queryClient, chaalConnectionQueryOptions()).catch(() => undefined),
			ensureQuery(context.queryClient, chaalStatusQueryOptions()),
		]);
	},
	staticData: { breadcrumb: staticCrumb(m.chaal_lab_title) },
	head: titleHead(m.chaal_lab_title),
	component: ChaalLabPage,
});
