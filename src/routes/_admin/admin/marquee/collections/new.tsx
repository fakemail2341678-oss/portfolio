import { createFileRoute } from "@tanstack/react-router";
import { MarqueeCollectionNewPage } from "@/features/marquee/admin/curation/components/collection-form";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { staticCrumb } from "@/lib/breadcrumbs";
import { titleHead } from "@/lib/crud/route";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_admin/admin/marquee/collections/new")({
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "marquee:curate"),
	staticData: { breadcrumb: staticCrumb(m.marquee_admin_collection_new_title) },
	head: titleHead(m.marquee_admin_collection_new_title),
	component: MarqueeCollectionNewPage,
});
