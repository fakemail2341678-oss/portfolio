import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { LockIcon, PencilIcon, PlusIcon, UsersIcon } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { EmptyState } from "@/components/page/empty-state";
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
import { Switch } from "@/components/ui/switch";
import { useSession } from "@/hooks/use-session";
import { deleteRows, insertRows, updateRows } from "@/lib/crud/collection";
import { newId } from "@/lib/crud/write";
import type { RefusedSave } from "@/lib/crud/write-endings";
import { isAppError } from "@/lib/errors";
import { formatNumber } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { marqueeLibraryKeys } from "../../keys";
import { marqueeProfilesQueryOptions } from "../../library/queries";
import { MARQUEE_PATHS, marqueeLinks } from "../../links";
import { INSET } from "../../title/components/title-section";
import { marqueeProfileRows } from "../collection";
import { pinDigits } from "../lib/pin";
import { marqueeProfilesMutations } from "../queries";
import type { ProfileInput, ProfileSummary, ProfilesData } from "../types";
import { ProfileAvatar } from "./profile-avatar";
import { ProfileFormDialog } from "./profile-form";

/**
 * Who's watching (PLAN Task 67, decision 0240): the profiles to pick from, a PIN for a
 * locked one, and, from a profile that isn't a kids' one, adding, changing and deleting
 * them, plus the account's email digest. Noindex. Picking reloads Marquee as that profile,
 * because every list on every page may change with it (a kids' cap, a region).
 */

const focusRing = "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** Every cached answer may differ for another profile, so Marquee starts again from its home. */
function useSwitch() {
	const router = useRouter();
	// The address as the browser shows it, in the page's language.
	return () => window.location.assign(router.buildLocation(marqueeLinks.home()).publicHref);
}

