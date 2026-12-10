import { Link, useMatch, useRouter } from "@tanstack/react-router";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { Button } from "@/components/ui/button";
import { useReturnTo } from "@/hooks/use-return-to";
import { m } from "@/paraglide/messages";
import { useInsideMain } from "../layout/use-inside-main";
import { useSectionHome } from "./use-section-home";

/**
 * Every failure's page (decision 0308): one component, a variant per failure. `ErrorPage` picks
 * the variant from the error (`statusVariantOf`), `NotFoundPage` is "not-found", and the static
 * 404 and 500 files say the same in both languages for when the app itself can't answer.
 */
export const STATUS_VARIANTS = [
	"unauthorized",
	"session-ended",
	"forbidden",
	"not-found",
	"conflict",
	"rate-limited",
	"internal",
	"offline",
	"maintenance",
	"feature-off",
] as const;

/** One kind of failure, with its own title, text and way forward. */
export type StatusVariant = (typeof STATUS_VARIANTS)[number];

/** What to do next: sign in (back to this page), go back, try again, or only go home. */
type WayForward = "sign-in" | "sign-in-again" | "back" | "retry" | "home";

const VARIANTS: Record<StatusVariant, { title: () => string; text: () => string; next: WayForward }> = {
	unauthorized: { title: m.error_title_unauthorized, text: m.error_unauthorized, next: "sign-in" },
	"session-ended": { title: m.error_title_session_ended, text: m.error_session_ended, next: "sign-in-again" },
	forbidden: { title: m.error_title_forbidden, text: m.error_forbidden, next: "back" },
	"not-found": { title: m.not_found_title, text: m.not_found_description, next: "home" },
	conflict: { title: m.error_title_conflict, text: m.error_conflict, next: "retry" },
	"rate-limited": { title: m.error_title_rate_limited, text: m.error_rate_limited, next: "retry" },
	internal: { title: m.error_title, text: m.error_internal, next: "retry" },
	offline: { title: m.error_title_offline, text: m.error_offline, next: "retry" },
	maintenance: { title: m.error_title_maintenance, text: m.error_maintenance, next: "retry" },
	"feature-off": { title: m.error_title_feature_off, text: m.error_feature_off, next: "back" },
};

/**
 * A failure's page, in the frame it appears in: the page's `<main>` with an `<h1>`, or a section
 * of it with an `<h2>` below a layout that owns `<main>`. The section's own home link and heading
 * face come from `SectionHome`. The reference is the request's id: the error's own, else the page
 * request's (the root's `beforeLoad`, server-rendered pages only).
 * - `message` replaces the variant's text (an error's own explanation, `errorMessage`);
 * - `code` is the AppError code, kept on the message as `data-error-code` for tests and support;
 * - `onRetry` is how "Try again" re-runs the page (the error boundary's reset); without it, a reload.
 */
export function StatusPage({
	variant,
	message,
	code,
	requestId,
	onRetry,
}: {
	variant: StatusVariant;
	message?: string | undefined;
	code?: string | undefined;
	requestId?: string | undefined;
	onRetry?: (() => void) | undefined;
}) {
	const section = useSectionHome();
	const router = useRouter();
	const returnTo = useReturnTo();
	const pageRequestId = useMatch({ from: "__root__", shouldThrow: false, select: (match) => match.context.requestId });
	const reference = requestId ?? pageRequestId;
	const nested = useInsideMain();
	const Frame = nested ? "section" : "main";
	const { title, text, next } = VARIANTS[variant];
	const isNotFound = variant === "not-found";

	const retry = onRetry ?? (() => window.location.reload());
	// Same markup on the server and the client; whether there is a page to go back to is decided on click.
	const goBack = () => {
		if (router.history.canGoBack()) router.history.back();
		else void router.navigate({ to: "/" });
	};
	const headingClass =
		section?.titleClassName ??
		(nested ? "font-semibold text-xl tracking-tight" : "font-semibold text-2xl tracking-tight");

	return (
		<Frame
			{...(nested ? { "aria-labelledby": "status-page-title" } : MAIN_CONTENT)}
			className={
				nested
					? "flex max-w-xl flex-col items-start gap-4 py-6"
					: "mx-auto flex w-full max-w-xl flex-col items-start gap-4 px-4 py-16"
			}
			data-testid={isNotFound ? "not-found-page" : "error-page"}
			data-status={variant}
		>
			{nested ? (
				<h2 id="status-page-title" className={headingClass}>
					{title()}
				</h2>
			) : (
				<h1 className={headingClass}>{title()}</h1>
			)}
			<p
				className="text-muted-foreground"
				{...(isNotFound ? {} : { role: "alert", "data-error-code": code ?? "UNKNOWN" })}
			>
				{message ?? text()}
			</p>
			{reference ? (
				<p className="font-mono text-muted-foreground text-xs">{m.error_reference({ id: reference })}</p>
			) : null}
			<div className="flex flex-wrap gap-2">
				{next === "sign-in" || next === "sign-in-again" ? (
					<Button asChild>
						<Link
							to="/login"
							search={{
								redirect: returnTo,
								...(next === "sign-in-again" ? { reason: "session-ended" as const } : {}),
							}}
						>
							{next === "sign-in" ? m.error_sign_in() : m.error_sign_in_again()}
						</Link>
					</Button>
				) : next === "back" ? (
					<Button type="button" onClick={goBack}>
						{m.error_go_back()}
					</Button>
				) : next === "retry" ? (
					<Button type="button" onClick={retry}>
						{m.error_retry()}
					</Button>
				) : null}
				<Button asChild variant="outline">
					{section?.link ?? <Link to="/">{m.error_go_home()}</Link>}
				</Button>
			</div>
		</Frame>
	);
}
