import { Link, type RegisteredRouter, type ValidateLinkOptions } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { Permission } from "@/features/rbac/lib/permissions";
import { useCan } from "@/hooks/use-can";

/** A link to a record, shown as a link only to those who may open it. */
export type RecordLinkProps<TRouter extends RegisteredRouter = RegisteredRouter, TOptions = unknown> = {
	/** Where the record opens (its edit page), type-checked like a Link's props. */
	link: ValidateLinkOptions<TRouter, TOptions>;
	children: ReactNode;
	/** A second, quieter line under the name (a slug, an address). */
	detail?: ReactNode;
} & (
	| {
			/** Who may open it: everyone else gets the name as plain text. */
			permission: Permission;
			allowed?: never;
	  }
	| {
			/** Whether this user may open this record, as the server said (a row's `canEdit`, an own-records scope, decision 0444). */
			allowed: boolean;
			permission?: never;
	  }
);

/**
 * A record's name in a list's first column: a link to its page for users who may
 * open it, plain text for the rest (the route refuses them anyway).
 *
 *   cell: (row) => <RecordLink link={{ to: "/admin/test-crud/$id", params: { id: row.id } }} allowed={row.canEdit}>{row.title}</RecordLink>
 *
 * A list whose rows carry no `canEdit` names the permission instead (`permission="portfolio:update"`).
 */
export function RecordLink<TRouter extends RegisteredRouter, TOptions>(
	props: RecordLinkProps<TRouter, TOptions>,
): ReactNode;
/** A link to a record when the user has `permission` (or `allowed` says so), plain text otherwise. */
export function RecordLink({ link, permission, allowed, children, detail }: RecordLinkProps) {
	const can = useCan(...(permission ? [permission] : [])) && (allowed ?? true);
	return (
		<>
			{can ? (
				<Link {...link} className="font-medium underline-offset-4 hover:underline">
					{children}
				</Link>
			) : (
				<span className="font-medium">{children}</span>
			)}
			{detail ? <div className="truncate font-mono text-muted-foreground text-xs">{detail}</div> : null}
		</>
	);
}
