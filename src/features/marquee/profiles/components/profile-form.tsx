import { formOptions } from "@tanstack/react-form";
import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { CrudFormReturned } from "@/components/crud/use-crud-form";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { formValidators, useAppForm } from "@/components/forms";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { RefusedSave } from "@/lib/crud/write-endings";
import { cn } from "@/lib/utils";
import { required } from "@/lib/validation";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";
import { marqueeLibraryKeys } from "../../keys";
import { isKidsCap, KIDS_CAPS } from "../../lib/kids";
import { isProfileAvatar, PROFILE_AVATARS } from "../lib/options";
import { pinDigits } from "../lib/pin";
import { marqueeProfilesMutations } from "../queries";
import type { ProfileInput, ProfileSummary, ProfilesData } from "../types";
import { AVATAR_ICONS } from "./profile-avatar";

/**
 * A profile's form (PLAN Task 67, decision 0240), in a dialog on the profiles page: its
 * name and picture, kids with a cap, the region and players' language (Automatic follows
 * the visitor's country and the page), autoplay, and its PIN lock.
 */

/** Selects can't hold an empty value: "auto" stands for "not chosen". */
const AUTO = "auto";

const formSchema = z.object({
	name: required({ max: 30 }),
	avatar: z.string(),
	kids: z.boolean(),
	cap: z.string(),
	region: z.string(),
	audioLanguage: z.string(),
	autoplay: z.boolean(),
});
type Values = z.input<typeof formSchema>;

const LANGUAGE_NAMES: Readonly<Record<Locale, () => string>> = { en: m.language_en, ne: m.language_ne };

const valuesOf = (profile: ProfileSummary | null): Values => ({
	name: profile?.name ?? "",
	// A profile that chose none keeps its letter; a new one starts on a picture.
	avatar: profile ? (profile.avatar ?? "") : PROFILE_AVATARS[0],
	kids: profile?.kids ?? false,
	cap: profile?.cap ?? AUTO,
	region: profile?.region ?? AUTO,
	audioLanguage: profile?.audioLanguage ?? AUTO,
	autoplay: profile?.autoplay ?? true,
});

const orNull = (value: string) => (value === AUTO || value === "" ? null : value);

/** A new profile's starting values, under a refused create's input. */
const NEW_PROFILE: ProfileSummary = {
	id: "",
	name: "",
	avatar: PROFILE_AVATARS[0],
	kids: false,
	cap: null,
	locked: false,
	region: null,
	audioLanguage: null,
	autoplay: true,
	isDefault: false,
};

const AVATAR_LABELS: Readonly<Record<(typeof PROFILE_AVATARS)[number], () => string>> = {
	sun: m.marquee_avatar_sun,
	moon: m.marquee_avatar_moon,
	star: m.marquee_avatar_star,
	leaf: m.marquee_avatar_leaf,
	wave: m.marquee_avatar_wave,
	flame: m.marquee_avatar_flame,
	cloud: m.marquee_avatar_cloud,
	bolt: m.marquee_avatar_bolt,
};

function AvatarPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
	return (
		<fieldset className="flex flex-col gap-2">
			<legend className="mb-2 font-medium text-sm">{m.marquee_profile_avatar()}</legend>
			<div className="flex flex-wrap gap-2">
				{PROFILE_AVATARS.map((avatar) => {
					const Icon = AVATAR_ICONS[avatar];
					return (
						<label
							key={avatar}
							className={cn(
								"flex size-12 cursor-pointer items-center justify-center bg-pd-ground-2 text-pd-action outline-none has-[:checked]:ring-2 has-[:checked]:ring-pd-action has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
							)}
						>
							<input
								type="radio"
								name="avatar"
								value={avatar}
								checked={value === avatar}
								onChange={() => onChange(avatar)}
								className="sr-only"
							/>
							<Icon aria-hidden className="size-6" />
							<span className="sr-only">{AVATAR_LABELS[avatar]()}</span>
						</label>
					);
				})}
			</div>
		</fieldset>
	);
}

/**
 * The dialog hands its fields to the page (`onSubmit`), whose write hook shows the change at
 * once and closes it (decision 0333); a refusal opens it again with what was typed and why
 * (`returned`). Delete leaves with Undo (`onDelete`), in place of a confirm.
 */
