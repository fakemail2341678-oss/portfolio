import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { m } from "@/paraglide/messages";
import { addPasskey } from "../lib/passkeys";
import type { Status } from "./account-section";
import { FormMessage } from "./auth-field";

/**
 * The offer of a passkey right after sign-up (decision 0374), on the page the verification link
 * opens signed in: the session is new, so adding one needs no other sign-in. Named after the
 * browser; the account page lists them, adds more and removes them.
 */
export function PasskeyOfferCard() {
	const [pending, setPending] = useState(false);
	const [status, setStatus] = useState<Status>();

	const add = async () => {
		setPending(true);
		setStatus(undefined);
		const failure = await addPasskey("");
		setPending(false);
		setStatus(failure ? { tone: "error", text: failure } : { tone: "success", text: m.account_passkeys_added() });
	};

	return (
		<Card data-testid="passkey-offer">
			<CardHeader>
				<CardTitle>
					<h2>{m.auth_passkey_offer_title()}</h2>
				</CardTitle>
				<CardDescription>{m.auth_passkey_offer_body()}</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-4">
				{status ? <FormMessage tone={status.tone}>{status.text}</FormMessage> : null}
				{status?.tone === "success" ? null : (
					<Button type="button" variant="outline" className="self-start" disabled={pending} onClick={add}>
						{pending ? m.auth_submitting() : m.account_passkeys_add()}
					</Button>
				)}
			</CardContent>
		</Card>
	);
}
