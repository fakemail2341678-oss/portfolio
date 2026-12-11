import { ExternalLinkIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { m } from "@/paraglide/messages";

/**
 * A link that leaves Chaal for the original of what it shows (a game, a player, a study; Task 62):
 * it opens in a new tab, shows the ↗ icon, and its accessible name ends "(opens in a new tab)". Its
 * label never names the site (decision 0488): the icon and the address say where it goes. Inside
 * `<Button asChild>` the button's props land on the anchor.
 */
export function OriginalLink({
	children,
	rel = "noopener",
	iconClassName,
	...props
}: Omit<ComponentProps<"a">, "target"> & { iconClassName?: string }) {
	return (
		<a {...props} rel={rel} target="_blank">
			<ExternalLinkIcon aria-hidden className={iconClassName} />
			{children}
			<span className="sr-only"> {m.chaal_opens_new_tab()}</span>
		</a>
	);
}
