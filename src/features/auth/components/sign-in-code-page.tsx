import { getRouteApi, Link } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { AuthField, FormMessage } from "@/features/auth/components/auth-field";
import { captchaFetchOptions, Honeypot, isBot } from "@/features/auth/components/bot-check-field";
import { useAuthNavigation } from "@/features/auth/hooks/use-auth-actions";
import { useTurnstile } from "@/features/auth/hooks/use-turnstile";
import { authErrorMessage, isCaptchaError } from "@/features/auth/lib/errors";
import { field, validateEmail, validateOtp } from "@/features/auth/lib/validation";
import { authClient } from "@/lib/auth-client";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";

/** Must match AUTH_LIFETIMES.otpSeconds on the server (src/server/auth/auth.ts). */
const OTP_MINUTES = 5;

const route = getRouteApi("/_auth/sign-in-code");

export function SignInCodePage() {
	const search = route.useSearch();
	const { turnstileSiteKey } = route.useLoaderData();
	const captcha = useTurnstile(turnstileSiteKey);
	const { afterSignIn } = useAuthNavigation();
	const [email, setEmail] = useState<string>();
	const [error, setError] = useState<string>();
	const [formError, setFormError] = useState<string>();
	const [pending, setPending] = useState(false);

	const sendCode = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		const value = field(form, "email").trim();
		const invalid = validateEmail(value);
		setError(invalid);
		setFormError(undefined);
		if (invalid) return;
		if (isBot(form)) return setEmail(value);
		if (!captcha.ready) return setFormError(m.auth_error_captcha());

		setPending(true);
		const { error: failure } = await authClient.emailOtp.sendVerificationOtp({
			email: value,
			type: "sign-in",
			...captchaFetchOptions(captcha.token),
		});
		setPending(false);
		captcha.reset();
		// Only rate limiting and a refused captcha are surfaced; unknown emails get the same
		// "sent" message (no account enumeration).
		if (failure?.status === 429 || isCaptchaError(failure)) {
			setFormError(authErrorMessage(failure));
			return;
		}
		setEmail(value);
	};

	const verify = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (!email) return;
		const otp = field(new FormData(event.currentTarget), "otp").trim();
		const invalid = validateOtp(otp);
		setError(invalid);
		setFormError(undefined);
		if (invalid) return;

		setPending(true);
		const { error: failure } = await authClient.signIn.emailOtp({ email, otp });
		setPending(false);
		if (failure) {
			setFormError(authErrorMessage(failure));
			return;
		}
		await afterSignIn(search.redirect ?? "/account");
	};

	return (
		<>
			<h1 className="font-semibold text-2xl tracking-tight">{m.auth_otp_title()}</h1>
			{formError ? <FormMessage tone="error">{formError}</FormMessage> : null}
			{email ? (
				<form method="post" noValidate onSubmit={verify} className="flex flex-col gap-4" data-testid="otp-verify-form">
					<FormMessage tone="success">{m.auth_otp_sent({ email, minutes: formatNumber(OTP_MINUTES) })}</FormMessage>
					<AuthField
						name="otp"
						label={m.auth_code_label()}
						inputMode="numeric"
						autoComplete="one-time-code"
						pattern="[0-9]{6}"
						maxLength={6}
						error={error}
					/>
					<Button type="submit" disabled={pending}>
						{pending ? m.auth_submitting() : m.auth_otp_verify()}
					</Button>
					<Button type="button" variant="ghost" onClick={() => setEmail(undefined)}>
						{m.auth_otp_change_email()}
					</Button>
				</form>
			) : (
				<form
					method="post"
					noValidate
					onSubmit={sendCode}
					className="flex flex-col gap-4"
					data-testid="otp-request-form"
				>
					<p className="text-muted-foreground">{m.auth_otp_intro()}</p>
					<AuthField name="email" type="email" autoComplete="email" label={m.auth_email_label()} error={error} />
					<Honeypot />
					{captcha.element}
					<Button type="submit" disabled={pending}>
						{pending ? m.auth_submitting() : m.auth_otp_send()}
					</Button>
				</form>
			)}
			<Link to="/login" search={search} className="text-sm underline underline-offset-4">
				{m.auth_password_link()}
			</Link>
		</>
	);
}
