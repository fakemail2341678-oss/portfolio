import { Link } from "@tanstack/react-router";
import { LinkIcon } from "lucide-react";
import { CopyButton } from "@/components/data-display/copy-button";
import { DescriptionList } from "@/components/data-display/description-list";
import { Badge } from "@/components/ui/badge";
import type { ExampleSlug } from "@/features/dev/examples/lib/registry";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import type { LearnEntry, LearnEntryKind } from "../schema";
import { CodeCard } from "./code-card";

/** Each kind's badge label, called at render time. */
const KIND_LABELS: Record<LearnEntryKind, () => string> = {
	component: m.learn_kind_component,
	hook: m.learn_kind_hook,
	function: m.learn_kind_function,
	class: m.learn_kind_class,
	constant: m.learn_kind_constant,
	type: m.learn_kind_type,
};

/** How code imports an export: a type with `import type`, tests and scripts by their path. */
const importLine = (entry: LearnEntry) =>
	`import ${entry.kind === "type" ? "type " : ""}{ ${entry.name} } from "${entry.from}";`;

/**
 * One export of the reference: its name (a link to itself), kind, import line, signature, doc
 * comment, and where it lives, which guide explains it, its first use and its live example.
 */
export function EntryCard({ entry }: { entry: LearnEntry }) {
	return (
		<article
			id={entry.id}
			aria-labelledby={`${entry.id}-name`}
			className="flex scroll-mt-24 flex-col gap-3 border-t pt-6"
		>
			<header className="flex flex-wrap items-center gap-2">
				<h3 id={`${entry.id}-name`} className="font-mono font-semibold text-heading">
					{entry.name}
				</h3>
				<Badge variant="secondary">{KIND_LABELS[entry.kind]()}</Badge>
				<a
					href={`#${entry.id}`}
					aria-label={m.learn_link_here({ title: entry.name })}
					className="text-muted-foreground hover:text-primary"
				>
					<LinkIcon className="size-4" aria-hidden />
				</a>
			</header>
			<div className="flex min-w-0 items-center gap-1 rounded-md border bg-muted/40 ps-3">
				<code className="min-w-0 flex-1 truncate font-mono text-caption">{importLine(entry)}</code>
				<CopyButton value={importLine(entry)} label={m.learn_copy_import()} />
			</div>
			<CodeCard code={entry.signature} />
			<div lang="en" className="flex max-w-prose flex-col gap-2">
				{entry.doc.map((part, index) =>
					part.kind === "text" ? (
						// biome-ignore lint/suspicious/noArrayIndexKey: a comment's parts are fixed text in a fixed order.
						<p key={index}>{part.text}</p>
					) : (
						// biome-ignore lint/suspicious/noArrayIndexKey: a comment's parts are fixed text in a fixed order.
						<CodeCard key={index} code={part.code} />
					),
				)}
			</div>
			<DescriptionList
				className="text-caption [&_dd]:min-w-0 [&_dd]:break-words"
				items={[
					{ label: m.learn_source(), value: <span className="font-mono">{`${entry.file}:${entry.line}`}</span> },
					{ label: m.learn_guide(), value: <span className="font-mono">{entry.guide}</span> },
					{ label: m.learn_used_by(), value: formatNumber(entry.usedBy) },
					{
						label: m.learn_example(),
						value:
							entry.examples.length > 0 ? (
								<span className="flex flex-wrap gap-x-3">
									{entry.examples.map((slug) => (
										<Link
											key={slug}
											to={`/dev/examples/${slug as ExampleSlug}`}
											className="underline underline-offset-2 hover:text-primary"
										>
											{`/dev/examples/${slug}`}
										</Link>
									))}
								</span>
							) : (
								m.learn_example_none()
							),
					},
				]}
			/>
			{entry.use ? (
				<div className="flex flex-col gap-1">
					<p className="font-medium text-caption text-muted-foreground">{m.learn_first_use()}</p>
					<CodeCard code={entry.use.code} source={`${entry.use.file}:${entry.use.line}`} />
				</div>
			) : null}
		</article>
	);
}
