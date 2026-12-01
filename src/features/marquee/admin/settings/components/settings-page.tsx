import { formOptions } from "@tanstack/react-form";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { RefreshCwIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import { CrudForm, crudFormKey, useCrudForm } from "@/components/crud/use-crud-form";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { formValidators, useAppForm } from "@/components/forms";
import { LocalizedField } from "@/components/forms/fields/localized-fields";
import { FormSection, StickyFormBar } from "@/components/page/form-layout";
import { Page, PageHeader } from "@/components/page/page";
import { ActionCard } from "@/components/page/setting-cards";
import { useCan } from "@/hooks/use-can";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { locales } from "@/paraglide/runtime";
import { KIDS_CAPS } from "../../../lib/kids";
import { marqueeAdminKeys } from "../../keys";
import { marqueeAdminMutations, marqueeSettingsQueryOptions } from "../../queries";
import { type AdminSettings, settingsInputSchema } from "../../schema";
import { AdsSwitch } from "./ads-switch";
import { PlaybackSwitch } from "./playback-switch";

const formSchema = settingsInputSchema.omit({ updatedAt: true });
type Values = z.input<typeof formSchema>;

const LANGUAGE_NAMES: Readonly<Record<(typeof locales)[number], () => string>> = {
	en: m.language_en,
	ne: m.language_ne,
};

function SettingsForm({
	settings,
	onNewer,
}: {
	settings: AdminSettings;
	/** The settings to start over from: what was saved, or the newer ones Reload read. */
	onNewer: (settings: AdminSettings) => void;
}) {
	const queryClient = useQueryClient();
	const { stale: reload, ...rest } = useCrudForm({
		item: { id: "settings", updatedAt: settings.updatedAt },
		toInput: (values: Values) => formSchema.parse(values),
		update: marqueeAdminMutations.updateSettings(),
		invalidate: [marqueeAdminKeys.settings()],
		reload: marqueeAdminKeys.settings(),
		onSaved: onNewer,
	});
	const stale =
		reload &&
		(async () => {
			await reload();
			onNewer(queryClient.getQueryData(marqueeSettingsQueryOptions().queryKey) ?? settings);
		});
	const crud = { ...rest, stale };
	const form = useAppForm({
		...formOptions({
			defaultValues: {
				region: settings.region,
				languages: settings.languages,
				kidsCap: (KIDS_CAPS as ReadonlyArray<string>).includes(settings.kidsCap) ? settings.kidsCap : "PG",
				banner: settings.banner,
			} as Values,
			validators: formValidators(formSchema),
		}),
		...crud.formProps,
	});
	return (
		<CrudForm form={form} crud={crud} data-testid="marquee-settings-form">
			<FormSection
				title={m.marquee_admin_settings_section_catalogue()}
				description={m.marquee_admin_settings_section_catalogue_hint()}
			>
				<form.AppField name="region">
					{(field) => (
						<field.TextField
							label={m.marquee_admin_settings_region()}
							description={m.marquee_admin_settings_region_hint()}
							maxLength={2}
							autoComplete="off"
						/>
					)}
				</form.AppField>
				<form.AppField name="kidsCap">
					{(field) => (
						<field.SelectField
							label={m.marquee_admin_settings_kids_cap()}
							description={m.marquee_admin_settings_kids_cap_hint()}
							options={KIDS_CAPS.map((cap) => ({ value: cap, label: cap }))}
						/>
					)}
				</form.AppField>
				<form.AppField name="languages">
					{(field) => (
						<field.CheckboxGroupField
							label={m.marquee_admin_settings_languages()}
							description={m.marquee_admin_settings_languages_hint()}
							options={locales.map((locale) => ({ value: locale, label: LANGUAGE_NAMES[locale]() }))}
						/>
					)}
				</form.AppField>
			</FormSection>
			<FormSection
				title={m.marquee_admin_settings_section_banner()}
				description={m.marquee_admin_settings_section_banner_hint()}
			>
				<LocalizedField
					form={form}
					fields="banner"
					label={m.marquee_admin_settings_banner()}
					optional
					multiline
					maxLength={200}
				/>
			</FormSection>
			<StickyFormBar submitLabel={m.crud_save()} pendingLabel={m.crud_saving()} />
		</CrudForm>
	);
}

/** Purging bumps the epoch every cache key carries: every TMDB answer is read again. */
function PurgeCard({ settings }: { settings: AdminSettings }) {
	const canConfigure = useCan("marquee:configure");
	const purge = useCrudMutation(marqueeAdminMutations.purgeCache(), { invalidate: [marqueeAdminKeys.settings()] });
	return (
		<ActionCard
			title={m.marquee_admin_purge_heading()}
			description={m.marquee_admin_purge_description()}
			action={
				canConfigure
					? {
							label: m.marquee_admin_purge_action(),
							icon: RefreshCwIcon,
							confirm: {
								title: m.marquee_admin_purge_title(),
								description: m.marquee_admin_purge_body(),
								confirmLabel: m.marquee_admin_purge_confirm(),
							},
							onRun: () => purge.mutate(undefined, { onSuccess: () => toast.success(m.marquee_admin_purge_done()) }),
							pending: purge.isPending,
							"data-testid": "marquee-purge",
						}
					: undefined
			}
			status={
				<p className="text-muted-foreground text-sm" data-testid="marquee-cache-epoch">
					{m.marquee_admin_purge_epoch({ epoch: formatNumber(settings.cacheEpoch) })}
				</p>
			}
		/>
	);
}

/**
 * /admin/marquee/settings (PLAN Task 65, decision 0237): the kill switch, the region TMDB
 * answers for, the kids' cap, the languages players are asked for, the banner, and the
 * cache purge. Admins with only `marquee:read` see it all and change nothing.
 */
export function MarqueeSettingsPage() {
	const { data: settings } = useSuspenseQuery(marqueeSettingsQueryOptions());
	// The form keeps the settings it opened with, whatever another admin or the switches beside it
	// save meanwhile: what's typed stays, and saving over a newer version says so.
	const [opened, setOpened] = useState(settings);
	return (
		<Page width="full" data-testid="marquee-admin-settings">
			<PageHeader title={m.marquee_admin_settings_title()} description={m.marquee_admin_settings_description()} />
			<PlaybackSwitch />
			<AdsSwitch />
			<SettingsForm
				key={crudFormKey({ id: "settings", updatedAt: opened.updatedAt })}
				settings={opened}
				onNewer={setOpened}
			/>
			<PurgeCard settings={settings} />
		</Page>
	);
}
