import { createFileRoute } from "@tanstack/react-router";
import { MarqueeSettingsPage } from "@/features/marquee/admin/settings/components/settings-page";
import { staticCrumb } from "@/lib/breadcrumbs";
import { titleHead } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /admin/marquee/settings: the kill switch, region, kids' cap, languages, banner and purge (PLAN Task 65). */
export const Route = createFileRoute("/_admin/admin/marquee/settings")({
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { marqueeSettingsQueryOptions } = await import("@/features/marquee/admin/queries");
		await ensureQuery(context.queryClient, marqueeSettingsQueryOptions());
	},
	staticData: { breadcrumb: staticCrumb(m.marquee_admin_settings_title) },
	head: titleHead(m.marquee_admin_settings_title),
	component: MarqueeSettingsPage,
});
