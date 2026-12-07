import { Link, type LinkOptions } from "@tanstack/react-router";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { useAuthNavigation } from "../hooks/use-auth-actions";
import { GoogleButton } from "./google-button";
import { LoginForm } from "./login-form";

/** The text links of a product's sign-in and sign-up pages, with a visible focus ring. */
export const AUTH_LINK =
	"underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

/**
 * A product's sign-in page (decision 0313): the shared form (two-factor included), the
 * forgotten-password and emailed-code links, Google when it is configured, and the way to
 * the product's sign-up, in a column of the product's frame. Signing in lands on `target`
 * (the ?redirect= target, or the product's home); from a guest session the guest's data
 * comes along (0186). The product gives its words, its sign-up link and its type's classes.
 */
export function ProductSignInPage({
	title,
	intro,
	target,
	google,
	signUp,
	signUpLabel,
	titleClassName = "font-semibold text-2xl tracking-tight",
	mutedClassName = "text-muted-foreground",
}: {
	title: string;
	intro: string;
	/** Where signing in lands. */
	target: string;
	/** Whether Google sign-in is configured (the loader's auth features). */
	google: boolean;
	/** The product's sign-up page, carrying the same ?redirect=. */
	signUp: LinkOptions;
	signUpLabel: string;
	titleClassName?: string;
	mutedClassName?: string;
}) {
	const { afterSignIn } = useAuthNavigation();
	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none">
			<div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
				<div className="flex flex-col gap-1.5">
					<h1 className={titleClassName}>{title}</h1>
					<p className={mutedClassName}>{intro}</p>
				</div>
				<LoginForm onSignedIn={() => afterSignIn(target)} />
				<div className="flex flex-col gap-2 text-sm">
					<Link to="/forgot-password" className={AUTH_LINK}>
						{m.auth_forgot_link()}
					</Link>
					<Link to="/sign-in-code" search={{ redirect: target }} className={AUTH_LINK}>
						{m.auth_otp_link()}
					</Link>
				</div>
				{google ? (
					<>
						<p className={cn("text-center text-sm", mutedClassName)}>{m.auth_or()}</p>
						<GoogleButton redirectTo={target} />
					</>
				) : null}
				<p className="text-sm">
					{m.auth_no_account()}{" "}
					<Link {...signUp} className={cn("font-medium", AUTH_LINK)}>
						{signUpLabel}
					</Link>
				</p>
			</div>
		</main>
	);
}
