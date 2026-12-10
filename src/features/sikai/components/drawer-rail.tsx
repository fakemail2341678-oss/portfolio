import { Link } from "@tanstack/react-router";
import type { LearnModuleOutline, LearnSection } from "@/features/learn/schema";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { callNumbers } from "../lib/call-number";

/**
 * The drawer in miniature, beside a lesson (decision 0449): each module's tab, its lessons' cards
 * on the rod with their call numbers, the rod heavy up to the card being read, and that card pulled
 * out of line with its sections under it.
 */
export function DrawerRail({
	outline,
	current,
	sections,
}: {
	outline: ReadonlyArray<LearnModuleOutline>;
	current: string;
	sections: ReadonlyArray<LearnSection>;
}) {
	const numbers = callNumbers(outline);
	const order = outline.flatMap((module) => module.lessons.map((lesson) => lesson.slug));
	const at = order.indexOf(current);
	return (
		<nav aria-label={m.sikai_drawer_label()} lang="en">
			<ol className="flex flex-col gap-5">
				{outline.map((module, index) => (
					<li key={module.id} className="flex flex-col">
						<span
							data-step={index % 4}
							className="sk-tab self-start px-2.5 pt-1.5 pb-1 font-extrabold text-sm leading-5"
						>
							<span className="me-1.5 font-mono font-semibold text-sk-muted text-xs">{index + 1}</span>
							{module.title}
						</span>
						<ol data-size="small" className="sk-rod sk-guide flex flex-col gap-1.5 py-2.5 pe-2">
							{module.lessons.map((lesson) => {
								const reading = lesson.slug === current;
								return (
									<li key={lesson.slug} data-passed={order.indexOf(lesson.slug) <= at ? "" : undefined}>
										<Link
											to="/dev/learn/$lesson"
											params={{ lesson: lesson.slug }}
											aria-current={reading ? "page" : undefined}
											className={cn(
												"sk-card flex gap-2 px-2.5 py-1.5 text-sm leading-5 outline-none hover:bg-sk-sel focus-visible:ring-[3px] focus-visible:ring-ring",
												reading && "sk-pulled font-semibold",
											)}
										>
											<span className="shrink-0 font-mono text-sk-muted text-xs leading-5">
												{numbers.get(lesson.slug)}
											</span>
											<span className="min-w-0">{lesson.title}</span>
										</Link>
										{reading && sections.length > 0 ? (
											<ol aria-label={m.sikai_contents()} className="mt-1.5 flex flex-col ps-3">
												{sections.map((section) => (
													<li key={section.id}>
														<a
															href={`#${section.id}`}
															className="block rounded-sm px-2 py-1 text-sk-muted text-sm leading-5 outline-none hover:bg-sk-sel hover:text-sk-ink focus-visible:ring-[3px] focus-visible:ring-ring"
														>
															{section.title}
														</a>
													</li>
												))}
											</ol>
										) : null}
									</li>
								);
							})}
						</ol>
					</li>
				))}
			</ol>
		</nav>
	);
}
