import { linkOptions } from "@tanstack/react-router";
import { PageTab, PageTabs } from "@/components/page/page-tabs";
import { m } from "@/paraglide/messages";

const TABS = linkOptions([{ to: "/dev/learn", activeOptions: { exact: true } }, { to: "/dev/learn/reference" }]);

/** The Learn page's two halves, as tabs under its header: the path and the reference. */
export function LearnTabs() {
	const [path, reference] = TABS;
	return (
		<PageTabs label={m.learn_title()}>
			<PageTab {...path}>{m.learn_tab_path()}</PageTab>
			<PageTab {...reference}>{m.learn_tab_reference()}</PageTab>
		</PageTabs>
	);
}
