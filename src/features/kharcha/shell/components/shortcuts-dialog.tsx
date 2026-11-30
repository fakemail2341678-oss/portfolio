import { ShortcutsDialog } from "@/components/dialogs/shortcuts-dialog";
import { m } from "@/paraglide/messages";

/**
 * Every keyboard shortcut in Kharcha (PLAN 14.6 "Keyboard first"), the kit's dialog
 * (decisions 0311 and 0313) in Kharcha's type.
 */
export function KharchaShortcutsDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	return (
		<ShortcutsDialog
			open={open}
			onOpenChange={onOpenChange}
			description={m.kharcha_shortcuts_description()}
			titleClassName="kh-display"
		/>
	);
}
