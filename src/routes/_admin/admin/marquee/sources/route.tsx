import { createFileRoute } from "@tanstack/react-router";
import { staticCrumb } from "@/lib/breadcrumbs";
import { m } from "@/paraglide/messages";

/** /admin/marquee/sources/*: the playback sources (marquee:read from the section; writes need marquee:configure). */
export const Route = createFileRoute("/_admin/admin/marquee/sources")({
	staticData: { breadcrumb: staticCrumb(m.marquee_admin_sources_title) },
});
