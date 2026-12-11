import { createFileRoute } from "@tanstack/react-router";
import { JournalPage } from "@/features/portfolio/components/pages/journal-page";
import { journalFeedLink } from "@/features/portfolio/lib/feed";
import { portfolioOgImage } from "@/features/portfolio/lib/og-image";
import { authorInput, blogJsonLd } from "@/features/portfolio/lib/structured-data";
import { staticCrumb } from "@/lib/breadcrumbs";
import { ensureQuery } from "@/lib/query";
import { seo } from "@/lib/seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_site/journal/")({
	loader: async ({ context }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { journalQueryOptions, profileQueryOptions } = await import("@/features/portfolio/queries");
		// The profile is the layout's read, already in the cache: the author's name costs no request.
		const [profile] = await Promise.all([
			ensureQuery(context.queryClient, profileQueryOptions()),
			ensureQuery(context.queryClient, journalQueryOptions()),
		]);
		return { author: authorInput(profile) };
	},
	staticData: { breadcrumb: staticCrumb(m.portfolio_nav_journal) },
	head: ({ loaderData }) => {
		const head = seo({
			title: m.portfolio_journal_title(),
			image: portfolioOgImage("journal", m.portfolio_journal_title()),
			description: m.portfolio_journal_description(),
			path: "/journal",
			jsonLd: loaderData
				? blogJsonLd({
						name: m.portfolio_journal_title(),
						description: m.portfolio_journal_description(),
						author: loaderData.author,
					})
				: [],
		});
		// The feed in the page's language (decision 0497).
		return { ...head, links: [...head.links, journalFeedLink()] };
	},
	component: JournalPage,
});
