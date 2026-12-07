import { createFileRoute } from "@tanstack/react-router";
import { MarqueeAbout } from "@/features/marquee/about/components/marquee-about-page";
import { MARQUEE_NAME, marqueeOgImage } from "@/features/marquee/lib/brand";
import { seo } from "@/lib/seo";
import { m } from "@/paraglide/messages";

/** /app/marquee/about: the notice page (TMDB's attribution, playback, players' ads, takedowns). Indexable. */
export const Route = createFileRoute("/_marquee/app/marquee/about")({
	head: () =>
		seo({
			title: m.marquee_about_title(),
			siteName: MARQUEE_NAME,
			description: m.marquee_about_description(),
			path: "/app/marquee/about",
			image: marqueeOgImage(),
		}),
	component: MarqueeAbout,
});
