import { useId } from "react";
import { type ShortcutExtraRow, ShortcutsList } from "@/components/dialogs/shortcuts-list";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useShortcutLabel, useSingleKeys } from "@/hooks/use-shortcuts";
import { SHORTCUT_KEYS } from "@/lib/shortcuts";
import { m } from "@/paraglide/messages";

/**
 * Every shell's shortcuts dialog (decision 0311), opened with `?` or Mod+/: what is bound
 * right now (`ShortcutsList`), the keys widgets handle themselves (`extra`, then the arrows
 * and Enter of every list, palette and menu, then Escape, which closes any overlay), and the
 * single-key switch (WCAG 2.1.4). A product passes its own description, its widgets' rows and
 * the classes of its look; the title and the rest are the same everywhere (0313).
 */
export function ShortcutsDialog({
	open,
	onOpenChange,
	title = m.shortcuts_title(),
	description = m.shortcuts_description(),
	extra = [],
	titleClassName,
	rowClassName,
	"data-testid": testId = "shortcuts-dialog",
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title?: string;
	description?: string;
	/** Keys a section's widgets handle themselves (a board's moves, a palette's list). */
	extra?: ShortcutExtraRow[];
	titleClassName?: string;
	rowClassName?: string;
	"data-testid"?: string;
}) {
	const close = useShortcutLabel(SHORTCUT_KEYS.close);
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{/* A long list scrolls inside the dialog on a short screen (Taskline lists 15 rows). */}
			<DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md" data-testid={testId}>
				<DialogHeader>
					<DialogTitle className={titleClassName}>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				<ShortcutsList
					rowClassName={rowClassName}
					extraTitle={m.shortcuts_group_widgets()}
					extra={[
						...extra,
						{ keys: ["↑", "↓", "↵"], name: m.shortcuts_action_pick() },
						{ keys: [close], name: m.shortcuts_action_close() },
					]}
				/>
				<SingleKeysSwitch />
			</DialogContent>
		</Dialog>
	);
}

/** The single-key preference's switch, under the list of every shortcuts dialog. */
function SingleKeysSwitch() {
	const { on, set } = useSingleKeys();
	const id = useId();
	return (
		<div className="flex items-start justify-between gap-4 border-t pt-4">
			<div className="flex flex-col gap-1">
				<label htmlFor={id} className="font-medium text-body">
					{m.shortcuts_single_keys()}
				</label>
				<p id={`${id}-hint`} className="text-caption text-muted-foreground">
					{m.shortcuts_single_keys_hint()}
				</p>
			</div>
			<Switch
				id={id}
				checked={on}
				onCheckedChange={set}
				aria-describedby={`${id}-hint`}
				data-testid="single-keys-switch"
			/>
		</div>
	);
}
