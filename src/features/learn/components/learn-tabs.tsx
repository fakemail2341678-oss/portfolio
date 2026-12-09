import { linkOptions } from "@tanstack/react-router";
import { PageTab, PageTabs } from "@/components/page/page-tabs";
import { m } from "@/paraglide/messages";

const TABS = linkOptions([{ to: "/dev/learn", activeOptions: { exact: true } }, { to: "/dev/learn/reference" }]);

/** The Learn course's two halves, as tabs under its header: the course and the reference. */
export function LearnTabs() {
	const [course, reference] = TABS;
	return (
		<PageTabs label={m.learn_title()}>
			<PageTab {...course}>{m.learn_tab_course()}</PageTab>
			<PageTab {...reference}>{m.learn_tab_reference()}</PageTab>
		</PageTabs>
	);
}
