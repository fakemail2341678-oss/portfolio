import type { LinkOptions } from "@tanstack/react-router";
import { SegmentNav } from "@/components/navigation/segment-nav";
import type { MarqueePage } from "../../search";
import { PAGE_LABELS } from "../labels";
import { MARQUEE_PAGES } from "../search";

/** Which of Marquee's pages (the home or a hub) a list or a layout shows. */
export function PageNav({
	label,
	current,
	link,
}: {
	label: string;
	current: MarqueePage;
	link: (page: MarqueePage) => LinkOptions;
}) {
	return (
		<SegmentNav
			label={label}
			items={MARQUEE_PAGES.map((page) => ({ value: page, label: PAGE_LABELS[page]() }))}
			current={current}
			link={link}
			testId="marquee-page-nav"
		/>
	);
}
