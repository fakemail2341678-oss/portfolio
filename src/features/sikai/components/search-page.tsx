import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { Page } from "@/components/page/page";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { sikaiSearchQueryOptions } from "../queries";
import { SearchForm } from "./search-form";

const route = getRouteApi("/_sikai/dev/learn/search");

/** What a search found: each section as a card on the rod, its lesson's call number and title over it. */
function SearchHits({ q }: { q: string }) {
	// Rendered only with words: the loader awaited this query for them.
	const { data } = useSuspenseQuery(sikaiSearchQueryOptions(q));
	if (data.total === 0) return <p className="max-w-prose text-sk-muted">{m.sikai_search_none({ q })}</p>;
	return (
		<div className="flex flex-col gap-4">
			<p className="text-sk-muted">
				{m.sikai_search_count({ count: formatNumber(data.total) })}
				{data.total > data.hits.length ? ` ${m.sikai_search_more({ shown: formatNumber(data.hits.length) })}` : null}
			</p>
			<ol className="sk-rod flex flex-col gap-3" lang="en">
				{data.hits.map((hit) => (
					<li key={`${hit.lesson}#${hit.id}`} className="[--sk-hole:1rem]">
						<Link
							to="/dev/learn/$lesson"
							params={{ lesson: hit.lesson }}
							hash={hit.id || undefined}
							className="sk-card sk-pull block px-4 pt-3 pb-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
						>
							<span className="sk-card-head flex items-baseline gap-3 pb-1.5 font-mono text-sk-muted text-sm leading-5">
								<span>{hit.number}</span>
								<span className="truncate font-sans">{hit.lessonTitle}</span>
							</span>
							<span className="mt-2.5 block font-extrabold text-lg leading-snug">
								{hit.id ? hit.title : m.sikai_search_intro_hit()}
							</span>
							<span className="mt-1.5 block max-w-prose text-sk-muted leading-relaxed wrap-anywhere">
								{hit.snippet}
							</span>
						</Link>
					</li>
				))}
			</ol>
		</div>
	);
}

/**
 * /dev/learn/search (decision 0449): the field, then every section of the lessons that holds all
 * the words, in the course's order; with no words, what search looks in.
 */
export function SearchPage() {
	const { q } = route.useSearch();
	return (
		<Page width="full" className="py-10 sm:py-14">
			<div className="flex max-w-3xl flex-col gap-8">
				<h1 className="font-extrabold text-sk-title tracking-tight">{m.sikai_search_title()}</h1>
				<SearchForm key={q} variant="page" defaultValue={q} />
				{q ? <SearchHits q={q} /> : <p className="max-w-prose text-sk-muted">{m.sikai_search_prompt()}</p>}
			</div>
		</Page>
	);
}
