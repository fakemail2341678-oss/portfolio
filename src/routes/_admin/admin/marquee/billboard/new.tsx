import { createFileRoute } from "@tanstack/react-router";
import { MarqueeBillboardNewPage } from "@/features/marquee/admin/curation/components/billboard-form";
import { marqueePageSearch } from "@/features/marquee/admin/search";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { staticCrumb } from "@/lib/breadcrumbs";
import { titleHead } from "@/lib/crud/route";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_admin/admin/marquee/billboard/new")({
	validateSearch: marqueePageSearch,
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "marquee:curate"),
	staticData: { breadcrumb: staticCrumb(m.marquee_admin_billboard_new_title) },
	head: titleHead(m.marquee_admin_billboard_new_title),
	component: MarqueeBillboardNewPage,
});
