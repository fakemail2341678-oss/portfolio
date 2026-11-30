import { createContext, type ReactElement, type ReactNode } from "react";

/**
 * Where a section's status pages send people "home", and the heading face they use: the
 * site's home page and the kit's heading by default; a section that is a product of its
 * own gives its start page (Taskline's Home, decision 0208) and, where it has one, its
 * display face (Marquee's, Chaal's; decision 0308). `link` is the link element itself (a
 * `<Link>` with its label), rendered inside the page's outline button.
 */
export type SectionHomeValue = { link: ReactElement; titleClassName?: string | undefined };

/** The section's value, read by `useSectionHome()`; null outside a section of its own. */
export const SectionHomeContext = createContext<SectionHomeValue | null>(null);

/** @public What a section of its own wraps its frame in (with none, the status pages link home). */
export function SectionHome({
	link,
	titleClassName,
	children,
}: {
	link: ReactElement;
	titleClassName?: string;
	children: ReactNode;
}) {
	return <SectionHomeContext value={{ link, titleClassName }}>{children}</SectionHomeContext>;
}
