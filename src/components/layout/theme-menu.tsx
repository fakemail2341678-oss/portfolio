import { useId } from "react";
import type { DeferredMenuProps } from "@/components/navigation/deferred-menu";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { THEMES } from "@/lib/stores/preferences";
import { useTheme } from "@/lib/stores/use-stores";
import { m } from "@/paraglide/messages";
import { isTheme, THEME_ICONS, THEME_LABELS } from "./theme";

/** The theme toggle's menu, loaded on first use (`ThemeToggle`, `DeferredMenu`). */
export function ThemeMenu({ trigger, defaultOpen }: DeferredMenuProps) {
	const { theme, setTheme } = useTheme();
	const labelId = useId();
	// Non-modal: a small menu shouldn't aria-hide the page (it closes on Escape or outside click).
	return (
		<DropdownMenu modal={false} defaultOpen={defaultOpen}>
			<DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuLabel id={labelId}>{m.theme_label()}</DropdownMenuLabel>
				<DropdownMenuRadioGroup
					aria-labelledby={labelId}
					value={theme}
					onValueChange={(value) => isTheme(value) && setTheme(value)}
				>
					{THEMES.map((option) => {
						const OptionIcon = THEME_ICONS[option];
						return (
							<DropdownMenuRadioItem key={option} value={option}>
								<OptionIcon aria-hidden />
								{THEME_LABELS[option]()}
							</DropdownMenuRadioItem>
						);
					})}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
