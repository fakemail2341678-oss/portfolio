import { createFileRoute } from "@tanstack/react-router";
import { staticCrumb } from "@/lib/breadcrumbs";
import { m } from "@/paraglide/messages";

/** /admin/marquee/collections/*: curated collections (marquee:read from the section; writes need marquee:curate). */
export const Route = createFileRoute("/_admin/admin/marquee/collections")({
	staticData: { breadcrumb: staticCrumb(m.marquee_admin_collections_title) },
});
