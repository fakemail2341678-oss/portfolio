import { ShortcutsDialog } from "@/components/dialogs/shortcuts-dialog";
import { useShortcutLabel } from "@/hooks/use-shortcuts";
import { SHORTCUT_KEYS } from "@/lib/shortcuts";
import { m } from "@/paraglide/messages";

/**
 * Every keyboard shortcut in Chaal (PLAN 13.6, "Keyboard"), the kit's dialog (decisions 0311
 * and 0313) in Chaal's look, opened with `?`, Mod+/ or from the palette. The shortcuts the page
 * has bound are listed from the registry: the frame's everywhere, the board's (←/→, Home,
 * End, `f`, `/`) on a page with a board, zen (`z`) on a game's page. The keys the board and
 * the evaluation graph handle themselves (their own keyboard models) are listed under them.
 */
export function ChaalShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
	const close = useShortcutLabel(SHORTCUT_KEYS.close);
	return (
		<ShortcutsDialog
			open={open}
			onOpenChange={onOpenChange}
			description={m.chaal_shortcuts_description()}
			extra={[
				{ keys: ["↑↓←→"], name: m.chaal_shortcut_board_squares() },
				{ keys: ["↵", "Space"], name: m.chaal_shortcut_board_pick() },
				{ keys: [close], name: m.chaal_shortcut_board_back() },
				{ keys: ["←→", "Home", "End"], name: m.chaal_shortcut_graph() },
			]}
			titleClassName="ch-display text-ch-head"
			rowClassName="ch-hairline last:border-b-0"
			data-testid="chaal-shortcuts"
		/>
	);
}
