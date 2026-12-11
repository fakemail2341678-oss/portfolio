import { CirclePauseIcon, MonitorSmartphoneIcon } from "lucide-react";
import { TilePicker } from "@/components/forms/tile-picker";
import { MOTIONS, type MotionPreference, TEXT_SIZES, type TextSizePreference } from "@/lib/stores/preferences";
import { useDisplay } from "@/lib/stores/use-stores";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { AccountSection as Section } from "./account-section";

const TEXT_SIZE_LABELS: Record<TextSizePreference, () => string> = {
	default: m.account_text_size_default,
	large: m.account_text_size_large,
	larger: m.account_text_size_larger,
};
/** The sample's size in each tile, in the same steps as app.css's (100, 112.5, 125 %). */
const TEXT_SIZE_PREVIEW: Record<TextSizePreference, string> = {
	default: "text-[1rem]",
	large: "text-[1.125rem]",
	larger: "text-[1.25rem]",
};
const MOTION_LABELS: Record<MotionPreference, () => string> = {
	system: m.account_motion_system,
	reduce: m.account_motion_reduce,
};
const MOTION_ICONS = { system: MonitorSmartphoneIcon, reduce: CirclePauseIcon } as const;

/**
 * The account page's text size and motion (decision 0477): every signed-in user's, in every
 * section. Each pick applies at once (the store re-renders <html data-text-size> and
 * <html data-motion>) and is kept in a cookie, so the server renders the next page with it.
 * Per browser, like the theme.
 */
export function DisplaySection() {
	const display = useDisplay();
	return (
		<Section id="display" title={m.account_display_title()} description={m.account_display_description()}>
			<div className="flex flex-col gap-6" data-testid="display-section">
				<TilePicker
					legend={m.account_text_size_label()}
					description={m.account_text_size_description()}
					name="text-size"
					options={TEXT_SIZES}
					value={display.textSize}
					onChange={display.setTextSize}
					label={(size) => TEXT_SIZE_LABELS[size]()}
					preview={(size) => (
						<span aria-hidden className={cn("font-semibold leading-none", TEXT_SIZE_PREVIEW[size])}>
							Aa
						</span>
					)}
				/>
				<TilePicker
					legend={m.account_motion_label()}
					description={m.account_motion_description()}
					name="motion"
					options={MOTIONS}
					value={display.motion}
					onChange={display.setMotion}
					label={(motion) => MOTION_LABELS[motion]()}
					preview={(motion) => {
						const Icon = MOTION_ICONS[motion];
						return <Icon className="size-5 text-muted-foreground" aria-hidden />;
					}}
				/>
			</div>
		</Section>
	);
}
