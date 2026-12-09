import { DeferredMenu } from "@/components/navigation/deferred-menu";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/stores/use-stores";
import { m } from "@/paraglide/messages";
import { THEME_ICONS, THEME_LABELS } from "./theme";

const loadThemeMenu = () => import("./theme-menu").then((module) => module.ThemeMenu);

/** Light / dark / system picker for the header; its menu loads on first use (`DeferredMenu`). */
export function ThemeToggle() {
	const { theme } = useTheme();
	const Icon = THEME_ICONS[theme];
	return (
		<DeferredMenu
			load={loadThemeMenu}
			props={{}}
			trigger={
				<Button
					variant="ghost"
					size="icon"
					aria-label={`${m.theme_label()}: ${THEME_LABELS[theme]()}`}
					data-testid="theme-toggle"
				>
					<Icon aria-hidden />
				</Button>
			}
		/>
	);
}
