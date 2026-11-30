import { Link, Outlet } from "@tanstack/react-router";
import { NotFoundPage } from "@/components/errors/not-found-page";
import { SectionHome } from "@/components/errors/section-home";
import { m } from "@/paraglide/messages";
import { useMarqueeAds } from "../../ads/hooks/use-marquee-ads";
import { marqueeLinks } from "../../links";
import { MarqueeFrame } from "./marquee-frame";

/** The status pages' heading in the section's display face (decision 0308). */
const TITLE = "pd-display text-pd-head";

/** Built at render time, so the label is in the request's language. */
const home = () => <Link {...marqueeLinks.home()}>{m.marquee_go_home()}</Link>;

/** The `_marquee` layout's component: every page in Marquee's frame, and errors lead back to Marquee's home. */
export function MarqueeSection() {
	// Its ads, when Monetag is configured and the visitor allowed them (decision 0301).
	useMarqueeAds();
	return (
		<SectionHome link={home()} titleClassName={TITLE}>
			<MarqueeFrame>
				<Outlet />
			</MarqueeFrame>
		</SectionHome>
	);
}

/** Marquee's 404 (a layout's notFoundComponent replaces the layout, so it brings the frame). */
export function MarqueeNotFound() {
	return (
		<SectionHome link={home()} titleClassName={TITLE}>
			<MarqueeFrame>
				<NotFoundPage />
			</MarqueeFrame>
		</SectionHome>
	);
}
