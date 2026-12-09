import { createFileRoute } from "@tanstack/react-router";
import { assertRouteAnyPermission } from "@/features/rbac/lib/route-guard";
import { __Pascal__EditPage } from "@/features/__name__/components/__name__-detail";
import { loaderTitleCrumb } from "@/lib/breadcrumbs";
import { loadEditableOr403, titleHead } from "@/lib/crud/route";
import { idSchema } from "@/lib/crud/schema";
{{#localized}}
import { localizedValue } from "@/lib/i18n/localized";
{{/localized}}
import { parseParams } from "@/lib/list/params";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_admin/admin/__name__/$id")({
	// Only UUIDs match this route; anything else falls through to the localized 404
	// without a server round trip ("new" is its own route and matches first).
	params: { parse: (raw) => parseParams(idSchema, raw) },
	// Editing every item, or only the user's own: the loader refuses someone else's (decision 0444).
	beforeLoad: ({ context }) => assertRouteAnyPermission(context.session, "__name__:update", "__name__:update-own"),
	// Only what the breadcrumb needs; the item itself travels in the Query cache.
	loader: async ({ context, params }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { __camel__DetailQueryOptions } = await import("@/features/__name__/queries");
		const item = await loadEditableOr403(context.queryClient, __camel__DetailQueryOptions(params.id));
		return { title: {{#localized}}localizedValue(item.title){{/localized}}{{^localized}}item.title{{/localized}} };
	},
	staticData: { breadcrumb: loaderTitleCrumb },
	head: titleHead(m.__snake___edit_title),
	component: __Pascal__EditPage,
});
