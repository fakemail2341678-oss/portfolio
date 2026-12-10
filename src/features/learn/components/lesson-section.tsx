import { LinkIcon } from "lucide-react";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages";
import type {
	LearnBlock,
	LearnChangeBlock,
	LearnFlowBlock,
	LearnGlossaryBlock,
	LearnInline,
	LearnQuizBlock,
	LearnSection,
} from "../schema";
import { AnnotatedCodeCard } from "./annotated-code-card";
import { CodeCard } from "./code-card";

/** Draws a quiz (decision 0452): Sikai's lesson page passes its own; the documentation has none. */
export type RenderQuiz = (quiz: LearnQuizBlock) => ReactNode;

/** Draws an exercise's expected change (decision 0453): Sikai's lesson page passes its own; the documentation has none. */
export type RenderChange = (change: LearnChangeBlock) => ReactNode;

/** Draws a flow (decision 0467): Sikai's lesson page passes its own; the documentation has none. */
export type RenderFlow = (flow: LearnFlowBlock) => ReactNode;

/** Draws a glossary (decision 0467): Sikai's lesson page passes its own; the documentation has none. */
export type RenderGlossary = (glossary: LearnGlossaryBlock) => ReactNode;

/** What only Sikai's lessons hold, each drawn by Sikai's page: quizzes, an exercise's changes, flows and glossaries. */
type Own = {
	quiz?: RenderQuiz | undefined;
	change?: RenderChange | undefined;
	flow?: RenderFlow | undefined;
	glossary?: RenderGlossary | undefined;
};

/** Inline runs: code, bold, links (to a web page or an anchor; a repository path shows as code). */
export function Inline({ runs }: { runs: ReadonlyArray<LearnInline> }) {
	return runs.map((run, index) => {
		const key = `${index}-${run.kind}`;
		switch (run.kind) {
			case "code":
				return (
					<code key={key} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] wrap-anywhere">
						{run.text}
					</code>
				);
			case "strong":
				return <strong key={key}>{run.text}</strong>;
			case "link":
				return /^(https?:|#|\/)/.test(run.href) ? (
					<a key={key} href={run.href} className="underline underline-offset-2 hover:text-primary">
						{run.text}
					</a>
				) : (
					<code key={key} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] wrap-anywhere">
						{run.href}
					</code>
				);
			default:
				return run.text;
		}
	});
}

function Block({ block, quiz, change, flow, glossary }: { block: LearnBlock } & Own): ReactNode {
	switch (block.kind) {
		case "quiz":
			return quiz?.(block) ?? null;
		case "change":
			return change?.(block) ?? null;
		case "flow":
			return flow?.(block) ?? null;
		case "glossary":
			return glossary?.(block) ?? null;
		case "heading":
			return (
				<h3 id={block.id} className="scroll-mt-24 pt-2 font-semibold text-heading">
					{block.text}
				</h3>
			);
		case "paragraph":
			return (
				<p className="max-w-prose">
					<Inline runs={block.text} />
				</p>
			);
		case "quote":
			return (
				<blockquote className="max-w-prose border-l-4 ps-4 text-muted-foreground">
					<Inline runs={block.text} />
				</blockquote>
			);
		case "list": {
			const List = block.ordered ? "ol" : "ul";
			return (
				<List className={`max-w-prose space-y-1 ps-6 ${block.ordered ? "list-decimal" : "list-disc"}`}>
					{block.items.map((item, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: the items are fixed text in a fixed order.
						<li key={index}>
							<Inline runs={item} />
						</li>
					))}
				</List>
			);
		}
		case "table":
			return (
				// biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard (axe scrollable-region-focusable).
				<div tabIndex={0} className="overflow-x-auto rounded-lg border">
					<table className="w-full text-left text-caption">
						<thead className="bg-muted/50">
							<tr>
								{block.head.map((cell, index) => (
									// biome-ignore lint/suspicious/noArrayIndexKey: the columns are fixed.
									<th key={index} scope="col" className="px-3 py-2 font-semibold">
										<Inline runs={cell} />
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{block.rows.map((row, rowIndex) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: the rows are fixed text in a fixed order.
								<tr key={rowIndex} className="border-t align-top">
									{row.map((cell, index) => (
										// biome-ignore lint/suspicious/noArrayIndexKey: the columns are fixed.
										<td key={index} className="px-3 py-2">
											<Inline runs={cell} />
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			);
		default:
			return block.notes && block.source ? (
				<AnnotatedCodeCard
					code={block.code}
					lines={block.lines}
					source={block.source}
					start={block.start}
					notes={block.notes}
				>
					{block.notes.map((note) => (
						<LessonBlocks key={note.from} blocks={note.blocks} />
					))}
				</AnnotatedCodeCard>
			) : (
				<CodeCard code={block.code} lines={block.lines} source={block.source} start={block.start} />
			);
	}
}

/**
 * A run of a lesson's blocks: its introduction, a section's text, or a line note's. `quiz` draws
 * a Sikai quiz, `change` an exercise's expected change, `flow` a flow and `glossary` a glossary;
 * without them (the documentation, whose course has none) those blocks draw nothing.
 */
export function LessonBlocks({ blocks, quiz, change, flow, glossary }: { blocks: ReadonlyArray<LearnBlock> } & Own) {
	return blocks.map((block, index) => (
		// biome-ignore lint/suspicious/noArrayIndexKey: a lesson's blocks are fixed text in a fixed order.
		<Block key={index} block={block} quiz={quiz} change={change} flow={flow} glossary={glossary} />
	));
}

/** One section of a lesson: its heading (with a link to itself) and its blocks. */
export function LessonSection({ section }: { section: LearnSection }) {
	return (
		<section id={section.id} aria-labelledby={`${section.id}-title`} className="flex scroll-mt-24 flex-col gap-4">
			<h2 id={`${section.id}-title`} className="group flex items-center gap-2 font-semibold text-title">
				{section.title}
				<a
					href={`#${section.id}`}
					aria-label={m.learn_link_here({ title: section.title })}
					className="text-muted-foreground opacity-60 hover:text-primary hover:opacity-100 focus-visible:opacity-100"
				>
					<LinkIcon className="size-4" aria-hidden />
				</a>
			</h2>
			<LessonBlocks blocks={section.blocks} />
		</section>
	);
}
