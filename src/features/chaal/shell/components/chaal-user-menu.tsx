import { DeferredMenu } from "@/components/navigation/deferred-menu";
import { Button } from "@/components/ui/button";
import { useChaalConnection } from "@/features/chaal/shell/hooks/use-chaal-connection";
import { useSession } from "@/hooks/use-session";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { type ConnectionState, connectionState } from "../../connect/hooks/use-connect";

/** What each connection state is called, for screen readers and the menu's label. */
export const STATE_TEXT: Readonly<Record<ConnectionState, () => string>> = {
	ok: m.chaal_connection_ok,
	attention: m.chaal_connection_attention,
	none: m.chaal_connection_none,
};

/**
 * The connection's dot (the state is a small dot): ink when Lichess is
 * connected, an open ring when it isn't, a ring in the danger colour when it needs a reconnect.
 */
export function ConnectionDot({ state, className }: { state: ConnectionState; className?: string }) {
	return (
		<span
			aria-hidden
			data-state={state}
			className={cn(
				"inline-block size-2 shrink-0 rounded-full border-[1.5px]",
				state === "ok" && "border-ch-ink bg-ch-ink",
				state === "none" && "border-ch-muted",
				state === "attention" && "border-destructive",
				className,
			)}
		/>
	);
}

const loadMenu = () => import("./chaal-user-dropdown-menu").then((module) => module.ChaalUserDropdownMenu);

/**
 * The top bar's account control: a dot for the Lichess connection and who is
 * here, and a menu with connecting or disconnecting Lichess, the settings, theme, language,
 * the admin area when they may enter it, and signing in or out. Signing out stays in Chaal.
 * The menu loads on first use (`DeferredMenu`).
 */
export function ChaalUserMenu() {
	const session = useSession();
	const connection = useChaalConnection();
	const state = connectionState(connection);
	const guest = session?.isAnonymous === true;
	const member = Boolean(session) && !guest;
	const name = member ? session?.user.name || session?.user.email : null;
	const label = connection?.username ?? name ?? m.chaal_menu_label();
	return (
		<DeferredMenu
			load={loadMenu}
			props={{}}
			trigger={
				<Button
					variant="outline"
					size="sm"
					className="h-9 max-w-32 gap-2 border-ch-ink px-3 font-medium sm:max-w-44"
					data-testid="user-menu"
				>
					<ConnectionDot state={state} />
					<span className="truncate" dir={connection ? "ltr" : undefined}>
						{label}
					</span>
					<span className="sr-only">{`, ${STATE_TEXT[state]()}`}</span>
				</Button>
			}
		/>
	);
}
