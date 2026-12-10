import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";
import { Page } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { LessonBlocks } from "@/features/learn/components/lesson-section";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { useReadMarks } from "../hooks/use-read-marks";
import { callNumbers } from "../lib/call-number";
import { nextCard } from "../lib/place";
import { sikaiCourseQueryOptions } from "../queries";
import { DrawerList } from "./drawer-list";

/**
 * /dev/learn, the course (decision 0449): what Sikai is and where to go on, beside the drawer of
 * every module and lesson. Signed in, how many cards are read and "Continue" with the card to
 * read next (your place, `nextCard`, decision 0451); signed out or with none read, "Begin". On a
 * phone the drawer follows the introduction.
 */
export function CoursePage() {
	const { data } = useSuspenseQuery(sikaiCourseQueryOptions());
	const { userId, marks } = useReadMarks();
	const numbers = callNumbers(data.modules);
	const lessons = data.modules.flatMap((module) => module.lessons);
	const order = lessons.map((lesson) => lesson.slug);
	const read = new Map(marks.map((mark) => [mark.id, mark.readAt]));
	const next = lessons.find((lesson) => lesson.slug === nextCard(order, marks));
	return (
		<Page width="full" className="py-10 sm:py-14">
			<div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
				<header className="flex flex-col gap-6 self-start lg:sticky lg:top-8">
					<h1 className="text-balance font-extrabold text-sk-title tracking-tight">{m.sikai_course_title()}</h1>
					<div lang="en" className="sk-prose flex flex-col gap-4 text-sk-read">
						<LessonBlocks blocks={data.intro} />
					</div>
					{userId ? (
						<p className="font-mono text-sk-muted text-sm" data-testid="sikai-progress">
							{m.sikai_course_progress({ read: formatNumber(read.size), total: formatNumber(order.length) })}
						</p>
					) : null}
					{next ? (
						<Button asChild size="lg" className="self-start">
							<Link to="/dev/learn/$lesson" params={{ lesson: next.slug }} data-testid="sikai-continue">
								{read.size > 0
									? m.sikai_course_continue({ number: numbers.get(next.slug) ?? "", title: next.title })
									: m.sikai_course_begin({ number: numbers.get(next.slug) ?? "", title: next.title })}
								<ArrowRightIcon aria-hidden className="rtl:rotate-180" />
							</Link>
						</Button>
					) : (
						<p className="max-w-prose text-sk-read">{m.sikai_course_finished()}</p>
					)}
				</header>
				<DrawerList modules={data.modules} read={read} />
			</div>
		</Page>
	);
}
