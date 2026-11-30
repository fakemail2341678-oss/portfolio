import { createFileRoute } from "@tanstack/react-router";
import { marqueeHead } from "@/features/marquee/lib/brand";
import { MarqueeProfilesPage } from "@/features/marquee/profiles/components/profiles-page";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

/** /app/marquee/profiles: who's watching, and managing profiles (PLAN Task 67, decision 0240). Noindex. */
export const Route = createFileRoute("/_marquee/app/marquee/profiles")({
	loader: async ({ context }) => {
		if (!context.session) return;
		const [{ marqueeProfilesQueryOptions }, { ensureQuery }] = await Promise.all([
			import("@/features/marquee/library/queries"),
			import("@/lib/query"),
		]);
		await ensureQuery(context.queryClient, marqueeProfilesQueryOptions(getLocale()));
	},
	head: () => marqueeHead(m.marquee_profiles_title()),
	component: MarqueeProfilesPage,
});