export function ProfileFormDialog({
	open,
	onOpenChange,
	profile,
	data,
	returned,
	onSubmit,
	onDelete,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Null adds a profile. */
	profile: ProfileSummary | null;
	data: ProfilesData;
	/** A refused save of this form: its input and the error, put back on the fields. */
	returned?: RefusedSave<ProfileInput> | undefined;
	onSubmit: (fields: ProfileInput) => void;
	onDelete: (profile: ProfileSummary) => void;
}) {
	const form = useAppForm({
		...formOptions({
			defaultValues: valuesOf(returned ? { ...(profile ?? NEW_PROFILE), ...returned.values } : profile),
			validators: formValidators(formSchema),
		}),
		onSubmit: ({ value }) => {
			const fields: ProfileInput = {
				name: value.name.trim(),
				avatar: isProfileAvatar(value.avatar) ? value.avatar : null,
				kids: value.kids,
				cap: value.kids && isKidsCap(value.cap) ? value.cap : null,
				region: orNull(value.region),
				audioLanguage: (data.languages as ReadonlyArray<string>).includes(value.audioLanguage)
					? (value.audioLanguage as Locale)
					: null,
				autoplay: value.autoplay,
			};
			onSubmit(fields);
		},
	});
	const capOptions = [
		{ value: AUTO, label: m.marquee_profile_cap_default({ cap: data.defaultCap }) },
		...KIDS_CAPS.map((cap) => ({ value: cap, label: cap })),
	];
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" data-testid="profile-dialog">
				<DialogHeader>
					<DialogTitle>
						{profile ? m.marquee_profile_edit_title({ name: profile.name }) : m.marquee_profile_add()}
					</DialogTitle>
					<DialogDescription>{m.marquee_profile_form_description()}</DialogDescription>
				</DialogHeader>
				<form.AppForm>
					<form.Form className="flex flex-col gap-5" data-testid="profile-form">
						<form.FormErrorSummary />
						<form.AppField name="name">
							{(field) => <field.TextField label={m.marquee_profile_name()} maxLength={30} autoComplete="off" />}
						</form.AppField>
						<form.Field name="avatar">
							{(field) => <AvatarPicker value={field.state.value} onChange={(value) => field.handleChange(value)} />}
						</form.Field>
						{profile?.isDefault ? null : (
							<form.AppField name="kids">
								{(field) => (
									<field.SwitchField label={m.marquee_profile_kids()} description={m.marquee_profile_kids_hint()} />
								)}
							</form.AppField>
						)}
						<form.Subscribe selector={(state) => state.values.kids}>
							{(kids) =>
								kids ? (
									<form.AppField name="cap">
										{(field) => (
											<field.SelectField
												label={m.marquee_profile_cap()}
												description={m.marquee_profile_cap_hint()}
												options={capOptions}
											/>
										)}
									</form.AppField>
								) : null
							}
						</form.Subscribe>
						<form.AppField name="region">
							{(field) => (
								<field.SelectField
									label={m.marquee_profile_region()}
									description={m.marquee_profile_region_hint()}
									options={[
										{ value: AUTO, label: m.marquee_profile_automatic() },
										...data.regions.map((region) => ({ value: region.code, label: region.name })),
									]}
								/>
							)}
						</form.AppField>
						<form.AppField name="audioLanguage">
							{(field) => (
								<field.SelectField
									label={m.marquee_profile_audio()}
									description={m.marquee_profile_audio_hint()}
									options={[
										{ value: AUTO, label: m.marquee_profile_automatic() },
										...data.languages.map((language) => ({ value: language, label: LANGUAGE_NAMES[language]() })),
									]}
								/>
							)}
						</form.AppField>
						<form.AppField name="autoplay">
							{(field) => (
								<field.SwitchField
									label={m.marquee_profile_autoplay()}
									description={m.marquee_profile_autoplay_hint()}
								/>
							)}
						</form.AppField>
						<DialogFooter className="gap-2 sm:justify-between">
							{profile && !profile.isDefault ? (
								<Button type="button" variant="ghost" onClick={() => onDelete(profile)} data-testid="profile-delete">
									<Trash2Icon aria-hidden />
									{m.marquee_profile_delete()}
								</Button>
							) : (
								<span />
							)}
							<form.SubmitButton>{profile ? m.crud_save() : m.marquee_profile_add()}</form.SubmitButton>
						</DialogFooter>
					</form.Form>
					<CrudFormReturned crud={{ returned: returned && { error: returned.error, onStale: () => {} }, reloads: 0 }} />
				</form.AppForm>
				{/* Its lock as it is now: the section below changes it while the dialog is open. */}
				{profile ? <PinSection profile={data.profiles.find((each) => each.id === profile.id) ?? profile} /> : null}
			</DialogContent>
		</Dialog>
	);
}

/** The PIN lock: four digits to open the profile from another one. */
function PinSection({ profile }: { profile: Pick<ProfileSummary, "id" | "locked"> }) {
	const [pin, setPin] = useState("");
	// A credential: it waits for the server (PLAN 15.6), which also renews the active profile's cookie.
	const setting = useCrudMutation(marqueeProfilesMutations.setPin(), { invalidate: [marqueeLibraryKeys.all] });
	const pending = setting.isPending;
	const valid = /^\d{4}$/.test(pin);
	const save = (value: string | null) =>
		setting.mutate(
			{ id: profile.id, pin: value },
			{
				onSuccess: () => {
					setPin("");
					toast.success(value ? m.marquee_profile_pin_set_done() : m.marquee_profile_pin_removed());
				},
			},
		);
	return (
		<section aria-labelledby="profile-pin" className="flex flex-col gap-3 border-border border-t pt-5">
			<h3 id="profile-pin" className="font-medium text-sm">
				{m.marquee_profile_pin_heading()}
			</h3>
			<p className="text-pd-muted text-sm">
				{profile.locked ? m.marquee_profile_pin_locked() : m.marquee_profile_pin_hint()}
			</p>
			<div className="flex flex-wrap items-end gap-2">
				<div className="flex flex-col gap-1.5">
					<Label htmlFor="profile-pin-input">
						{profile.locked ? m.marquee_profile_pin_new() : m.marquee_profile_pin()}
					</Label>
					<Input
						id="profile-pin-input"
						inputMode="numeric"
						autoComplete="off"
						maxLength={4}
						pattern="[0-9]{4}"
						value={pin}
						onChange={(event) => setPin(pinDigits(event.target.value))}
						className="w-28 tracking-[0.5em]"
						data-testid="profile-pin-input"
					/>
				</div>
				<Button
					type="button"
					variant="outline"
					onClick={() => save(pin)}
					disabled={!valid || pending}
					data-testid="profile-pin-save"
				>
					{m.marquee_profile_pin_set()}
				</Button>
				{profile.locked ? (
					<Button
						type="button"
						variant="ghost"
						onClick={() => save(null)}
						disabled={pending}
						data-testid="profile-pin-remove"
					>
						{m.marquee_profile_pin_remove()}
					</Button>
				) : null}
			</div>
		</section>
	);
}
