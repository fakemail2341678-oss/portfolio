import { useQueryClient } from "@tanstack/react-query";
import { type SubmitEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { formatDate } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { authKeys } from "../keys";
import { authErrorMessage } from "../lib/errors";
import { addPasskey } from "../lib/passkeys";
import { field } from "../lib/validation";
import { type AccountPasskey, PASSKEY_NAME_MAX } from "../schema";
import { AccountSection, type Status } from "./account-section";
import { AuthField, FormMessage } from "./auth-field";

const passkeyLabel = (passkey: AccountPasskey) => passkey.name ?? passkey.provider ?? m.account_passkeys_unnamed();

/**
 * The account's passkeys (decision 0374): each with its name, when it was added and whether it is
 * synced, a way to remove it, and a form to add one on this device (named after the browser when
 * left empty). Adding asks for a sign-in made in the last day; removing doesn't, as it only takes
 * a way in away. A passkey sign-in skips the authenticator code, which the section says.
 */
export function PasskeysSection({ passkeys }: { passkeys: ReadonlyArray<AccountPasskey> }) {
	const queryClient = useQueryClient();
	const [status, setStatus] = useState<Status>();
	/** The passkey being removed, or "add", while its request runs. */
	const [pending, setPending] = useState<string>();

	const reload = () => queryClient.invalidateQueries({ queryKey: authKeys.security });

	const add = async (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		const formElement = event.currentTarget;
		setPending("add");
		setStatus(undefined);
		const failure = await addPasskey(field(new FormData(formElement), "passkeyName"));
		setPending(undefined);
		if (failure) return setStatus({ tone: "error", text: failure });
		formElement.reset();
		setStatus({ tone: "success", text: m.account_passkeys_added() });
		await reload();
	};

	const remove = async (id: string) => {
		setPending(id);
		setStatus(undefined);
		const { error } = await authClient.passkey.deletePasskey({ id });
		setPending(undefined);
		if (error) return setStatus({ tone: "error", text: authErrorMessage(error) });
		setStatus({ tone: "success", text: m.account_passkeys_removed() });
		await reload();
	};

	return (
		<AccountSection id="passkeys" title={m.account_passkeys_title()} description={m.account_passkeys_intro()}>
			{status ? <FormMessage tone={status.tone}>{status.text}</FormMessage> : null}
			{passkeys.length === 0 ? (
				<p className="text-muted-foreground text-sm">{m.account_passkeys_none()}</p>
			) : (
				<ul className="flex flex-col divide-y" data-testid="passkey-list">
					{passkeys.map((passkey) => (
						<li key={passkey.id} className="flex items-center justify-between gap-4 py-3">
							<div className="min-w-0 text-sm">
								<p className="truncate font-medium">{passkeyLabel(passkey)}</p>
								<p className="text-muted-foreground">
									{passkey.synced ? m.account_passkeys_synced() : m.account_passkeys_single()}
									{passkey.createdAt
										? ` · ${m.account_passkeys_added_on({ date: formatDate(passkey.createdAt) })}`
										: null}
								</p>
							</div>
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={pending !== undefined}
								aria-label={m.account_passkeys_remove_label({ name: passkeyLabel(passkey) })}
								onClick={() => remove(passkey.id)}
							>
								{m.account_passkeys_remove()}
							</Button>
						</li>
					))}
				</ul>
			)}
			<form method="post" noValidate onSubmit={add} className="flex flex-col gap-4" data-testid="add-passkey-form">
				<AuthField
					name="passkeyName"
					autoComplete="off"
					maxLength={PASSKEY_NAME_MAX}
					label={m.account_passkeys_name_label()}
					description={m.account_passkeys_name_hint()}
				/>
				<Button type="submit" disabled={pending !== undefined} className="self-start">
					{pending === "add" ? m.auth_submitting() : m.account_passkeys_add()}
				</Button>
			</form>
			<p className="text-muted-foreground text-sm">{m.account_passkeys_two_factor()}</p>
		</AccountSection>
	);
}
