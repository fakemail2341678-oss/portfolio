import { type FormEvent, useId, useState } from "react";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { errorMessage } from "@/components/errors/error-page";
import { Honeypot } from "@/features/auth/components/bot-check-field";
import { useTurnstile } from "@/features/auth/hooks/use-turnstile";
import { submitContactForm, submitContactMessage } from "@/functions/portfolio-public";
import { AppError, type AppErrorCode, FORM_ERROR_KEY, isAppError } from "@/lib/errors";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import { cn } from "../../lib/cn";
import { CONTACT_MESSAGE_MAX } from "../../schema";
import type { ContactSearch } from "../../search";

const FIELDS = ["name", "email", "message"] as const;
type Field = (typeof FIELDS)[number];

const control =
	"hm-focus w-full border-transparent border-b-2 bg-hm-ground-2 px-4 py-3 text-hm-body transition-colors " +
	"hover:border-hm-muted focus-visible:border-hm-ink aria-invalid:border-hm-accent";

/** Why a form posted before its script ran came back (decision 0343). */
const postedError = (code: AppErrorCode | undefined) => {
	if (code === undefined) return undefined;
	if (code === "VALIDATION") return m.portfolio_contact_form_check();
	// The only refusal of a posted form that isn't its fields: Turnstile, which a page without its
	// script can't pass (a check a post could skip would stop no bot). The address is on the page.
	if (code === "BAD_REQUEST") return m.portfolio_contact_needs_script();
	return errorMessage(new AppError(code, "Contact form refused"));
};

const text = (form: FormData, name: string) => {
	const value = form.get(name);
	return typeof value === "string" ? value : "";
};

/**
 * The contact form (decision 0176): a honeypot, Turnstile when the server has a
 * site key, and the server's rate limit. The server validates; its field errors
 * show under their fields. The message lands in the admin inbox and is emailed
 * to the owner. `method="post"`: a submit before hydration never puts the
 * message in the URL: it posts to submitContactForm, whose answer comes back
 * as `posted` (`?sent=1` or `?error=<code>`, decision 0343).
 */
export function ContactForm({ turnstileSiteKey, posted }: { turnstileSiteKey: string | null; posted: ContactSearch }) {
	const id = useId();
	const captcha = useTurnstile(turnstileSiteKey);
	const [formError, setFormError] = useState(() => postedError(posted.error));
	const [fieldErrors, setFieldErrors] = useState<Partial<Record<Field, string>>>({});
	// Irreversible (it sends an email, PLAN 15.6): no `optimistic`, so the write hook waits for the
	// answer and never sends it twice. Nothing on the page reads a list, so nothing is refreshed.
	const send = useCrudMutation(
		{
			mutationFn: (data: Parameters<typeof submitContactMessage>[0]["data"]) => submitContactMessage({ data }),
			onSuccess: () => captcha.reset(),
		},
		{
			invalidate: [],
			onFailure: (error) => {
				captcha.reset();
				const fields = isAppError(error) ? (error.fieldErrors ?? {}) : {};
				setFieldErrors(
					Object.fromEntries(FIELDS.flatMap((field) => (fields[field]?.[0] ? [[field, fields[field][0]]] : []))),
				);
				const onFields = FIELDS.some((field) => fields[field]?.length);
				setFormError(onFields && !fields[FORM_ERROR_KEY] ? undefined : errorMessage(error));
			},
		},
	);

	const onSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		setFormError(undefined);
		setFieldErrors({});
		if (!captcha.ready) return setFormError(m.auth_error_captcha());
		const form = new FormData(event.currentTarget);
		send.mutate({
			name: text(form, "name"),
			email: text(form, "email"),
			message: text(form, "message"),
			website: text(form, "website"),
			captcha: captcha.token,
			locale: getLocale(),
		});
	};

	if (send.isSuccess || posted.sent === 1) {
		return <output className="block bg-hm-ground-2 px-5 py-4 text-hm-lead">{m.portfolio_contact_form_sent()}</output>;
	}

	const field = (
		name: Field,
		label: string,
		input: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string }) => React.ReactNode,
	) => {
		const error = fieldErrors[name];
		const errorId = `${id}-${name}-error`;
		return (
			<div className="flex flex-col gap-2">
				<label htmlFor={`${id}-${name}`} className="font-semibold">
					{label}
				</label>
				{input({
					id: `${id}-${name}`,
					...(error ? { "aria-invalid": true as const, "aria-describedby": errorId } : {}),
				})}
				{error ? (
					<p id={errorId} className="font-medium text-hm-accent text-hm-small">
						{error}
					</p>
				) : null}
			</div>
		);
	};

	return (
		<form
			method="post"
			action={submitContactForm.url}
			noValidate
			onSubmit={onSubmit}
			className="flex flex-col gap-6"
			aria-labelledby={`${id}-title`}
		>
			<h2 id={`${id}-title`} className="hm-display text-hm-lead">
				{m.portfolio_contact_form_heading()}
			</h2>
			{formError ? (
				<p role="alert" className="bg-hm-ground-2 px-4 py-3 font-medium text-hm-accent text-hm-body">
					{formError}
				</p>
			) : null}
			{field("name", m.portfolio_contact_form_name(), (props) => (
				<input {...props} name="name" autoComplete="name" maxLength={80} className={control} />
			))}
			{field("email", m.portfolio_contact_form_email(), (props) => (
				<input {...props} name="email" type="email" autoComplete="email" maxLength={254} className={control} />
			))}
			{field("message", m.portfolio_contact_form_message(), (props) => (
				<textarea
					{...props}
					name="message"
					rows={6}
					maxLength={CONTACT_MESSAGE_MAX}
					className={cn(control, "resize-y")}
				/>
			))}
			<input type="hidden" name="locale" value={getLocale()} />
			<Honeypot />
			{captcha.element}
			<button type="submit" disabled={send.isPending} className="hm-button self-start disabled:opacity-70">
				{send.isPending ? m.portfolio_contact_form_sending() : m.portfolio_contact_form_send()}
			</button>
		</form>
	);
}
