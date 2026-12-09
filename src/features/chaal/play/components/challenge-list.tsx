import type { ReactNode } from "react";

/** A titled list of challenges or games on the play hub, with a line when it's empty. */
export function ChallengeList({
	title,
	empty,
	testId,
	children,
}: {
	title: string;
	empty: string;
	testId: string;
	children: ReactNode[];
}) {
	return (
		<section className="flex flex-col" aria-label={title} data-testid={testId}>
			<h3 className="ch-rule pt-3 pb-1 font-semibold text-sm">{title}</h3>
			{children.length === 0 ? (
				<p className="py-3 text-ch-muted text-sm">{empty}</p>
			) : (
				<ul className="flex flex-col">{children}</ul>
			)}
		</section>
	);
}
