import { ShortcutsDialog } from "@/components/dialogs/shortcuts-dialog";
import { useShortcutLabel } from "@/hooks/use-shortcuts";
import { m } from "@/paraglide/messages";

/**
 * Every keyboard shortcut in Taskline, the kit's dialog (decisions 0311 and 0313) with
 * Taskline's words. The rows below the bound shortcuts are the keys widgets handle themselves:
 * the sidebar's own toggle, the board's moves (a task's handle), the calendar's (Task 51: a
 * day, a week), the timesheet; the kit adds the lists' and the palette's.
 */
export function TasklineShortcutsDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const sidebar = useShortcutLabel("Mod+B");
	return (
		<ShortcutsDialog
			open={open}
			onOpenChange={onOpenChange}
			description={m.taskline_shortcuts_description()}
			extra={[
				{ keys: [sidebar], name: m.taskline_shortcut_sidebar() },
				{ keys: ["Alt", "↑↓←→"], name: m.taskline_shortcut_board_move() },
				{ keys: ["Alt", "←→"], name: m.taskline_shortcut_calendar_day() },
				{ keys: ["Alt", "↑↓"], name: m.taskline_shortcut_calendar_week() },
				{ keys: ["↑↓←→", "↵"], name: m.taskline_shortcut_timesheet() },
			]}
		/>
	);
}
