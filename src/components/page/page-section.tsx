import { type ReactNode, useId } from "react";
import { cn } from "@/lib/utils";

/**
 * A titled part of a page (decision 0313): a <section> named by its <h2>. `hideTitle` keeps
 * the heading for screen readers only (a row of stat cards says what it is by itself);
 * `panel` draws the bordered box charts and short lists sit in; `actions` go on the title's
 * line (a status badge, a link). The page's dashboards are built from these and `StatGrid`.
 *
 *   <PageSection title={m.admin_weeks_title()} panel><BarChart … /></PageSection>
 */
export function PageSection({
	title,
	hideTitle = false,
	panel = false,
	actions,
	className,
	children,
	"data-testid": testId,
}: {
	title: string;
	hideTitle?: boolean;
	panel?: boolean;
	actions?: ReactNode;
	className?: string;
	children: ReactNode;
	"data-testid"?: string;
}) {
	const id = useId();
	const heading = (
		<h2 id={id} className={hideTitle ? "sr-only" : "text-heading"}>
			{title}
		</h2>
	);
	return (
		<section
			aria-labelledby={id}
			className={cn("flex flex-col gap-3", panel && "rounded-lg border p-4", className)}
			data-testid={testId}
		>
			{actions && !hideTitle ? (
				<div className="flex flex-wrap items-center justify-between gap-2">
					{heading}
					{actions}
				</div>
			) : (
				heading
			)}
			{children}
		</section>
	);
}

const STAT_COLUMNS = {
	3: "sm:grid-cols-3",
	4: "sm:grid-cols-2 lg:grid-cols-4",
} as const;

/** A row of `StatCard`s: one column on phones, then three, or two then four. */
export function StatGrid({ columns = 4, children }: { columns?: keyof typeof STAT_COLUMNS; children: ReactNode }) {
	return <div className={cn("grid gap-4", STAT_COLUMNS[columns])}>{children}</div>;
}
