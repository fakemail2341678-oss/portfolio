import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { InboxIcon } from "lucide-react";
import { type SubmitEvent, useId, useState } from "react";
import { toast } from "sonner";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { PushSwitch } from "@/components/forms/push-switch";
import { Page, PageHeader } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { m } from "@/paraglide/messages";
import { tasklineKeys } from "../../keys";
import { MODE_LABELS, NOTIFY_KIND_LABELS, SENT_KINDS } from "../../lib/notifications";
import { tasklineLinks } from "../../links";
import { notifySettingsQueryOptions, pushSettingsQueryOptions, tasklineMutations } from "../../queries";
import { NOTIFY_MODES, type NotifyKind, type NotifyMode } from "../../types";

const route = getRouteApi("/_taskline/app/taskline/_shell/settings");

/**
 * /app/taskline/settings, "My settings" (Task 50): per kind of notification, an email
 * at once, the daily digest, or nothing; and the language of the emails. A choice
 * equal to the team's default follows the default when the admin changes it. Above them, push
 * on this device (decision 0380): what is emailed at once also shows as a notification there.
 */
export function NotifySettingsPage() {
	const { session } = route.useRouteContext();
	return <NotifySettingsView userId={session.user.id} />;
}

/** The page itself (stories render it without the route). */
export function NotifySettingsView({ userId }: { userId: string }) {
	const { data } = useSuspenseQuery(notifySettingsQueryOptions(userId));
	// Waits (decision 0325): the page's own fields are the change and nothing else shows it, so the
	// save says when it landed.
	const save = useCrudMutation(tasklineMutations.saveNotifySettings(), {
		invalidate: [tasklineKeys.notifySettings(userId)],
	});
	const { data: push } = useSuspenseQuery(pushSettingsQueryOptions(userId));
	const pushWrite = { invalidate: [tasklineKeys.pushSettings(userId)] };
	const addPush = useCrudMutation(tasklineMutations.addPushSubscription(), pushWrite);
	const removePush = useCrudMutation(tasklineMutations.removePushSubscription(), pushWrite);
	const [modes, setModes] = useState<Partial<Record<NotifyKind, NotifyMode>>>(data.modes);
	const [locale, setLocale] = useState(data.locale);
	const id = useId();
	const submit = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		save.mutate({ modes, locale }, { onSuccess: () => toast.success(m.crud_toast_saved()) });
	};
	return (
		<Page width="full" data-testid="taskline-settings">
			<PageHeader
				title={m.taskline_my_settings()}
				description={m.taskline_my_settings_description()}
				actions={
					<Button asChild variant="ghost">
						<Link {...tasklineLinks.inbox()}>
							<InboxIcon aria-hidden />
							{m.taskline_inbox()}
						</Link>
					</Button>
				}
			/>
			{data.member ? null : <p className="text-muted-foreground">{m.taskline_notify_no_member()}</p>}
			{data.email ? null : (
				<p className="rounded-md border bg-warning-subtle px-3 py-2 text-body" data-testid="settings-guest">
					{m.taskline_notify_guest()}
				</p>
			)}
			<PushSwitch
				worker="/app/taskline/sw.js"
				settings={push}
				onAdd={(input) => addPush.mutateAsync(input)}
				onRemove={(input) => removePush.mutateAsync(input)}
				className="rounded-lg border px-4 py-3"
			/>
			<form method="post" onSubmit={submit} className="flex flex-col gap-6" data-testid="notify-form">
				<fieldset className="flex flex-col gap-3">
					<legend className="mb-1 font-medium text-heading">{m.taskline_notify_heading()}</legend>
					<p className="text-body text-muted-foreground">{m.taskline_notify_explain()}</p>
					<div className="flex flex-col divide-y rounded-lg border">
						{SENT_KINDS.map((kind) => (
							<div key={kind} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
								<label htmlFor={`${id}-${kind}`} className="text-body">
									{NOTIFY_KIND_LABELS[kind]()}
								</label>
								<NativeSelect
									id={`${id}-${kind}`}
									value={modes[kind] ?? data.defaults[kind]}
									onChange={(event) => setModes({ ...modes, [kind]: event.target.value as NotifyMode })}
									className="w-56"
									data-testid={`notify-${kind}`}
								>
									{NOTIFY_MODES.map((mode) => (
										<option key={mode} value={mode}>
											{mode === data.defaults[kind]
												? m.taskline_notify_default({ mode: MODE_LABELS[mode]() })
												: MODE_LABELS[mode]()}
										</option>
									))}
								</NativeSelect>
							</div>
						))}
					</div>
				</fieldset>
				<div className="flex flex-col gap-1.5">
					<label htmlFor={`${id}-locale`} className="font-medium text-body">
						{m.taskline_notify_locale()}
					</label>
					<NativeSelect
						id={`${id}-locale`}
						value={locale ?? ""}
						onChange={(event) =>
							setLocale(event.target.value === "en" || event.target.value === "ne" ? event.target.value : null)
						}
						className="w-56"
						data-testid="notify-locale"
					>
						<option value="">{m.taskline_notify_locale_unset()}</option>
						<option value="en" lang="en">
							{m.language_en()}
						</option>
						<option value="ne" lang="ne">
							{m.language_ne()}
						</option>
					</NativeSelect>
				</div>
				<div>
					<Button type="submit" disabled={save.isPending} data-testid="notify-save">
						{save.isPending ? m.crud_saving() : m.crud_save()}
					</Button>
				</div>
			</form>
		</Page>
	);
}
