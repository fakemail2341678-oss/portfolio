import pages from "virtual:learn-pages";
import { useRouterState } from "@tanstack/react-router";
import { CopyButton } from "@/components/data-display/copy-button";
import { m } from "@/paraglide/messages";
import type { LearnRoutePage } from "../schema";

/**
 * "This page", a panel of the TanStack devtools (dev only, decision 0317): the route on screen and
 * the layouts around it, each with its file, its feature folders, what its loader reads, what its
 * `beforeLoad` checks, the permissions it asks for and its guide. The data is built from the source
 * by `vite/learn-plugin.ts`; `@tanstack/devtools-vite` removes this panel from builds.
 */
export function ThisPagePanel() {
	const routeIds = useRouterState({ select: (state) => state.matches.map((match) => match.routeId as string) });
	const byId = new Map(pages.map((page) => [page.id, page]));
	return (
		<section className="h-full overflow-auto bg-background p-4 text-foreground text-sm" aria-labelledby="this-page">
			<h2 id="this-page" className="font-semibold text-base">
				{m.learn_panel_title()}
			</h2>
			<p className="mb-3 text-muted-foreground">{m.learn_panel_route()}</p>
			<ol className="flex flex-col gap-3">
				{[...routeIds].reverse().map((id, index) => (
					<li key={id}>
						<RouteCard id={id} page={byId.get(id)} leaf={index === 0} />
					</li>
				))}
			</ol>
		</section>
	);
}

/** The devtools' route to the editor: `@tanstack/devtools-vite` opens `<file>:<line>:<column>`. */
const editorHref = (file: string) => `/__tsd/open-source?source=${encodeURIComponent(`${file}:1:1`)}`;

function RouteCard({ id, page, leaf }: { id: string; page: LearnRoutePage | undefined; leaf: boolean }) {
	return (
		<article className={leaf ? "rounded-lg border border-primary p-3" : "rounded-lg border p-3"}>
			<header className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
				<code className="font-mono font-medium">{id}</code>
				{!leaf && <span className="text-caption text-muted-foreground">{m.learn_panel_layout()}</span>}
			</header>
			{page ? (
				<dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
					<dt className="text-muted-foreground">{m.learn_panel_file()}</dt>
					<dd className="flex min-w-0 flex-wrap items-center gap-2">
						<a
							href={editorHref(page.file)}
							target="_blank"
							rel="noreferrer"
							className="truncate font-mono underline underline-offset-2"
							title={m.learn_panel_open()}
						>
							{page.file}
						</a>
						<CopyButton value={page.file} label={m.learn_panel_copy_file()} />
					</dd>
					<Row label={m.learn_panel_features()} values={page.features} />
					<Row label={m.learn_panel_reads()} values={page.queries} />
					<Row label={m.learn_panel_checks()} values={page.guards} />
					<Row label={m.learn_panel_permissions()} values={page.permissions} />
					<dt className="text-muted-foreground">{m.learn_guide()}</dt>
					<dd className="font-mono">{page.guide}</dd>
				</dl>
			) : (
				<p className="text-muted-foreground">{m.learn_panel_unknown()}</p>
			)}
		</article>
	);
}

function Row({ label, values }: { label: string; values: ReadonlyArray<string> }) {
	return (
		<>
			<dt className="text-muted-foreground">{label}</dt>
			<dd className="min-w-0 font-mono">
				{values.length ? (
					values.join(", ")
				) : (
					<span className="font-sans text-muted-foreground">{m.learn_panel_none()}</span>
				)}
			</dd>
		</>
	);
}
