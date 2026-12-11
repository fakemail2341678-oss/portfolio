import type { ImageAsset } from "@/features/attachments/schema";
import { localizedValue } from "@/lib/i18n/localized";
import type { SeoImage } from "@/lib/seo";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { PORTFOLIO_OG_PROJECTS, type PortfolioOgPage } from "../constants";

/**
 * The portfolio's social cards (decision 0343): one per page and language, the range at dawn
 * with the page's title (components/art/og-card.tsx), rendered by `pnpm portfolio:og` into
 * public/portfolio/og/. A page with an image of its own (a project's uploaded cover, the
 * profile's social image) uses that instead. The app's og-default.png stays the template's.
 */

/** The cards' size: what Open Graph and X's large summary card show uncropped. */
export const OG_SIZE = { width: 1200, height: 630 } as const;

/** What a card is for: a page, or a case study by its slug. */
export type OgCardKey = PortfolioOgPage | `work/${string}`;

/** One card's public path. */
export const ogCardFile = (key: OgCardKey, locale: string) => `/portfolio/og/${key}/${locale}.png`;

const hasCard = (slug: string) => (PORTFOLIO_OG_PROJECTS as ReadonlyArray<string>).includes(slug);

/** A page's card in the page's language; `title` is the one the card prints, its alt says where. */
export const portfolioOgImage = (page: PortfolioOgPage, title: string): SeoImage => ({
	url: ogCardFile(page, getLocale()),
	...OG_SIZE,
	alt: m.portfolio_og_card_alt({ title }),
});

/** A case study's card; a project added after the cards were rendered shares the work index's. */
export const projectOgImage = (slug: string, title: string): SeoImage => ({
	url: ogCardFile(hasCard(slug) ? `work/${slug}` : "work", getLocale()),
	...OG_SIZE,
	alt: m.portfolio_og_card_alt({ title }),
});

/**
 * An uploaded image as the page's preview: its `og` crop (a JPEG, OG_TRANSFORMATION in
 * src/server/attachments/images.ts), its own alt text in the page's language, or, when it has
 * none, one naming the page it is the image of (decision 0496).
 */
export const uploadedOgImage = (image: Pick<ImageAsset, "og" | "alt">, title: string): SeoImage => ({
	url: image.og,
	...OG_SIZE,
	alt: localizedValue(image.alt).trim() || m.portfolio_og_image_alt({ title }),
	type: "image/jpeg",
});
