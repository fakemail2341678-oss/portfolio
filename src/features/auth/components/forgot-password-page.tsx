import { getRouteApi, Link } from "@tanstack/react-router";
import { type SubmitEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { AuthField, FormMessage } from "@/features/auth/components/auth-field";
import { captchaFetchOptions, Honeypot, isBot } from "@/features/auth/components/bot-check-field";
import { localizedPath } from "@/features/auth/hooks/use-auth-actions";
import { useTurnstile } from "@/features/auth/hooks/use-turnstile";
import { authErrorMessage, isCaptchaError } from "@/features/auth/lib/errors";
import { field, validateEmail } from "@/features/auth/lib/validation";
import { authClient } from "@/lib/auth-client";
import { m } from "@/paraglide/messages";

const route = getRouteApi("/_auth/forgot-password");

export function ForgotPasswordPage() {
	const { turnstileSiteKey } = route.useLoaderData();
	const captcha = useTurnstile(turnstileSiteKey);
	const [error, setError] = useState<string>();
	const [formError, setFormError] = useState<string>();
	const [sentTo, setSentTo] = useState<string>();
	const [pending, setPending] = useState(false);

	const onSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		const email = field(form, "email").trim();
		const invalid = validateEmail(email);
		setError(invalid);
		setFormError(undefined);
		if (invalid) return;
		if (isBot(form)) return setSentTo(email);
		if (!captcha.ready) return setFormError(m.auth_error_captcha());

		setPending(true);
		const { error: failure } = await authClient.requestPasswordReset({
			email,
			redirectTo: localizedPath("/reset-password"),
			...captchaFetchOptions(captcha.token),
		});
		setPending(false);
		captcha.reset();
		// Same confirmation whether or not the account exists (no enumeration); only rate limits
		// and a refused captcha are shown.
		if (failure?.status === 429 || isCaptchaError(failure)) {
			setFormError(authErrorMessage(failure));
			return;
		}
		setSentTo(email);
	};

	return (
		<>
			<h1 className="font-semibold text-2xl tracking-tight">{m.auth_forgot_title()}</h1>
			{sentTo ? (
				<FormMessage tone="success">{m.auth_forgot_sent({ email: sentTo })}</FormMessage>
			) : (
				<form method="post" noValidate onSubmit={onSubmit} className="flex flex-col gap-4" data-testid="forgot-form">
					<p className="text-muted-foreground">{m.auth_forgot_intro()}</p>
					{formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
					<AuthField name="email" type="email" autoComplete="email" label={m.auth_email_label()} error={error} />
					<Honeypot />
					{captcha.element}
					<Button type="submit" disabled={pending}>
						{pending ? m.auth_submitting() : m.auth_forgot_submit()}
					</Button>
				</form>
			)}
			<Link to="/login" className="text-sm underline underline-offset-4">
				{m.auth_back_to_login()}
			</Link>
		</>
	);
}
