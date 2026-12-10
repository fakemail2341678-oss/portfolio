import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";
import { Page } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { LessonBlocks } from "@/features/learn/components/lesson-section";
import { m } from "@/paraglide/messages";
import { callNumbers } from "../lib/call-number";
import { sikaiCourseQueryOptions } from "../queries";
import { DrawerList } from "./drawer-list";

/**
 * /dev/learn, the course (decision 0449): what Sikai is and where to begin, beside the drawer of
 * every module and lesson. On a phone the drawer follows the introduction.
 */
export function CoursePage() {
	const { data } = useSuspenseQuery(sikaiCourseQueryOptions());
	const first = data.modules[0]?.lessons[0];
	return (
		<Page width="full" className="py-10 sm:py-14">
			<div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
				<header className="flex flex-col gap-6 self-start lg:sticky lg:top-8">
					<h1 className="text-balance font-extrabold text-sk-title tracking-tight">{m.sikai_course_title()}</h1>
					<div lang="en" className="sk-prose flex flex-col gap-4 text-sk-read">
						<LessonBlocks blocks={data.intro} />
					</div>
					{first ? (
						<Button asChild size="lg" className="self-start">
							<Link to="/dev/learn/$lesson" params={{ lesson: first.slug }}>
								{m.sikai_course_begin({ number: callNumbers(data.modules).get(first.slug) ?? "", title: first.title })}
								<ArrowRightIcon aria-hidden className="rtl:rotate-180" />
							</Link>
						</Button>
					) : null}
				</header>
				<DrawerList modules={data.modules} />
			</div>
		</Page>
	);
}
