import { Link, type LinkOptions } from "@tanstack/react-router";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { cn } from "@/lib/utils";
import { AUTH_LINK } from "./product-sign-in-page";
import { RegisterForm } from "./register-form";

/**
 * A product's sign-up page (decision 0313): the shared registration in a column of the
 * product's frame. The emailed link verifies the address and continues to `target` (the
 * ?redirect= target, or the product's home); a guest who signs up keeps their data (0186).
 */
export function ProductSignUpPage({
	target,
	turnstileSiteKey,
	signIn,
	signInLabel,
}: {
	/** Where the verified address continues to. */
	target: string;
	/** The Turnstile site key, when a captcha is configured (the loader's auth features). */
	turnstileSiteKey: string | null;
	/** The product's sign-in page, carrying the same ?redirect=. */
	signIn: LinkOptions;
	signInLabel: string;
}) {
	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none">
			<div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
				<RegisterForm
					turnstileSiteKey={turnstileSiteKey}
					verifyPath={`/verify-email?redirect=${encodeURIComponent(target)}`}
					signInLink={
						<Link {...signIn} className={cn("font-medium", AUTH_LINK)}>
							{signInLabel}
						</Link>
					}
				/>
			</div>
		</main>
	);
}
