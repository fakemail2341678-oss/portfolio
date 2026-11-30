import { createFileRoute } from "@tanstack/react-router";
import { MARQUEE_NAME } from "@/features/marquee/lib/brand";
import { assertRoutePermission } from "@/features/rbac/lib/route-guard";
import { staticCrumb } from "@/lib/breadcrumbs";

/** /admin/marquee/*: Marquee, run from the admin (PLAN 12.5). Every page needs marquee:read; each may ask for more. */
export const Route = createFileRoute("/_admin/admin/marquee")({
	beforeLoad: ({ context }) => assertRoutePermission(context.session, "marquee:read"),
	staticData: { breadcrumb: staticCrumb(() => MARQUEE_NAME) },
});
