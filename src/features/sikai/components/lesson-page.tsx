import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { ArrowLeftIcon, ArrowRightIcon, ChevronDownIcon, LinkIcon } from "lucide-react";
import { Page } from "@/components/page/page";
import { LessonBlocks } from "@/features/learn/components/lesson-section";
import type { LearnLessonLink, LearnSection } from "@/features/learn/schema";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { callNumbers } from "../lib/call-number";
import { sikaiLessonQueryOptions } from "../queries";
import { ChangeCard } from "./change-card";
import { DrawerRail } from "./drawer-rail";
import { FlowCard } from "./flow-card";
import { GlossaryList } from "./glossary-list";
import { QuizCard } from "./quiz-card";
import { ReadMark } from "./read-mark";

const route = getRouteApi("/_sikai/dev/learn/$lesson");

/** One section of the card: its heading, with a link to itself, and its blocks: quizzes as slips, flows as diagrams. */
function CardSection({ lesson, section }: { lesson: string; section: LearnSection }) {
	return (
		<section id={section.id} aria-labelledby={`${section.id}-title`} className="flex scroll-mt-6 flex-col gap-4">
			<h2 id={`${section.id}-title`} className="flex items-baseline gap-2 font-extrabold text-sk-head">
				{section.title}
				<a
					href={`#${section.id}`}
					aria-label={m.learn_link_here({ title: section.title })}
					className="rounded-sm text-sk-muted outline-none hover:text-sk-brass-ink focus-visible:ring-[3px] focus-visible:ring-ring"
				>
					<LinkIcon className="size-4" aria-hidden />
				</a>
			</h2>
			<LessonBlocks
				blocks={section.blocks}
				quiz={(quiz) => <QuizCard lesson={lesson} quiz={quiz} />}
				change={(change) => <ChangeCard block={change} />}
				flow={(flow) => <FlowCard flow={flow} />}
				glossary={(glossary) => <GlossaryList glossary={glossary} />}
			/>
		</section>
	);
}

/** The card before or after this one in the drawer: its call number and title. */
function NeighbourLink({
	lesson,
	number,
	direction,
}: {
	lesson: LearnLessonLink;
	number: string;
	direction: "previous" | "next";
}) {
	const next = direction === "next";
	return (
		<Link
			to="/dev/learn/$lesson"
			params={{ lesson: lesson.slug }}
			rel={next ? "next" : "prev"}
			className={cn(
				"sk-card sk-pull flex flex-col gap-1 px-4 py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
				next && "items-end text-end sm:col-start-2",
			)}
		>
			<span className="flex items-center gap-1.5 text-sk-brass-ink text-sm">
				{next ? null : <ArrowLeftIcon aria-hidden className="size-4 rtl:rotate-180" />}
				{next ? m.sikai_next() : m.sikai_previous()}
				{next ? <ArrowRightIcon aria-hidden className="size-4 rtl:rotate-180" /> : null}
			</span>
			<span lang="en" className="font-extrabold leading-snug">
				<span className="me-2 font-mono font-semibold text-sk-muted text-sm">{number}</span>
				{lesson.title}
			</span>
		</Link>
	);
}

/**
 * /dev/learn/<lesson>, a card of the course (decision 0449): the drawer beside it (on a phone, in a
 * disclosure above it), then the card: its call number and module typed on its head line over a
 * double rule, its title and introduction, its sections with code and line notes and quizzes (0452),
 * and at its foot the read mark (0451) and the cards before and after it.
 */
export function LessonPage() {
	const { lesson: slug } = route.useParams();
	const { data } = useSuspenseQuery(sikaiLessonQueryOptions(slug));
	// The loader answered 404 for an unknown lesson, so this renders only with one.
	if (!data) return null;
	const { lesson, outline, previous, next } = data;
	const numbers = callNumbers(outline);
	const module = outline.find((item) => item.id === lesson.module);
	const rail = <DrawerRail outline={outline} current={lesson.slug} sections={lesson.sections} />;
	return (
		<Page width="full" className="py-6 sm:py-10">
			<div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-10 print:block">
				<details className="group lg:hidden print:hidden">
					<summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-(--radius) border border-sk-hair bg-sk-card px-4 py-2.5 font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
						<span>{m.sikai_drawer_label()}</span>
						<ChevronDownIcon aria-hidden className="size-4 text-sk-muted transition-transform group-open:rotate-180" />
					</summary>
					<div className="pt-4">{rail}</div>
				</details>
				<aside className="self-start max-lg:hidden lg:sticky lg:top-6 print:hidden">{rail}</aside>
				<article lang="en" className="sk-card flex min-w-0 flex-col gap-12 px-5 pt-5 pb-8 sm:px-10 sm:pt-7 sm:pb-12">
					<header className="flex flex-col gap-6">
						<p className="sk-card-head flex items-baseline justify-between gap-4 pb-2 font-mono text-sk-muted text-sm">
							<span>{numbers.get(lesson.slug)}</span>
							{module ? <span className="truncate">{module.title}</span> : null}
						</p>
						<h1 className="text-balance font-extrabold text-sk-title tracking-tight">{lesson.title}</h1>
						<div className="sk-prose flex flex-col gap-4 text-sk-read">
							<LessonBlocks blocks={lesson.intro} />
						</div>
					</header>
					<div className="sk-prose flex flex-col gap-12 text-sk-read">
						{lesson.sections.map((section) => (
							<CardSection key={section.id} lesson={lesson.slug} section={section} />
						))}
					</div>
					{/* The card is in English; its foot speaks the page's language (the titles say lang="en"). */}
					<footer lang={getLocale()} className="flex flex-col gap-6 border-sk-rule border-t pt-6">
						<ReadMark lesson={lesson.slug} />
						{previous || next ? (
							<nav aria-label={m.sikai_neighbours_label()} className="grid gap-3 sm:grid-cols-2">
								{previous ? (
									<NeighbourLink lesson={previous} number={numbers.get(previous.slug) ?? ""} direction="previous" />
								) : null}
								{next ? <NeighbourLink lesson={next} number={numbers.get(next.slug) ?? ""} direction="next" /> : null}
							</nav>
						) : null}
					</footer>
				</article>
			</div>
		</Page>
	);
}
