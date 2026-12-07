import { createFileRoute } from "@tanstack/react-router";
import { MarqueeTakedownNewPage } from "@/features/marquee/admin/titles/components/takedown-form";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { staticCrumb } from "@/lib/breadcrumbs";
import { titleHead } from "@/lib/crud/route";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_admin/admin/marquee/titles/new")({
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "marquee:moderate"),
	staticData: { breadcrumb: staticCrumb(m.marquee_admin_takedown_new_title) },
	head: titleHead(m.marquee_admin_takedown_new_title),
	component: MarqueeTakedownNewPage,
});
