import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { FilterBar } from "@/components/filters/filter-bar";
import { SearchFilter } from "@/components/filters/filters";
import { Breadcrumbs } from "@/components/page/breadcrumbs";
import { EmptyState } from "@/components/page/empty-state";
import { Page, PageHeader } from "@/components/page/page";
import { formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { learnReferenceQueryOptions, learnSearchQueryOptions } from "../queries";
import { EntryCard } from "./entry-card";
import { LearnTabs } from "./learn-tabs";

const route = getRouteApi("/dev/learn/reference");

/** What a search found: the lessons' sections (links into their lessons) and the exports. */
function SearchResults({ q }: { q: string }) {
	const { data: result } = useSuspenseQuery(learnSearchQueryOptions(q));
	if (result.totalSections === 0 && result.totalEntries === 0)
		return (
			<EmptyState
				variant="no-matches"
				title={m.learn_no_matches_title()}
				description={m.learn_no_matches_description({ q })}
			/>
		);
	return (
		<div className="flex min-w-0 flex-col gap-8">
			{result.totalSections > 0 ? (
				<section aria-labelledby="learn-hits-path" className="flex flex-col gap-3">
					<h2 id="learn-hits-path" className="font-semibold text-title">
						{m.learn_hits_path({
							shown: formatNumber(result.sections.length),
							total: formatNumber(result.totalSections),
						})}
					</h2>
					<ul lang="en" className="flex flex-col gap-2">
						{result.sections.map((hit) => (
							<li key={`${hit.lesson}#${hit.id}`} className="rounded-lg border p-3">
								<Link
									to="/dev/learn/$lesson"
									params={{ lesson: hit.lesson }}
									hash={hit.id || undefined}
									className="font-medium underline underline-offset-2"
								>
									{hit.id ? `${hit.lessonTitle}: ${hit.title}` : hit.title}
								</Link>
								<p className="mt-1 text-caption text-muted-foreground">{hit.snippet}</p>
							</li>
						))}
					</ul>
				</section>
			) : null}
			{result.totalEntries > 0 ? (
				<section aria-labelledby="learn-hits-exports" className="flex flex-col gap-2">
					<h2 id="learn-hits-exports" className="font-semibold text-title">
						{m.learn_hits_exports({
							shown: formatNumber(result.entries.length),
							total: formatNumber(result.totalEntries),
						})}
					</h2>
					{result.entries.map((entry) => (
						<EntryCard key={entry.id} entry={entry} />
					))}
				</section>
			) : null}
		</div>
	);
}

/**
 * /dev/learn/reference: every export of the shared folders, built from the source (decision 0316).
 * The rail lists the folders; `?area=` shows one, `?q=` searches the lessons and every export. Each
 * export has an anchor, so a link can point at it.
 */
export function ReferencePage() {
	const search = route.useSearch();
	const { data: reference } = useSuspenseQuery(learnReferenceQueryOptions(search.area));
	const area = reference.area;
	return (
		<Page width="full" className="gap-8">
			<Breadcrumbs />
			<PageHeader
				title={m.learn_reference_title()}
				description={m.learn_reference_description()}
				tabs={<LearnTabs />}
			/>
			<FilterBar values={search} preserve={["area"]} submitLabel={m.learn_search_submit()} className="w-full max-w-xl">
				<SearchFilter
					label={m.learn_search_label()}
					value={search.q}
					placeholder={m.learn_search_placeholder()}
					className="flex-1"
				/>
			</FilterBar>
			<div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
				<nav aria-label={m.learn_folders()} className="order-last self-start lg:sticky lg:top-20 lg:order-first">
					<h2 className="mb-2 font-semibold text-caption text-muted-foreground uppercase">{m.learn_folders()}</h2>
					<ul className="flex flex-col gap-0.5 font-mono text-caption">
						{reference.areas.map((item) => {
							const current = !search.q && item.id === area?.id;
							return (
								<li key={item.id}>
									<Link
										to="/dev/learn/reference"
										search={{ area: item.id, q: "" }}
										aria-current={current ? "page" : undefined}
										className={cn(
											"flex justify-between gap-2 rounded px-2 py-1 hover:bg-accent",
											current && "bg-accent font-semibold",
										)}
									>
										<span className="truncate">{item.folder}</span>
										<span className="text-muted-foreground">{formatNumber(item.count)}</span>
									</Link>
								</li>
							);
						})}
					</ul>
				</nav>
				{search.q ? (
					<SearchResults q={search.q} />
				) : area ? (
					<section aria-labelledby="learn-area" className="flex min-w-0 flex-col gap-2">
						<h2 id="learn-area" className="font-mono font-semibold text-title">
							{area.folder}
						</h2>
						<p className="text-caption text-muted-foreground">
							{m.learn_guide()}: <span className="font-mono">{area.guide}</span>
						</p>
						{area.entries.map((entry) => (
							<EntryCard key={entry.id} entry={entry} />
						))}
					</section>
				) : (
					<EmptyState
						variant="no-matches"
						title={m.learn_unknown_area_title()}
						description={m.learn_unknown_area_description()}
					/>
				)}
			</div>
		</Page>
	);
}
