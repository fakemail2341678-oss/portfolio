import { createFileRoute, notFound } from "@tanstack/react-router";
import { ArticlePage } from "@/features/portfolio/components/pages/article-page";
import { portfolioOgImage, uploadedOgImage } from "@/features/portfolio/lib/og-image";
import { articleJsonLd, authorInput, trailJsonLd } from "@/features/portfolio/lib/structured-data";
import { portfolioSlugParamSchema, previewSearchSchema } from "@/features/portfolio/search";
import { loaderTitleCrumb } from "@/lib/breadcrumbs";
import { parseParams } from "@/lib/list/params";
import { ensureQuery } from "@/lib/query";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/_site/journal/$slug")({
	params: { parse: (raw) => parseParams(portfolioSlugParamSchema, raw) },
	validateSearch: previewSearchSchema,
	loaderDeps: ({ search }) => ({ preview: search.preview === 1 }),
	loader: async ({ context, params, deps }) => {
		// On demand: the queries and their server functions stay out of every page's JavaScript (0194).
		const { postQueryOptions, profileQueryOptions } = await import("@/features/portfolio/queries");
		// The profile is the layout's read, already in the cache: the author's name costs no request.
		const [profile, detail] = await Promise.all([
			ensureQuery(context.queryClient, profileQueryOptions()),
			ensureQuery(context.queryClient, postQueryOptions(params.slug, deps.preview)),
		]);
		if (!detail) throw notFound();
		const { title, excerpt, slug, publishedAt, updatedAt, tags, cover } = detail.post;
		return {
			title,
			excerpt,
			slug,
			publishedAt,
			updatedAt,
			tags,
			image: cover,
			preview: deps.preview,
			written: detail.written,
			author: authorInput(profile),
		};
	},
	staticData: { breadcrumb: loaderTitleCrumb },
	head: ({ loaderData }) => {
		if (!loaderData) return {};
		const image = loaderData.image
			? uploadedOgImage(loaderData.image, loaderData.title)
			: portfolioOgImage("journal", loaderData.title);
		const tags = seo({
			title: loaderData.title,
			description: loaderData.excerpt,
			path: `/journal/${loaderData.slug}`,
			type: "article",
			// A preview may show a draft: never indexed.
			noindex: loaderData.preview,
			// Without Nepali, /ne/ serves English: canonical to the English page (decision 0493).
			written: loaderData.written,
			image,
			jsonLd: [
				articleJsonLd({ ...loaderData, image: image.url }),
				trailJsonLd("journal", loaderData.slug, loaderData.title),
			],
		});
		return {
			...tags,
			meta: [
				...tags.meta,
				{ property: "article:published_time", content: loaderData.publishedAt },
				{ property: "article:modified_time", content: loaderData.updatedAt },
			],
		};
	},
	component: ArticlePage,
});
