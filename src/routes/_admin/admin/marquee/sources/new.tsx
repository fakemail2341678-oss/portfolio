import { createFileRoute } from "@tanstack/react-router";
import { MarqueeSourceNewPage } from "@/features/marquee/admin/sources/components/source-form";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { staticCrumb } from "@/lib/breadcrumbs";
import { titleHead } from "@/lib/crud/route";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_admin/admin/marquee/sources/new")({
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "marquee:configure"),
	staticData: { breadcrumb: staticCrumb(m.marquee_admin_source_new_title) },
	head: titleHead(m.marquee_admin_source_new_title),
	component: MarqueeSourceNewPage,
});
