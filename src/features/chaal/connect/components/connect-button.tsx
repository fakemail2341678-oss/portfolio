import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";

/**
 * A Connect (or Reconnect) button with the line under it that says where it goes: the next
 * page is another site's sign-in, so the visitor learns which one to expect and check
 * (Task 60's keep-list, row 1). The pair starts at the left, or centres in a centred block.
 */
export function ConnectButton({ type = "button", ...props }: ComponentProps<typeof Button>) {
	return (
		<div className="flex flex-col items-start gap-1.5 in-[.text-center]:items-center">
			<Button type={type} {...props} />
			<p className="text-ch-muted text-xs">{m.chaal_connect_where()}</p>
		</div>
	);
}
