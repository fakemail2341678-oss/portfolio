import { onlineManager, useQueryErrorResetBoundary } from "@tanstack/react-query";
import { type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { type AppErrorCode, FORM_ERROR_KEY, isAppError } from "@/lib/errors";
import { captureException } from "@/lib/observability/sentry-client";
import { m } from "@/paraglide/messages";
import { StatusPage, type StatusVariant } from "./status-page";

const messages: Record<AppErrorCode, () => string> = {
	BAD_REQUEST: m.error_bad_request,
	VALIDATION: m.error_bad_request,
	UNAUTHORIZED: m.error_unauthorized,
	FORBIDDEN: m.error_forbidden,
	NOT_FOUND: m.error_not_found,
	METHOD_NOT_ALLOWED: m.error_bad_request,
	CONFLICT: m.error_conflict,
	RATE_LIMITED: m.error_rate_limited,
	INTERNAL: m.error_internal,
	UPSTREAM_UNAVAILABLE: m.error_upstream_unavailable,
	TIMEOUT: m.error_timeout,
};

/** Localized user-facing text for any error. Never shows raw error messages. */
export const errorMessage = (error: unknown): string => {
	if (!isAppError(error)) return m.error_internal();
	if (error.reason === "stale") return m.error_stale();
	if (error.reason === "two-factor-required") return m.error_two_factor_required();
	if (error.reason === "session-ended") return m.error_session_ended();
	if (error.reason === "maintenance") return m.error_maintenance();
	if (error.reason === "feature-off") return m.error_feature_off();
	if (error.reason === "lichess-wait") return m.chaal_error_lichess_wait(); // @chaal
	if (error.reason === "lichess-reconnect") return m.chaal_error_lichess_reconnect(); // @chaal
	return error.fieldErrors?.[FORM_ERROR_KEY]?.[0] ?? messages[error.code]();
};

const byCode: Partial<Record<AppErrorCode, StatusVariant>> = {
	UNAUTHORIZED: "unauthorized",
	FORBIDDEN: "forbidden",
	NOT_FOUND: "not-found",
	CONFLICT: "conflict",
	RATE_LIMITED: "rate-limited",
};

/**
 * The page a failure gets (decision 0308): by the error's reason, then its code. An error that
 * is no AppError while the browser is offline is "offline" (the request never left); anything
 * else, a crash or a 5xx, is "internal".
 */
export const statusVariantOf = (error: unknown, online = true): StatusVariant => {
	if (!isAppError(error)) return online ? "internal" : "offline";
	if (error.reason === "session-ended" || error.reason === "maintenance" || error.reason === "feature-off")
		return error.reason;
	return byCode[error.code] ?? "internal";
};

/**
 * Route error boundary: the status page for the error (`statusVariantOf`), with the error's own
 * explanation where it has one, the request id for support, and the way forward that fits: sign
 * in (returning here), go back, or try again, which re-runs loaders and queries.
 */
export function ErrorPage({ error, reset }: ErrorComponentProps) {
	const router = useRouter();
	const queryErrorReset = useQueryErrorResetBoundary();
	const code = isAppError(error) ? error.code : undefined;
	const variant = statusVariantOf(error, typeof window === "undefined" || onlineManager.isOnline());

	// Render/loader errors in the browser. AppErrors are expected or already reported
	// on the server (see sentry.ts); a no-op without a DSN. Offline is not a bug.
	useEffect(() => {
		if (!isAppError(error) && variant !== "offline") captureException(error);
	}, [error, variant]);

	const retry = () => {
		queryErrorReset.reset();
		reset();
		void router.invalidate();
	};

	return (
		<StatusPage
			variant={variant}
			message={variant === "offline" ? undefined : errorMessage(error)}
			code={code}
			requestId={isAppError(error) ? error.requestId : undefined}
			onRetry={retry}
		/>
	);
}
