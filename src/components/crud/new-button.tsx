import { Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { AdminPath } from "@/features/admin/lib/sections";
import type { Permission } from "@/features/rbac/lib/permissions";
import { useCan } from "@/hooks/use-can";

/**
 * "New …" in a list's header and empty state: a link to the create page, for users holding
 * `permission`. The list's C (the key map's create, decision 0311) follows the first one.
 */
export function NewButton({
	to,
	permission,
	children,
}: {
	to: AdminPath;
	permission: Permission;
	children: ReactNode;
}) {
	if (!useCan(permission)) return null;
	return (
		<Button asChild>
			<Link to={to} data-shortcut="create">
				<PlusIcon aria-hidden />
				{children}
			</Link>
		</Button>
	);
}
