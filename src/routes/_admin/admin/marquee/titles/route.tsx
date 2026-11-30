import { createFileRoute } from "@tanstack/react-router";
import { staticCrumb } from "@/lib/breadcrumbs";
import { m } from "@/paraglide/messages";

/** /admin/marquee/titles/*: the takedown list (marquee:read from the section; writes need marquee:moderate). */
export const Route = createFileRoute("/_admin/admin/marquee/titles")({
	staticData: { breadcrumb: staticCrumb(m.marquee_admin_takedowns_title) },
});
