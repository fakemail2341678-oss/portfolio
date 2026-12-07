import { createFileRoute } from "@tanstack/react-router";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { __Pascal__NewPage } from "@/features/__name__/components/__name__-detail";
import { staticCrumb } from "@/lib/breadcrumbs";
import { titleHead } from "@/lib/crud/route";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_admin/admin/__name__/new")({
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "__name__:create"),
	staticData: { breadcrumb: staticCrumb(m.__snake___new_title) },
	head: titleHead(m.__snake___new_title),
	component: __Pascal__NewPage,
});
