import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Breadcrumbs } from "@/components/page/breadcrumbs";
import { Page, PageHeader } from "@/components/page/page";
import { m } from "@/paraglide/messages";
import { learnCourseQueryOptions } from "../queries";
import { LearnTabs } from "./learn-tabs";
import { LessonBlocks } from "./lesson-section";

/**
 * /dev/learn: the course (decision 0447), its introduction and every module with its lessons, each
 * a card with its summary. The course is written in English, like the guides, so its text says so
 * with `lang="en"` on a Nepali page.
 */
export function CoursePage() {
	const { data: course } = useSuspenseQuery(learnCourseQueryOptions());
	return (
		<Page width="full" className="gap-8">
			<Breadcrumbs />
			<PageHeader title={m.learn_title()} description={m.learn_description()} tabs={<LearnTabs />} />
			<div lang="en" className="flex min-w-0 flex-col gap-10">
				{course.intro.length > 0 ? (
					<div className="flex flex-col gap-4">
						<LessonBlocks blocks={course.intro} />
					</div>
				) : null}
				{course.modules.map((module) => (
					<section key={module.id} aria-labelledby={`module-${module.id}`} className="flex flex-col gap-3">
						<h2 id={`module-${module.id}`} className="font-semibold text-title">
							{module.title}
						</h2>
						<LessonBlocks blocks={module.intro} />
						<ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
							{module.lessons.map((lesson) => (
								<li key={lesson.slug}>
									<Link
										to="/dev/learn/$lesson"
										params={{ lesson: lesson.slug }}
										className="flex h-full flex-col gap-1 rounded-lg border p-4 hover:bg-accent focus-visible:bg-accent"
									>
										<span className="font-medium">{lesson.title}</span>
										<span className="text-caption text-muted-foreground">{lesson.summary}</span>
									</Link>
								</li>
							))}
						</ol>
					</section>
				))}
			</div>
		</Page>
	);
}
