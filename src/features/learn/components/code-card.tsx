import { CopyButton } from "@/components/data-display/copy-button";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import type { LearnToken } from "../schema";

/**
 * A class per token kind, by the index of `LEARN_TOKEN_KINDS` (plain, keyword, string, comment,
 * constant, function, type, property, punctuation). Every colour reads at 4.5:1 on the code's
 * background in both themes (the browser review's axe pass checks it). `tok-<kind>` names the kind
 * for a section's own stylesheet: Sikai's sets code in its own inks (decision 0449).
 */
const TOKEN_CLASSES = [
	"tok-plain",
	"tok-keyword text-violet-700 dark:text-violet-300",
	"tok-string text-emerald-700 dark:text-emerald-300",
	"tok-comment text-muted-foreground italic",
	"tok-constant text-amber-700 dark:text-amber-300",
	"tok-function text-sky-700 dark:text-sky-300",
	"tok-type text-teal-700 dark:text-teal-300",
	"tok-property text-rose-700 dark:text-rose-300",
	"tok-punctuation text-muted-foreground",
];

/** One line of code from its tokens, each in its kind's class; an empty line keeps its height. */
export function LineTokens({ tokens }: { tokens: ReadonlyArray<LearnToken> }) {
	if (tokens.length === 0) return " ";
	return tokens.map(([kind, text], at) => (
		// biome-ignore lint/suspicious/noArrayIndexKey: a line's tokens are fixed text in a fixed order.
		<span key={at} className={TOKEN_CLASSES[kind]}>
			{text}
		</span>
	));
}

/** A block of code's lines as tokens: its own, or (data built before highlighting) each line as plain text. */
export const tokenLines = (code: string, lines?: ReadonlyArray<ReadonlyArray<LearnToken>>) =>
	lines ?? code.split("\n").map((line): LearnToken[] => [[0, line]]);

/**
 * Lines of code from their tokens, each a block, with the file's line numbers beside them when
 * `start` is given (hidden from screen readers and from a selection: the copy button copies the code).
 * Without tokens (data built before highlighting), the plain text. `wrap` breaks long lines instead
 * of scrolling.
 */
export function CodeLines({
	code,
	lines,
	start,
	from = 0,
	to,
	wrap = false,
}: {
	code: string;
	lines?: ReadonlyArray<ReadonlyArray<LearnToken>>;
	start?: number;
	from?: number;
	to?: number;
	wrap?: boolean;
}) {
	const shown = tokenLines(code, lines).slice(from, to);
	return (
		<code className={cn("block", wrap ? "whitespace-pre-wrap wrap-anywhere" : "min-w-max")}>
			{shown.map((tokens, index) => {
				const number = from + index;
				return (
					<span key={number} className="flex">
						{start === undefined ? null : (
							<span aria-hidden className="w-10 shrink-0 select-none pe-4 text-end text-muted-foreground tabular-nums">
								{start + number}
							</span>
						)}
						<span className="min-w-0">
							<LineTokens tokens={tokens} />
						</span>
					</span>
				);
			})}
		</code>
	);
}

/**
 * A block of code, highlighted, with a copy button, and the file it was taken from (with its line
 * numbers) when there is one. The code scrolls sideways inside its own box (focusable, so the
 * keyboard can scroll it too).
 */
export function CodeCard({
	code,
	lines,
	source,
	start,
	className,
}: {
	code: string;
	lines?: ReadonlyArray<ReadonlyArray<LearnToken>>;
	source?: string;
	start?: number;
	className?: string;
}) {
	return (
		<figure className={cn("relative min-w-0 overflow-hidden rounded-lg border bg-muted/40", className)}>
			{source ? (
				<figcaption className="flex items-center justify-between gap-2 border-b px-3 py-1 text-caption text-muted-foreground">
					<span className="truncate font-mono">{source}</span>
					<CopyButton value={code} label={m.learn_copy_code()} />
				</figcaption>
			) : (
				<CopyButton value={code} label={m.learn_copy_code()} className="absolute end-1 top-1" />
			)}
			<pre
				// biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be reachable by keyboard (axe scrollable-region-focusable).
				tabIndex={0}
				className={cn("overflow-x-auto p-3 font-mono text-caption leading-relaxed", !source && "pe-10")}
			>
				<CodeLines code={code} lines={lines} start={start} />
			</pre>
		</figure>
	);
}
