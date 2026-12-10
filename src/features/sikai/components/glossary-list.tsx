import { Link } from "@tanstack/react-router";
import { Inline } from "@/features/learn/components/lesson-section";
import type { LearnGlossaryBlock } from "@/features/learn/schema";
import { m } from "@/paraglide/messages";

/**
 * A glossary of a lesson (decision 0467): each term, what it means, and a "See" reference to the
 * lesson that teaches it, as a library catalogue points from a heading to where the book is. The
 * build checks every reference, so a renamed or removed lesson fails it. A term sits beside its
 * meaning from `sm` up, above it on a phone.
 */
export function GlossaryList({ glossary }: { glossary: LearnGlossaryBlock }) {
	return (
		<dl className="sk-glossary">
			{glossary.entries.map((entry) => (
				<div key={entry.term.map((run) => run.text).join("")} className="sk-glossary-entry">
					<dt className="font-extrabold">
						<Inline runs={entry.term} />
					</dt>
					<dd className="min-w-0">
						<Inline runs={entry.text} />{" "}
						<span className="whitespace-nowrap text-sk-muted">{m.sikai_glossary_see()}</span>{" "}
						<Link to="/dev/learn/$lesson" params={{ lesson: entry.lesson }} className="underline">
							{entry.title}
						</Link>
					</dd>
				</div>
			))}
		</dl>
	);
}
