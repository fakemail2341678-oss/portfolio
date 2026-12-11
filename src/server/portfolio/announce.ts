import "@tanstack/react-start/server-only";
import { writtenIn } from "@/lib/i18n/localized";
import { localizedUrl } from "@/lib/seo";
import { type Locale, locales } from "@/paraglide/runtime";
import { type Announce, announceAfter } from "@/server/seo/indexnow";
import type { Services } from "@/server/services";

/**
 * Which public pages a portfolio write changed, for IndexNow (decision 0498). A project or
 * post changes its own page, its list and the home page when it is published, edited while
 * published, unpublished or deleted while published. A draft's edits change nothing public,
 * and the services announce nothing for them.
 */

/** The call's services plus the announcer the server function passes (src/server/seo/indexnow.ts). */
export type PortfolioWrite = Services & { announce?: Announce | undefined };

/**
 * A page a write changed: a project's or a post's, by slug, and the languages it is indexed in
 * (decision 0493); every language for a page that is gone.
 */
export type ChangedPage = { kind: "project" | "post"; slug: string; written?: ReadonlyArray<Locale> };

const LIST = { project: "/work", post: "/journal" } as const;

/** A project's page: indexed in the languages its summary and blocks are written in. */
export const projectPage = (row: { slug: string; summary: unknown; blocks: unknown }): ChangedPage => ({
	kind: "project",
	slug: row.slug,
	written: writtenIn(row.summary, row.blocks),
});

/** A post's page: indexed in the languages its title and body are written in. */
export const postPage = (row: { slug: string; title: unknown; body: unknown }): ChangedPage => ({
	kind: "post",
	slug: row.slug,
	written: writtenIn(row.title, row.body),
});

/** The absolute addresses of the pages that show these: their own pages, their lists and the home page. */
export function changedUrls(pages: ReadonlyArray<ChangedPage>): string[] {
	const urls = new Set<string>();
	for (const page of pages) {
		for (const locale of locales) {
			urls.add(localizedUrl("/", locale));
			urls.add(localizedUrl(LIST[page.kind], locale));
		}
		for (const locale of page.written ?? locales) urls.add(localizedUrl(`${LIST[page.kind]}/${page.slug}`, locale));
	}
	return [...urls];
}

/** Announces the pages a write changed, after its commit; none: nothing is sent. */
export function announcePages({ announce }: Pick<PortfolioWrite, "announce">, pages: ReadonlyArray<ChangedPage>): void {
	if (pages.length > 0) announceAfter(announce, changedUrls(pages));
}
