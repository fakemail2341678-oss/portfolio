import { useState } from "react";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { signInWithPasskey } from "../lib/passkeys";
import { FormMessage } from "./auth-field";

/**
 * Sign in with a passkey (decision 0374), on every sign-in page under the password form. No
 * address first: the browser offers the site's passkeys on this device, a phone nearby or a
 * security key. The passkey is both factors, so no code step follows.
 */
export function PasskeyButton({ onSignedIn }: { onSignedIn: () => Promise<void> | void }) {
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string>();

	const signIn = async () => {
		setPending(true);
		setError(undefined);
		const failure = await signInWithPasskey();
		setPending(false);
		if (failure) return setError(failure);
		await onSignedIn();
	};

	return (
		<div className="flex flex-col gap-2">
			<Button type="button" variant="outline" onClick={signIn} disabled={pending} data-testid="passkey-sign-in">
				{pending ? m.auth_submitting() : m.auth_passkey_sign_in()}
			</Button>
			{error ? <FormMessage tone="error">{error}</FormMessage> : null}
		</div>
	);
}