function PinDialog({
	profile,
	onOpenChange,
	onOpened,
}: {
	profile: ProfileSummary | null;
	onOpenChange: (open: boolean) => void;
	onOpened: () => void;
}) {
	const [pin, setPin] = useState("");
	const [error, setError] = useState<string | null>(null);
	// A credential: it waits (PLAN 15.6), and a wrong PIN is said under the field, not in a toast.
	const opening = useCrudMutation(marqueeProfilesMutations.open(), {
		invalidate: [],
		onFailure: (caught) => {
			const field = isAppError(caught) ? caught.fieldErrors?.pin?.[0] : undefined;
			setError(field ?? errorMessage(caught));
			setPin("");
		},
	});
	const pending = opening.isPending;
	const submit = (event: FormEvent) => {
		event.preventDefault();
		if (!profile) return;
		setError(null);
		opening.mutate({ id: profile.id, pin }, { onSuccess: onOpened });
	};
	return (
		<Dialog
			open={profile !== null}
			onOpenChange={(open) => {
				if (!open) {
					setPin("");
					setError(null);
				}
				onOpenChange(open);
			}}
		>
			<DialogContent className="sm:max-w-sm" data-testid="pin-dialog">
				<DialogHeader>
					<DialogTitle>{m.marquee_profile_pin_ask_title({ name: profile?.name ?? "" })}</DialogTitle>
					<DialogDescription>{m.marquee_profile_pin_ask()}</DialogDescription>
				</DialogHeader>
				<form method="post" className="flex flex-col gap-4" onSubmit={submit}>
					<div className="flex flex-col gap-1.5">
						<Label htmlFor="pin-entry">{m.marquee_profile_pin()}</Label>
						<Input
							id="pin-entry"
							inputMode="numeric"
							autoComplete="off"
							maxLength={4}
							value={pin}
							onChange={(event) => setPin(pinDigits(event.target.value))}
							aria-invalid={error ? true : undefined}
							aria-describedby={error ? "pin-error" : undefined}
							className="w-32 tracking-[0.5em]"
							autoFocus
							data-testid="pin-entry"
						/>
						<p id="pin-error" role="alert" className="min-h-5 text-destructive text-sm">
							{error}
						</p>
					</div>
					<DialogFooter>
						<Button type="submit" disabled={pin.length !== 4 || pending} data-testid="pin-submit">
							{m.marquee_profile_pin_open()}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

function ProfileTile({
	profile,
	active,
	managing,
	onPick,
	onEdit,
}: {
	profile: ProfileSummary;
	active: boolean;
	managing: boolean;
	onPick: () => void;
	onEdit: () => void;
}) {
	const facts = [
		profile.kids ? m.marquee_profile_kids_badge() : null,
		active ? m.marquee_profile_active() : null,
	].filter(Boolean);
	return (
		<li className="flex flex-col items-center gap-2" data-testid="profile-tile">
			<button
				type="button"
				onClick={managing ? onEdit : onPick}
				className={cn(
					"pd-press group relative flex flex-col items-center gap-3",
					focusRing,
					active ? null : "text-pd-muted hover:text-pd-ink",
				)}
				aria-current={active ? "true" : undefined}
				data-testid={managing ? "profile-edit" : "profile-pick"}
			>
				<ProfileAvatar
					avatar={profile.avatar}
					name={profile.name}
					size="lg"
					className={cn("size-24 sm:size-28", active ? "ring-2 ring-pd-action" : null)}
				/>
				{managing ? (
					<span className="absolute end-1 top-1 flex size-8 items-center justify-center rounded-none bg-black/60 text-pd-on-picture">
						<PencilIcon aria-hidden className="size-4" />
					</span>
				) : null}
				<span className="flex max-w-32 items-center gap-1 font-medium text-sm">
					{profile.locked ? <LockIcon aria-hidden className="size-3.5 shrink-0" /> : null}
					<span className="truncate">{profile.name}</span>
					{profile.locked ? <span className="sr-only">, {m.marquee_profile_locked()}</span> : null}
					{managing ? <span className="sr-only">, {m.marquee_profile_edit()}</span> : null}
				</span>
			</button>
			<span className="h-4 text-pd-muted text-xs">{facts.join(" · ")}</span>
		</li>
	);
}

function DigestSwitch({ digest }: { digest: boolean }) {
	// Waits (decision 0333): the switch is the change, and nothing else on the page shows it (as 0329's settings).
	const setting = useCrudMutation(marqueeProfilesMutations.setDigest(), {
		invalidate: [marqueeLibraryKeys.profiles(getLocale())],
	});
	const pending = setting.isPending;
	const change = (on: boolean) => setting.mutate({ digest: on, locale: getLocale() });
	return (
		<section aria-labelledby="profiles-account" className="flex flex-col gap-3 border-border border-t pt-6">
			<h2 id="profiles-account" className="pd-display text-pd-head font-bold">
				{m.marquee_profiles_account()}
			</h2>
			<div className="flex items-start gap-3">
				<Switch
					id="profiles-digest"
					checked={digest}
					disabled={pending}
					onCheckedChange={change}
					data-testid="profiles-digest"
				/>
				<div className="flex flex-col gap-1">
					<Label htmlFor="profiles-digest">{m.marquee_profiles_digest()}</Label>
					<p className="max-w-prose text-pd-muted text-sm">{m.marquee_profiles_digest_hint()}</p>
				</div>
			</div>
		</section>
	);
}

/** A profile made in the browser, as its tile shows it until the server's copy comes back. */
const newProfile = ({ id, ...fields }: ProfileInput & { id: string }): ProfileSummary => ({
	id,
	...fields,
	locked: false,
	isDefault: false,
});

type Editing = { profile: ProfileSummary | null; returned?: RefusedSave<ProfileInput> } | null;

function Profiles({ data }: { data: ProfilesData }) {
	const switched = useSwitch();
	const rows = useCrudCollection(marqueeProfileRows);
	// The account's own profile leads, as the server orders it: a profile just added (which the
	// write engine puts first until the server answers) takes its place after it.
	const profiles = [...useLiveRows(rows, data.profiles)].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
	const [managingOn, setManaging] = useState(false);
	// A profile in use just made a kids' one manages nothing: its tiles switch again.
	const managing = data.canManage && managingOn;
	const [locked, setLocked] = useState<ProfileSummary | null>(null);
	const [editing, setEditing] = useState<Editing>(null);
	const invalidate = [marqueeLibraryKeys.all];
	// A new profile, an edit and a delete show at once (decision 0333); a refusal opens the form again.
	const create = useCrudMutation(marqueeProfilesMutations.create(), {
		invalidate,
		optimistic: (input) => insertRows(rows, [newProfile(input)]),
		onFailure: (error, { id: _id, ...values }) => setEditing({ profile: null, returned: { values, error } }),
	});
	const update = useCrudMutation(marqueeProfilesMutations.update(), {
		invalidate,
		optimistic: ({ id, ...fields }) => updateRows(rows, [id], (draft) => Object.assign(draft, fields)),
		onFailure: (error, { id, ...values }) =>
			setEditing({
				profile: rows.get(id) ?? profiles.find((each) => each.id === id) ?? null,
				returned: { values, error },
			}),
	});
	const remove = useCrudMutation(marqueeProfilesMutations.delete(), {
		invalidate,
		optimistic: ({ id }) => deleteRows(rows, [id]),
		undo: ({ name }) => m.marquee_profile_deleted({ name }),
	});
	// Switching is a credential (a locked one takes its PIN): it waits (PLAN 15.6).
	const opening = useCrudMutation(marqueeProfilesMutations.open(), { invalidate: [] });
	const pick = (profile: ProfileSummary) => {
		if (profile.id === data.active) {
			switched();
			return;
		}
		if (profile.locked) {
			setLocked(profile);
			return;
		}
		opening.mutate({ id: profile.id }, { onSuccess: switched });
	};
	const save = (profile: ProfileSummary | null, fields: ProfileInput) => {
		setEditing(null);
		if (profile) {
			// What the profile in use may see changed: every list on every page may with it.
			const sees = (each: { kids: boolean; cap: string | null; region: string | null }) =>
				`${each.kids} ${each.cap} ${each.region}`;
			const reload = profile.id === data.active && sees(profile) !== sees(fields);
			update.mutate({ id: profile.id, ...fields }, reload ? { onSuccess: switched } : {});
		} else create.mutate({ id: newId(), ...fields });
	};
	const canAdd = data.canManage && profiles.length < data.max;
	return (
		<div className="flex flex-col gap-10">
			<ul
				className="flex flex-wrap justify-center gap-x-6 gap-y-8 sm:gap-x-10"
				aria-label={m.marquee_profiles_list_label()}
				data-testid="profiles-list"
			>
				{profiles.map((profile) => (
					<ProfileTile
						key={profile.id}
						profile={profile}
						active={profile.id === data.active}
						managing={managing}
						onPick={() => pick(profile)}
						onEdit={() => setEditing({ profile })}
					/>
				))}
				{managing && canAdd ? (
					<li className="flex flex-col items-center gap-2">
						<button
							type="button"
							onClick={() => setEditing({ profile: null })}
							className={cn("pd-press flex flex-col items-center gap-3 text-pd-muted hover:text-pd-ink", focusRing)}
							data-testid="profile-add"
						>
							<span className="flex size-24 items-center justify-center border border-border border-dashed sm:size-28">
								<PlusIcon aria-hidden className="size-10" />
							</span>
							<span className="font-medium text-sm">{m.marquee_profile_add()}</span>
						</button>
						<span className="h-4" />
					</li>
				) : null}
			</ul>
			<div className="flex flex-col items-center gap-2">
				{data.canManage ? (
					<Button
						variant={managing ? "default" : "outline"}
						onClick={() => setManaging((on) => !on)}
						aria-pressed={managing}
						data-testid="profiles-manage"
					>
						{managing ? m.marquee_profiles_done() : m.marquee_profiles_manage()}
					</Button>
				) : (
					<p className="max-w-prose text-center text-pd-muted text-sm" data-testid="profiles-kids-note">
						{m.marquee_profiles_kids_note()}
					</p>
				)}
				{managing ? (
					<p className="text-pd-muted text-xs">
						{m.marquee_profiles_count({ count: formatNumber(profiles.length), max: formatNumber(data.max) })}
					</p>
				) : null}
			</div>
			{data.digest !== null && data.canManage ? <DigestSwitch digest={data.digest} /> : null}
			<PinDialog profile={locked} onOpenChange={(open) => (open ? null : setLocked(null))} onOpened={switched} />
			{editing ? (
				<ProfileFormDialog
					key={editing.profile?.id ?? "new"}
					open
					onOpenChange={(open) => (open ? null : setEditing(null))}
					profile={editing.profile}
					data={data}
					returned={editing.returned}
					onSubmit={(fields) => save(editing.profile, fields)}
					onDelete={(profile) => {
						setEditing(null);
						remove.mutate({ id: profile.id, name: profile.name });
					}}
				/>
			) : null}
		</div>
	);
}

function SignedIn() {
	const { data } = useSuspenseQuery(marqueeProfilesQueryOptions(getLocale()));
	return <Profiles data={data} />;
}

export function MarqueeProfilesPage() {
	const session = useSession();
	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="marquee-profiles">
			<div
				// width: auth, the picker that asks who is watching before the app, a centred column as signing in is
				className={cn(INSET, "mx-auto flex w-full max-w-4xl flex-col gap-10 pt-10 pb-16")}
			>
				<h1 className="pd-display text-center text-pd-title leading-none [&:lang(ne)]:leading-[1.2]">
					{m.marquee_profiles_title()}
				</h1>
				{session ? (
					<SignedIn />
				) : (
					<EmptyState
						icon={UsersIcon}
						title={m.marquee_profiles_signed_out_title()}
						description={m.marquee_profiles_signed_out()}
						primaryAction={
							<Button asChild>
								<Link {...marqueeLinks.signIn(MARQUEE_PATHS.profiles)}>{m.marquee_sign_in()}</Link>
							</Button>
						}
						secondaryAction={
							<Button asChild variant="ghost">
								<Link {...marqueeLinks.signUp(MARQUEE_PATHS.profiles)}>{m.marquee_sign_up()}</Link>
							</Button>
						}
						data-testid="profiles-signed-out"
					/>
				)}
			</div>
		</main>
	);
}
