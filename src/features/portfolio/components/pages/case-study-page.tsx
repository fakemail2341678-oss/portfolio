import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, notFound } from "@tanstack/react-router";
import { appPath, isAppSlug } from "@/features/apps/lib/registry"; // @apps
import { m } from "@/paraglide/messages";
import { projectQueryOptions } from "../../queries";
import { CaseStudyBody } from "../case-study/case-study-body-section";
import { CaseStudyHero } from "../case-study/case-study-hero";
import { ChaalLink } from "../case-study/chaal-link"; // @chaal
import { FactSheet } from "../case-study/fact-sheet";
import { KharchaLink } from "../case-study/kharcha-link"; // @kharcha
import { MarqueeLink } from "../case-study/marquee-link"; // @marquee
import { NextProject } from "../case-study/next-project-link";
import { TasklineLink } from "../case-study/taskline-link"; // @taskline
import { TryDemoButton } from "../case-study/try-demo-button"; // @apps
import { DraftNotice } from "../chrome/draft-banner";
import { FigureLines } from "../primitives/figure-lines-icon";
import { ButtonLink } from "../primitives/text-link"; // @apps

const route = getRouteApi("/_site/work/$slug");

/** /work/$slug: a case study (`?preview=1` shows a draft to someone who may read it). */
export function CaseStudyPage() {
	const { slug } = route.useParams();
	const { preview } = route.useLoaderDeps();
	const { data } = useSuspenseQuery(projectQueryOptions(slug, preview));
	// The loader already threw for a missing slug; this narrows the type.
	if (!data) throw notFound();
	const { project, next, draft } = data;

	return (
		<article aria-labelledby="case-title" lang={project.lang}>
			{draft ? <DraftNotice /> : null}
			<CaseStudyHero project={project} />

			<div className="hm-container hm-grid gap-y-16 py-[clamp(4rem,9vw,8rem)]">
				{/* Pinned as one column: the facts alone used to be, and "Try the live app" below them slid over them on scroll. */}
				<div className="col-span-4 flex flex-col gap-10 md:sticky md:top-8 md:col-span-4 md:self-start lg:col-span-4">
					<FactSheet project={project} />
					{/* apps:start */}
					{isAppSlug(project.appSlug) ? (
						<ButtonLink to={appPath(project.appSlug)} className="self-start">
							{m.portfolio_case_try_app()}
						</ButtonLink>
					) : null}
					{/* A new guest gets every small app's samples (decision 0186); the app then opens on them. */}
					{isAppSlug(project.appSlug) ? (
						<TryDemoButton to={{ to: appPath(project.appSlug) }} data-testid="case-demo-app" />
					) : null}
					{/* apps:end */}
					{/* taskline:start */}
					{project.appSlug === "taskline" ? <TasklineLink /> : null}
					{/* taskline:end */}
					{/* kharcha:start */}
					{project.appSlug === "kharcha" ? <KharchaLink /> : null}
					{/* kharcha:end */}
					{/* chaal:start */}
					{project.appSlug === "chaal" ? <ChaalLink /> : null}
					{/* chaal:end */}
					{/* marquee:start */}
					{project.appSlug === "marquee" ? <MarqueeLink /> : null}
					{/* marquee:end */}
				</div>
				<div className="col-span-4 flex flex-col gap-[clamp(3.5rem,7vw,6rem)] md:col-span-8 lg:col-span-7 lg:col-start-6">
					{project.metrics.length > 0 ? (
						<section aria-labelledby="outcomes-title" className="flex flex-col gap-8">
							<h2 id="outcomes-title" className="hm-display text-hm-lead">
								{m.portfolio_case_outcomes()}
							</h2>
							<FigureLines metrics={project.metrics} size="small" />
						</section>
					) : null}
					<CaseStudyBody blocks={project.body} gallery={project.gallery} cover={project.cover} />
				</div>
			</div>

			{next ? <NextProject next={next} /> : null}
		</article>
	);
}
