import { useState } from "react";
import { ShortcutsDialog } from "@/components/dialogs/shortcuts-dialog";
import { type ShellShortcuts as ShellKeys, useShellShortcuts } from "@/hooks/use-shortcuts";

/**
 * The key map's shell keys and the shortcuts dialog, for a frame without a palette of its
 * own (the apps, the account pages; decision 0311). Render it once in the frame:
 *
 *   <ShellShortcuts home={() => void navigate({ to: "/apps" })} />
 */
export function ShellShortcuts(keys: Omit<ShellKeys, "help" | "palette">) {
	const [open, setOpen] = useState(false);
	useShellShortcuts({ ...keys, help: () => setOpen(true) });
	return <ShortcutsDialog open={open} onOpenChange={setOpen} />;
}
