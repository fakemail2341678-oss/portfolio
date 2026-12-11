import { getRouteApi, Link } from "@tanstack/react-router";
import { type SubmitEvent, useEffect, useState } from "react";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { AuthField, FormMessage } from "@/features/auth/components/auth-field";
import { CheckEmail } from "@/features/auth/components/check-email-card";
import { PasskeyOfferCard } from "@/features/auth/components/passkey-offer-card";
import { claimGuestDataQuietly } from "@/features/auth/hooks/use-auth-actions";
import { field, validateEmail } from "@/features/auth/lib/validation";
import { landingAfterSignIn } from "@/lib/session";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";

/**
 * Landing page for the emailed verification link. Better Auth verifies the token and
 * redirects here (`?verified=1`, from verifyLanding); on failure it appends
 * ?error=INVALID_TOKEN (or similar). Only the browser that asked for the link arrives
 * signed in (decision 0354); another one is asked to log in. Public, because the
 * first arrives signed in. A guest who signed up here keeps their data (decision
 * 0186): the anonymous plugin moves it when the link opens in the same browser, and
 * this page asks once more in case that browser had lost the guest's session. Signed in, it
 * offers a passkey (decision 0374).
 */

const route = getRouteApi("/_public/verify-email");

export function VerifyEmailPage() {
	const { error, redirect, verified: linkVerified } = route.useSearch();
	const { session } = route.useRouteContext();
	const [resendTo, setResendTo] = useState<string>();
	const [emailError, setEmailError] = useState<string>();
	const verified = !error && session !== null && !session.isAnonymous;
	// The link worked, in a browser it didn't sign in.
	const logInNext = !error && !verified && linkVerified === "1";

	useEffect(() => {
		if (verified) void claimGuestDataQuietly();
	}, [verified]);

	const onResend = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		const email = field(new FormData(event.currentTarget), "email").trim();
		const invalid = validateEmail(email);
		setEmailError(invalid);
		if (!invalid) setResendTo(email);
	};

	if (resendTo) {
		return (
			<main {...MAIN_CONTENT} className="mx-auto w-full max-w-sm px-4 py-16">
				<CheckEmail email={resendTo} />
			</main>
		);
	}

	return (
		<main
			{...MAIN_CONTENT}
			className="mx-auto flex w-full max-w-sm flex-col gap-6 px-4 py-16"
			data-testid="verify-email-page"
		>
			<h1 className="font-semibold text-2xl tracking-tight">{m.auth_verify_title()}</h1>
			{logInNext ? (
				<>
					<FormMessage tone="success">{m.auth_verify_success_log_in()}</FormMessage>
					<Button asChild>
						<Link to="/login" search={redirect ? { redirect } : {}}>
							{m.auth_login_title()}
						</Link>
					</Button>
				</>
			) : !verified ? (
				<>
					<FormMessage tone="error">{m.auth_verify_failed()}</FormMessage>
					<form method="post" noValidate onSubmit={onResend} className="flex flex-col gap-4">
						<AuthField name="email" type="email" autoComplete="email" label={m.auth_email_label()} error={emailError} />
						<Button type="submit" variant="outline">
							{m.auth_resend_verification()}
						</Button>
					</form>
				</>
			) : (
				<>
					<FormMessage tone="success">{m.auth_verify_success()}</FormMessage>
					<Button asChild>
						{redirect ? (
							<a href={localizeHref(redirect)}>{m.auth_continue()}</a>
						) : (
							<a href={localizeHref(landingAfterSignIn(session))}>{m.auth_continue()}</a>
						)}
					</Button>
					<PasskeyOfferCard />
				</>
			)}
		</main>
	);
}
