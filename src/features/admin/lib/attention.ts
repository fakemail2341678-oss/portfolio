import {
	CircleAlertIcon, // @chaal
	FlagIcon, // @marquee
	InboxIcon, // @portfolio
	type LucideIcon,
	MailWarningIcon, // @taskline
} from "lucide-react";
import { m } from "@/paraglide/messages";
import type { AdminPath } from "./sections";

/**
 * A message with no inputs, called when the dashboard renders (so in the reader's language).
 * Typed from a core message: every entry below belongs to a layer, and a template with all of
 * them stripped must still use `m` (tests/unit/strip-markers.test.ts, decision 0331).
 */
type Message = typeof m.dashboard_attention_clear;

/**
 * What the dashboard's "Needs attention" can show (decision 0320): a count of things
 * waiting for an admin, each from its layer and linking to where they are dealt with.
 * The server counts only those whose permission the user holds
 * (`src/server/admin/attention.ts`, a counter per `id`) and sends `{ id, count }`.
 */
export type AttentionItem = {
	id: string;
	label: Message;
	hint: Message;
	icon: LucideIcon;
	to: AdminPath;
};

export const ADMIN_ATTENTION: ReadonlyArray<AttentionItem> = [
	// portfolio:start
	{
		id: "messages",
		label: m.dashboard_attention_messages,
		hint: m.dashboard_attention_messages_hint,
		icon: InboxIcon,
		to: "/admin/portfolio/messages",
	},
	// portfolio:end
	// taskline:start
	{
		id: "taskline-invitations",
		label: m.dashboard_attention_taskline_invitations,
		hint: m.dashboard_attention_taskline_invitations_hint,
		icon: MailWarningIcon,
		to: "/admin/taskline/invitations",
	},
	// taskline:end
	// marquee:start
	{
		id: "marquee-reports",
		label: m.dashboard_attention_marquee_reports,
		hint: m.dashboard_attention_marquee_reports_hint,
		icon: FlagIcon,
		to: "/admin/marquee/reports",
	},
	// marquee:end
	// chaal:start
	{
		id: "chaal-errors",
		label: m.dashboard_attention_chaal_errors,
		hint: m.dashboard_attention_chaal_errors_hint,
		icon: CircleAlertIcon,
		to: "/admin/chaal/health",
	},
	// chaal:end
];
