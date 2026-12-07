import { createFileRoute, redirect } from "@tanstack/react-router";
import { DbScope } from "@/components/layout/db-scope";
import { __product__Head } from "@/features/__product__/lib/brand";
import { __product__Links } from "@/features/__product__/links";
import { __Pascal__Page } from "@/features/__product__/__name__/components/__name__-page";
import { __camel__List } from "@/features/__product__/__name__/search";
import { listSearch } from "@/lib/crud/route";
import { ensureQuery } from "@/lib/query";
import { m } from "@/paraglide/messages";

/** /app/__product__/__name__: the caller's __Title__, searched and paged by the URL (noindex). */
export const Route = createFileRoute("/__routeDir__/__name__")({
	...listSearch(__camel__List.search, __camel__List.defaults),
	beforeLoad: ({ context, location }) => {
		if (!context.session) throw redirect(__product__Links.signIn(location.href));
	},
	loaderDeps: ({ search }) => search,
	loader: async ({ context, deps }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { __camel__ListQueryOptions } = await import("@/features/__product__/__name__/queries");
		await ensureQuery(context.queryClient, __camel__ListQueryOptions(deps));
	},
	head: () => __product__Head(m.__fullSnake___title()),
	component: () => (
		<DbScope>
			<__Pascal__Page />
		</DbScope>
	),
});
