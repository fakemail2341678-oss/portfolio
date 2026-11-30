import { createFileRoute, notFound } from "@tanstack/react-router";
import { marqueeHead } from "@/features/marquee/lib/brand";
import { MarqueePartyPage } from "@/features/marquee/party/components/party-page";
import { getLocale } from "@/paraglide/runtime";

/**
 * /app/marquee/party/{code}: a watch party (PLAN Task 69a, decision 0243). Private (noindex) and
 * never listed; the code is the invitation. Anyone holding it sees what's playing, and
 * joining starts a guest if needed. A wrong code, or a party that ended, is Marquee's 404.
 */
export const Route = createFileRoute("/_marquee/app/marquee/party/$code")({
	loader: async ({ context, params }) => {
		if (!/^[\w-]{16}$/.test(params.code)) throw notFound();
		const { loadPartyPage } = await import("@/features/marquee/party/load");
		return loadPartyPage(context.queryClient, getLocale(), params.code);
	},
	head: ({ loaderData }) => marqueeHead(loaderData?.title),
	component: MarqueePartyPage,
});
