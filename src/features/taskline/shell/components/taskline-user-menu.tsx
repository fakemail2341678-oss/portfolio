import { ChevronsUpDownIcon } from "lucide-react";
import { UserAvatar } from "@/components/data-display/user-avatar";
import { DeferredMenu } from "@/components/navigation/deferred-menu";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { m } from "@/paraglide/messages";

const loadMenu = () => import("./taskline-user-dropdown-menu").then((module) => module.TasklineUserDropdownMenu);

/**
 * The signed-in user's menu inside Taskline: their Taskline account page (a guest is
 * offered Taskline's sign-up instead), the other language, the admin area when they
 * may enter it, and sign out, which lands on Taskline's own landing.
 * The menu loads on first use (`DeferredMenu`).
 */
export function TasklineUserMenu({ variant = "compact" }: { variant?: "compact" | "sidebar" }) {
	const session = useSession();
	if (!session) return null;
	const guest = session.isAnonymous === true;
	const name = guest ? m.guest_label() : session.user.name;
	const email = guest ? "" : session.user.email;
	return (
		<DeferredMenu
			load={loadMenu}
			props={{ variant }}
			trigger={
				variant === "sidebar" ? (
					<Button
						variant="ghost"
						className="h-auto w-full justify-start gap-2 px-1.5 py-1.5 text-start group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0.5"
						data-testid="user-menu"
					>
						<UserAvatar name={name} email={email} />
						<span className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
							<span className="truncate font-medium text-body leading-5">{name || email}</span>
							<span className="truncate text-caption text-muted-foreground">{email || m.taskline_guest_sandbox()}</span>
						</span>
						<ChevronsUpDownIcon className="text-muted-foreground group-data-[collapsible=icon]:hidden" aria-hidden />
					</Button>
				) : (
					<Button variant="ghost" size="icon" data-testid="user-menu">
						<UserAvatar name={name} email={email} />
						<span className="sr-only">{m.user_menu_label({ name: name || email })}</span>
					</Button>
				)
			}
		/>
	);
}
