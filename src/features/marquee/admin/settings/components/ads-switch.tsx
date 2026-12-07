import { useSuspenseQuery } from "@tanstack/react-query";
import { MegaphoneIcon } from "lucide-react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { SwitchCard } from "@/components/page/setting-cards";
import { useCan } from "@/hooks/use-can";
import { adsConfigured } from "@/lib/ads/monetag";
import { m } from "@/paraglide/messages";
import { marqueeKeys } from "../../../keys";
import { marqueeAdminKeys } from "../../keys";
import { marqueeAdminMutations, marqueeSettingsQueryOptions } from "../../queries";

/**
 * The ads' switch (decision 0347): off, no ad script loads on any Marquee page and the push
 * worker unregisters itself, within 30 s on every server, whatever the env configures. Only
 * `marquee:configure` can flip it; everyone else sees its state. Without an ad network in the
 * env it says so, since the switch then changes nothing a visitor sees.
 */
export function AdsSwitch({ className }: { className?: string }) {
	const { data: settings } = useSuspenseQuery(marqueeSettingsQueryOptions());
	const canConfigure = useCan("marquee:configure");
	const set = useCrudMutation(marqueeAdminMutations.setAds(), {
		invalidate: [marqueeAdminKeys.settings(), marqueeKeys.ads()],
	});
	const on = settings.adsEnabled;

	const flip = (enabled: boolean) =>
		set.mutate(enabled, {
			onSuccess: () => toast.success(enabled ? m.marquee_admin_ads_on_toast() : m.marquee_admin_ads_off_toast()),
		});

	return (
		<SwitchCard
			icon={MegaphoneIcon}
			title={on ? m.marquee_admin_ads_on() : m.marquee_admin_ads_off()}
			hint={
				adsConfigured
					? on
						? m.marquee_admin_ads_on_hint()
						: m.marquee_admin_ads_off_hint()
					: m.marquee_admin_ads_unconfigured_hint()
			}
			label={m.marquee_admin_ads_switch()}
			checked={on}
			disabled={!canConfigure || set.isPending}
			onCheckedChange={flip}
			className={className}
			data-testid="marquee-ads"
			switchTestId="marquee-ads-switch"
		/>
	);
}
