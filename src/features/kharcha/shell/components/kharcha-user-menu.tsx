import { DeferredMenu } from "@/components/navigation/deferred-menu";
import { useSession } from "@/hooks/use-session";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { PersonAvatar } from "../../kit/components/person-avatar";
import type { KharchaPerson } from "../../types";

/** Who the menu is for and where it sits: the rail's foot on a laptop, the top bar on a phone. */
export type KharchaUserMenuProps = { person: KharchaPerson | undefined; place: "rail" | "bar" };

const loadMenu = () => import("./kharcha-user-dropdown-menu").then((module) => module.KharchaUserDropdownMenu);

/**
 * The caller's menu: their account (a guest is offered sign-up, which keeps
 * their sample data), their settings (Task 89: categories, tags, methods, rules), the other language, the theme, the admin area when they may enter it,
 * and sign out, back to Kharcha's landing. The trigger is their plate: at the rail's foot on
 * a laptop, in the red top bar on a phone. The menu loads on first use (`DeferredMenu`).
 */
export function KharchaUserMenu({ person, place }: KharchaUserMenuProps) {
	const session = useSession();
	if (!session) return null;
	const guest = session.isAnonymous === true;
	const name = guest ? m.guest_label() : person?.name || session.user.name || session.user.email;
	return (
		<DeferredMenu
			load={loadMenu}
			props={{ person, place }}
			trigger={
				<button
					type="button"
					className={cn(
						"kh-ease grid size-11 place-items-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-kh-thread",
						place === "rail" ? "hover:bg-kh-cloth-deep" : "hover:bg-kh-cloth-deep/70",
					)}
					data-testid="user-menu"
				>
					<PersonAvatar name={name} color={person?.color ?? "gray"} />
					<span className="sr-only">{m.user_menu_label({ name })}</span>
				</button>
			}
		/>
	);
}
