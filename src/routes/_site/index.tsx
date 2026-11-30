import { createFileRoute } from "@tanstack/react-router";
import { PortfolioHome } from "@/features/portfolio/components/pages/home-page";
import { portfolioOgImage } from "@/features/portfolio/lib/og-image";
import { personId, personInput, personJsonLd } from "@/features/portfolio/lib/structured-data";
import { ensureQuery } from "@/lib/query";
import { seo } from "@/lib/seo";
import { websiteJsonLd } from "@/lib/structured-data";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_site/")({
	// The whole story in one round trip (getHome), next to the layout's profile.
	loader: async ({ context: { queryClient } }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { homeQueryOptions, profileQueryOptions } = await import("@/features/portfolio/queries");
		const [profile] = await Promise.all([
			ensureQuery(queryClient, profileQueryOptions()),
			ensureQuery(queryClient, homeQueryOptions()),
		]);
		// Only what head() needs: the profile's SEO defaults, or its name and intro.
		return { person: personInput(profile), seo: profile.seo };
	},
	head: ({ loaderData }) =>
		loaderData
			? seo({
					title:
						loaderData.seo.title ||
						m.portfolio_home_title({ name: loaderData.person.name, role: loaderData.person.role }),
					description: loaderData.seo.description || loaderData.person.description,
					path: "/",
					image: loaderData.seo.image
						? { url: loaderData.seo.image.og, width: 1200, height: 630, alt: loaderData.person.name }
						: portfolioOgImage("home", loaderData.person.name),
					// The site's home: the WebSite, run by its owner, and the owner.
					jsonLd: [websiteJsonLd(loaderData.person.description, personId()), personJsonLd(loaderData.person)],
				})
			: {},
	component: PortfolioHome,
});
