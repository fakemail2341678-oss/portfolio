import { Link } from "@tanstack/react-router";
import { LessonBlocks } from "@/features/learn/components/lesson-section";
import type { LearnModuleOutline } from "@/features/learn/schema";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { callNumbers } from "../lib/call-number";
import { ReadStamp } from "./read-mark";

/**
 * The drawer, Sikai's course page (decision 0449): each module a guide card, its tab stepping
 * across as the modules go on, and its lessons' cards threaded on the rod, each with its call
 * number, title and summary. A card is pulled up as the pointer or the focus reaches it. A card
 * the learner marked read carries its date stamp, its hole filled and the rod's heavy run (0451).
 */
export function DrawerList({
	modules,
	read,
}: {
	modules: ReadonlyArray<LearnModuleOutline>;
	/** When each card marked read was marked, by its lesson's slug. */
	read: ReadonlyMap<string, string>;
}) {
	const numbers = callNumbers(modules);
	return (
		<ol aria-label={m.sikai_course_modules()} className="flex flex-col gap-10">
			{modules.map((module, index) => (
				<li key={module.id}>
					<section aria-labelledby={`module-${module.id}`} lang="en">
						<h2
							id={`module-${module.id}`}
							data-step={index % 4}
							className="sk-tab inline-flex items-baseline gap-2.5 px-4 pt-2.5 pb-1.5 font-extrabold text-[1.0625rem] leading-6"
						>
							<span className="font-mono font-semibold text-sk-muted text-sm">{index + 1}</span>
							{module.title}
						</h2>
						<div className="sk-guide flex flex-col gap-5 px-3 pt-4 pb-5 sm:px-5">
							{module.intro.length > 0 ? (
								<div className="sk-prose flex max-w-prose flex-col gap-3 text-sk-muted">
									<LessonBlocks blocks={module.intro} />
								</div>
							) : null}
							<ol className="sk-rod flex flex-col gap-3">
								{module.lessons.map((lesson) => {
									const readAt = read.get(lesson.slug);
									return (
										<li
											key={lesson.slug}
											data-passed={readAt ? "" : undefined}
											data-read={readAt ? "" : undefined}
											className="[--sk-hole:1rem]"
										>
											<Link
												to="/dev/learn/$lesson"
												params={{ lesson: lesson.slug }}
												className="sk-card sk-pull block px-4 pt-3 pb-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
											>
												<span className="sk-card-head flex items-baseline justify-between gap-4 pb-1.5 font-mono text-sk-muted text-sm leading-5">
													<span>{numbers.get(lesson.slug)}</span>
													{readAt ? <ReadStamp readAt={readAt} lang={getLocale()} /> : null}
												</span>
												<span className="mt-2.5 block font-extrabold text-lg leading-snug">{lesson.title}</span>
												<span className="mt-1.5 block max-w-prose text-sk-muted leading-relaxed">{lesson.summary}</span>
											</Link>
										</li>
									);
								})}
							</ol>
						</div>
					</section>
				</li>
			))}
		</ol>
	);
}
