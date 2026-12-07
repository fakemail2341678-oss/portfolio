import { skipToken, useQuery } from "@tanstack/react-query";
import { useMatches, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { ADS_SWITCH_KEY, adsConfigured, removeAds, sectionShowsAds } from "@/lib/ads/monetag";
import {
	analyticsKey,
	analyticsRunning,
	identifyUser,
	resetIdentity,
	startAnalytics,
	stopAnalytics,
	track,
} from "@/lib/observability/analytics";
import { setSentryUser } from "@/lib/observability/sentry-client";
import { usePreferences, usePreferencesStore } from "@/lib/stores/use-stores";
import { m } from "@/paraglide/messages";

/**
 * Keeps Sentry and PostHog in step with the app (renders nothing):
 * - consent "granted" starts PostHog; anything else stops it (and before
 *   consent posthog-js isn't even downloaded);
 * - a pageview per resolved navigation while analytics runs;
 * - real-user Web Vitals (CLS, LCP, INP) once analytics runs (src/lib/observability/web-vitals.ts);
 * - Sentry user (id only) and PostHog identify on login, cleared/reset on logout;
 *   never for a guest session.
 */
export function ObservabilitySync() {
	const router = useRouter();
	const consent = usePreferences((preferences) => preferences.analyticsConsent);
	const session = useSession();
	// Guests (decision 0185) are never identified: they're anonymous visitors to analytics.
	const userId = session && !session.isAnonymous ? session.user.id : null;
	const [running, setRunning] = useState(false);

	useEffect(() => {
		let cancelled = false;
		if (consent === "granted") {
			void startAnalytics().then((client) => {
				if (cancelled || !client) return;
				setRunning(true);
				track("$pageview", { $current_url: window.location.href });
				// Loaded only once analytics runs: web-vitals isn't needed before that.
				void import("@/lib/observability/web-vitals").then(({ startWebVitals }) => startWebVitals());
			});
		} else {
			stopAnalytics();
			setRunning(false);
			// Ads (decision 0301) need the same consent: without it, no push worker stays registered.
			if (adsConfigured) void removeAds();
		}
		return () => {
			cancelled = true;
		};
	}, [consent]);

	useEffect(() => {
		if (!running) return;
		return router.subscribe("onResolved", ({ pathChanged }) => {
			if (pathChanged && analyticsRunning()) track("$pageview", { $current_url: window.location.href });
		});
	}, [router, running]);

	const previousUser = useRef<string | null>(null);
	useEffect(() => {
		// Sentry: the user id helps group errors; no email or name is sent.
		setSentryUser(userId);
		if (running) {
			if (userId) identifyUser(userId);
			else if (previousUser.current) resetIdentity();
		}
		previousUser.current = userId;
	}, [userId, running]);

	return null;
}

/**
 * Asks for consent to analytics and, where a section shows them, ads (decision 0301): one
 * choice, and the text names what is configured. Rendered on the server too: the choice is
 * a cookie, so the banner is present (or absent) from the first byte and the page doesn't
 * shift after hydration. Shown on every page when PostHog is configured, on the pages of a
 * section with ads when only ads are, and never when neither is.
 */
export function ConsentBanner() {
	const consent = usePreferences((preferences) => preferences.analyticsConsent);
	const store = usePreferencesStore();
	// A section's admin may have switched its ads off (ADS_SWITCH_KEY): then the banner says nothing of them.
	// It only reads the cache: skipToken says so (with no queryFn, React Query warns on every render in dev).
	const { data: adsSwitch } = useQuery({ queryKey: ADS_SWITCH_KEY, queryFn: skipToken, enabled: false });
	const switchedOff = adsSwitch === false;
	const adsHere = useMatches({ select: sectionShowsAds }) && !switchedOff;
	if (consent !== "unset" || !(analyticsKey || adsHere)) return null;
	const adsOn = adsConfigured && !switchedOff;
	const body = adsOn ? (analyticsKey ? m.consent_body_ads_analytics() : m.consent_body_ads()) : m.consent_body();
	return (
		<section
			aria-labelledby="consent-title"
			className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 shadow-lg backdrop-blur supports-backdrop-filter:bg-background/80"
			data-testid="consent-banner"
		>
			<div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex flex-col gap-1">
					<h2 id="consent-title" className="font-medium">
						{m.consent_title()}
					</h2>
					<p className="text-muted-foreground text-sm">{body}</p>
				</div>
				<div className="flex shrink-0 gap-2">
					<Button variant="outline" onClick={() => store.actions.setAnalyticsConsent("denied")}>
						{m.consent_decline()}
					</Button>
					<Button onClick={() => store.actions.setAnalyticsConsent("granted")}>
						{adsOn ? m.consent_accept_all() : m.consent_accept()}
					</Button>
				</div>
			</div>
		</section>
	);
}

/** Footer control to revisit the choice (brings the banner back). Hidden without PostHog or ads. */
export function ConsentSettingsButton() {
	const consent = usePreferences((preferences) => preferences.analyticsConsent);
	const store = usePreferencesStore();
	if (!(analyticsKey || adsConfigured) || consent === "unset") return null;
	const granted = consent === "granted";
	return (
		<button
			type="button"
			className="underline-offset-4 hover:underline"
			onClick={() => store.actions.setAnalyticsConsent("unset")}
		>
			{adsConfigured
				? granted
					? m.consent_settings_on_ads()
					: m.consent_settings_off_ads()
				: granted
					? m.consent_settings_on()
					: m.consent_settings_off()}
		</button>
	);
}
