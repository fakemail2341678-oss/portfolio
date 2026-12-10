import { CopyButton } from "@/components/data-display/copy-button";
import { LineTokens, tokenLines } from "@/features/learn/components/code-card";
import type { LearnChangeBlock } from "@/features/learn/schema";
import { m } from "@/paraglide/messages";

/** The mark before a line: what the learner does with it. Text, so the change never rests on tint alone. */
const MARKS = { keep: " ", add: "+", remove: "−" } as const;

/**
 * An exercise's expected change (decision 0453): one hunk of a file as the generator's templates and
 * the steps before leave it. Each line is kept, added (`+`, on the selection's tint with a bar at its
 * start) or removed (`−`, struck through), beside its line in the file once changed. Copy takes the
 * added lines. The code scrolls sideways in its own box, which the keyboard can reach.
 */
export function ChangeCard({ block }: { block: LearnChangeBlock }) {
	const tokens = tokenLines(block.code, block.lines);
	const added = block.code
		.split("\n")
		.filter((_, index) => block.ops[index] === "add")
		.join("\n");
	return (
		<figure className="sk-change min-w-0 overflow-hidden">
			<figcaption className="flex items-center justify-between gap-3 border-sk-hair border-b px-3 py-1">
				<span className="min-w-0 truncate font-mono text-sk-muted text-xs">{block.file}</span>
				<span className="flex shrink-0 items-center gap-2">
					<span className="font-mono text-sk-muted text-xs uppercase tracking-wider">{m.sikai_change_label()}</span>
					<CopyButton value={added} label={m.sikai_change_copy()} />
				</span>
			</figcaption>
			<pre
				// biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard (axe scrollable-region-focusable).
				tabIndex={0}
				className="overflow-x-auto py-2 font-mono text-xs leading-relaxed sm:text-sm"
			>
				<code className="block min-w-max">
					{tokens.map((line, index) => {
						const op = block.ops[index] ?? "keep";
						const Text = op === "add" ? "ins" : op === "remove" ? "del" : "span";
						return (
							// biome-ignore lint/suspicious/noArrayIndexKey: a hunk's lines are fixed text in a fixed order.
							<span key={index} data-op={op} className="flex">
								<span aria-hidden className="w-10 shrink-0 select-none pe-2 text-end text-sk-muted tabular-nums">
									{block.numbers[index] ?? ""}
								</span>
								<span className="w-6 shrink-0 select-none text-center">{MARKS[op]}</span>
								<Text className="min-w-0 pe-4">
									<LineTokens tokens={line} />
								</Text>
							</span>
						);
					})}
				</code>
			</pre>
		</figure>
	);
}
