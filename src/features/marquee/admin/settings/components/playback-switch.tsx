import { useSuspenseQuery } from "@tanstack/react-query";
import { PowerIcon } from "lucide-react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { useConfirm } from "@/components/dialogs/use-confirm";
import { SwitchCard } from "@/components/page/setting-cards";
import { useCan } from "@/hooks/use-can";
import { m } from "@/paraglide/messages";
import { marqueeAdminKeys } from "../../keys";
import { marqueeAdminMutations, marqueeSettingsQueryOptions } from "../../queries";

/**
 * The kill switch (PLAN 12.2, "Legal"; decision 0237): off, no player loads anywhere in
 * Marquee, within 30 s on every server. Turning it off asks first. On the sources page and
 * the settings page; only `marquee:configure` can flip it, everyone else sees its state.
 */
export function PlaybackSwitch({ className }: { className?: string }) {
	const { data: settings } = useSuspenseQuery(marqueeSettingsQueryOptions());
	const canConfigure = useCan("marquee:configure");
	const confirm = useConfirm();
	const set = useCrudMutation(marqueeAdminMutations.setPlayback(), { invalidate: [marqueeAdminKeys.settings()] });
	const on = settings.playbackEnabled;

	const flip = async (enabled: boolean) => {
		if (!enabled) {
			const confirmed = await confirm({
				destructive: true,
				title: m.marquee_admin_playback_off_title(),
				description: m.marquee_admin_playback_off_body(),
				confirmLabel: m.marquee_admin_playback_off_confirm(),
			});
			if (!confirmed) return;
		}
		set.mutate(enabled, {
			onSuccess: () =>
				toast.success(enabled ? m.marquee_admin_playback_on_toast() : m.marquee_admin_playback_off_toast()),
		});
	};

	return (
		<SwitchCard
			icon={PowerIcon}
			title={on ? m.marquee_admin_playback_on() : m.marquee_admin_playback_off()}
			hint={on ? m.marquee_admin_playback_on_hint() : m.marquee_admin_playback_off_hint()}
			label={m.marquee_admin_playback_switch()}
			checked={on}
			disabled={!canConfigure || set.isPending}
			onCheckedChange={(checked) => void flip(checked)}
			alarm={on ? undefined : "destructive"}
			className={className}
			data-testid="marquee-playback"
			switchTestId="marquee-playback-switch"
		/>
	);
}
