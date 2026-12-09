import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import { Breadcrumbs } from "@/components/page/breadcrumbs";
import { Page, PageHeader } from "@/components/page/page";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { learnLessonQueryOptions } from "../queries";
import type { LearnLessonLink } from "../schema";
import { LessonBlocks, LessonSection } from "./lesson-section";

const route = getRouteApi("/dev/learn/$lesson");

/** The link to the lesson before or after this one, with its title. */
function NeighbourLink({ lesson, direction }: { lesson: LearnLessonLink; direction: "previous" | "next" }) {
	const next = direction === "next";
	return (
		<Link
			to="/dev/learn/$lesson"
			params={{ lesson: lesson.slug }}
			rel={direction === "next" ? "next" : "prev"}
			className={cn(
				"flex flex-col gap-1 rounded-lg border p-4 hover:bg-accent focus-visible:bg-accent",
				next && "items-end text-end sm:col-start-2",
			)}
		>
			<span className="flex items-center gap-1 text-caption text-muted-foreground">
				{next ? null : <ArrowLeftIcon aria-hidden className="size-4 rtl:rotate-180" />}
				{next ? m.learn_next() : m.learn_previous()}
				{next ? <ArrowRightIcon aria-hidden className="size-4 rtl:rotate-180" /> : null}
			</span>
			<span lang="en" className="font-medium">
				{lesson.title}
			</span>
		</Link>
	);
}

/**
 * /dev/learn/<lesson>: one lesson (decision 0447). The course's lessons stay beside it on wide
 * screens and follow it on narrow ones; its sections are listed under its introduction; the
 * lessons before and after it close it. Code shows its line notes where it has some.
 */
export function LessonPage() {
	const { lesson: slug } = route.useParams();
	const { data } = useSuspenseQuery(learnLessonQueryOptions(slug));
	// The loader answered 404 for an unknown lesson, so this renders only with one.
	if (!data) return null;
	const { lesson, outline, previous, next } = data;
	return (
		<Page width="full" className="gap-8">
			<Breadcrumbs />
			<div className="grid gap-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
				<article lang="en" className="flex min-w-0 flex-col gap-12 lg:col-start-2 lg:row-start-1">
					<PageHeader title={lesson.title}>
						<div className="flex flex-col gap-4">
							<LessonBlocks blocks={lesson.intro} />
						</div>
					</PageHeader>
					{lesson.sections.length > 1 ? (
						<nav aria-label={m.learn_contents()} className="flex flex-col gap-2">
							<h2 className="font-semibold text-caption text-muted-foreground uppercase">{m.learn_contents()}</h2>
							<ol className="flex flex-wrap gap-x-4 gap-y-1 text-body">
								{lesson.sections.map((section) => (
									<li key={section.id}>
										<a href={`#${section.id}`} className="underline-offset-2 hover:underline">
											{section.title}
										</a>
									</li>
								))}
							</ol>
						</nav>
					) : null}
					{lesson.sections.map((section) => (
						<LessonSection key={section.id} section={section} />
					))}
					{previous || next ? (
						<nav aria-label={m.learn_lesson_nav()} className="grid gap-3 border-t pt-6 sm:grid-cols-2">
							{previous ? <NeighbourLink lesson={previous} direction="previous" /> : null}
							{next ? <NeighbourLink lesson={next} direction="next" /> : null}
						</nav>
					) : null}
				</article>
				<nav
					aria-label={m.learn_lessons_nav()}
					className="self-start lg:sticky lg:top-20 lg:col-start-1 lg:row-start-1"
				>
					<ol lang="en" className="flex flex-col gap-4">
						{outline.map((module) => (
							<li key={module.id} className="flex flex-col gap-1">
								<span className="px-2 font-semibold text-caption text-muted-foreground uppercase">{module.title}</span>
								<ol className="flex flex-col gap-0.5 text-body">
									{module.lessons.map((item) => (
										<li key={item.slug}>
											<Link
												to="/dev/learn/$lesson"
												params={{ lesson: item.slug }}
												aria-current={item.slug === lesson.slug ? "page" : undefined}
												className="block rounded px-2 py-1 hover:bg-accent aria-[current=page]:bg-accent aria-[current=page]:font-medium"
											>
												{item.title}
											</Link>
										</li>
									))}
								</ol>
							</li>
						))}
					</ol>
				</nav>
			</div>
		</Page>
	);
}
