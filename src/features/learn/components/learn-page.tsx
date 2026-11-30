import { useSuspenseQuery } from "@tanstack/react-query";
import { Breadcrumbs } from "@/components/page/breadcrumbs";
import { Page, PageHeader } from "@/components/page/page";
import { m } from "@/paraglide/messages";
import { learnPathQueryOptions } from "../queries";
import { LearnTabs } from "./learn-tabs";
import { PathSection } from "./path-section";

/**
 * /dev/learn: the path through the repository, from docs/learn.md, its code from the real files
 * (decision 0316). The sections' list stays beside them on wide screens. The path is written in
 * English, like the guides, so its text says so with `lang="en"` on a Nepali page.
 */
export function LearnPage() {
	const { data: sections } = useSuspenseQuery(learnPathQueryOptions());
	return (
		<Page width="full" className="gap-8">
			<Breadcrumbs />
			<PageHeader title={m.learn_title()} description={m.learn_description()} tabs={<LearnTabs />} />
			<div className="grid gap-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
				<nav aria-label={m.learn_contents()} className="self-start lg:sticky lg:top-20">
					<h2 className="mb-2 font-semibold text-caption text-muted-foreground uppercase">{m.learn_contents()}</h2>
					<ol lang="en" className="flex flex-col gap-1 text-body">
						{sections.map((section) => (
							<li key={section.id}>
								<a href={`#${section.id}`} className="block rounded px-2 py-1 hover:bg-accent">
									{section.title}
								</a>
							</li>
						))}
					</ol>
				</nav>
				<div lang="en" className="flex min-w-0 flex-col gap-12">
					{sections.map((section) => (
						<PathSection key={section.id} section={section} />
					))}
				</div>
			</div>
		</Page>
	);
}
