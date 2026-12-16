import { TanStackDevtools } from "@tanstack/react-devtools";
import { FormDevtoolsPanel } from "@tanstack/react-form-devtools";
import { ReactQueryDevtoolsPanel } from "@tanstack/react-query-devtools";
import { ClientOnly, createRootRouteWithContext, HeadContent, redirect, Scripts } from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { Analytics } from "@vercel/analytics/react";
import { lazy, type ReactNode, Suspense } from "react";
import { ErrorPage } from "@/components/errors/error-page";
import { NotFoundPage } from "@/components/errors/not-found-page";
import { HydrationMark } from "@/components/layout/hydration-mark";
import { ConsentBanner, ObservabilitySync } from "@/components/layout/observability";
import { PacingProvider } from "@/components/layout/pacing-provider";
import { SectionWorker } from "@/components/layout/section-worker";
import { ShortcutsProvider } from "@/components/layout/shortcuts-provider";
import { SkipLink } from "@/components/layout/skip-link";
import { preferenceHtmlProps, SystemThemeScript, ThemeSync } from "@/components/layout/theme";
import { ImpersonationBanner } from "@/features/auth/components/impersonation-banner";
import { loadSession } from "@/features/auth/load";
import { ThisPagePanel } from "@/features/learn/components/this-page-panel";
import { useSectionBrand } from "@/hooks/use-section-brand";
import { maintenanceError } from "@/lib/errors";
import { needsOwnDocument } from "@/lib/http/policy-sections";
import {
	APP_ICONS,
	APP_THEME_COLORS,
	brandLinks,
	sectionBrandOf,
	sectionManifestOf,
	sectionTheme,
	type ThemeColors,
} from "@/lib/section-brand";
import { pageTitle } from "@/lib/seo";
import type { Session } from "@/lib/session";
import { skipsSession } from "@/lib/session-scope";
import { setErrorStatus } from "@/lib/start/http-status";
import { readPageRequest } from "@/lib/start/page-request";
import type { ThemePreference } from "@/lib/stores/preferences";
import { useAppearance, useDisplay, usePreferences, usePreferencesStore } from "@/lib/stores/use-stores";
import { m } from "@/paraglide/messages";
import { getLocale, getTextDirection, localizeHref } from "@/paraglide/runtime";
import type { RouterContext } from "@/router";
import appCss from "@/styles/app.css?url";

export const Route = createRootRouteWithContext<RouterContext>()({
	// Fill the session slot for every route. On the server this is a per-request
	// lookup. In the browser it comes from the Query cache while it's fresh (its
	// staleTime), then is fetched again, so route guards never trust a session
	// that expired long ago. Server functions check the session themselves either way.
	// Sections that never read it (staticData.session = "skip": the portfolio) get
	// null without a lookup; navigating on to any other page looks it up again.
	// The page request's id goes in the context for the status pages' reference (server-rendered
	// pages only), and the maintenance switch answers every page with its 503 (decision 0308).
	// A section with its own Content Security Policy opened from outside it is a full load, so the
	// browser gets that policy (decision 0507).
	beforeLoad: async ({
		context,
		matches,
		location,
		preload,
	}): Promise<{ session: Session | null; requestId: string | undefined }> => {
		if (!preload && needsOwnDocument(location.pathname)) {
			throw redirect({ href: location.publicHref, reloadDocument: true });
		}
		const { requestId, maintenance } = await readPageRequest();
		if (maintenance) {
			const error = maintenanceError(requestId);
			await setErrorStatus(error);
			throw error;
		}
		return { session: skipsSession(matches) ? null : await loadSession(context.queryClient), requestId };
	},
	head: ({ matches }) => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			// Default title; child routes override it with pageTitle("…").
			{ title: pageTitle() },
			{ name: "description", content: m.site_description() },
		],
		links: [
			{ rel: "stylesheet", href: appCss },
			// A section that is its own product brings its own icons and manifest (decision 0208).
			...(brandLinks(sectionBrandOf(matches)) ?? [
				...APP_ICONS,
				// An unbranded section installed on its own (/apps) links its manifest instead (0468).
				{ rel: "manifest", href: localizeHref(sectionManifestOf(matches) ?? "/manifest.webmanifest") },
			]),
		],
	}),
	errorComponent: ErrorPage,
	notFoundComponent: NotFoundPage,
	shellComponent: RootDocument,
});

/**
 * Toasts render only in the browser, after hydration, so sonner (about 10 kB gzip) is not
 * part of every page's entry chunk. toast() calls made earlier are replayed when it mounts.
 */
const Toaster = lazy(() => import("@/components/ui/sonner").then((module) => ({ default: module.Toaster })));

/**
 * Browser UI colour: the section's, or Graphite's --background (APP_THEME_COLORS), of the
 * chosen theme, or both for "system" (head() dedupes meta by name).
 */
function ThemeColor({
	theme,
	colors = APP_THEME_COLORS,
}: {
	theme: ThemePreference;
	colors?: ThemeColors | undefined;
}) {
	if (theme !== "system") return <meta name="theme-color" content={colors[theme]} />;
	return (
		<>
			<meta name="theme-color" media="(prefers-color-scheme: light)" content={colors.light} />
			<meta name="theme-color" media="(prefers-color-scheme: dark)" content={colors.dark} />
		</>
	);
}

function RootDocument({ children }: { children: ReactNode }) {
	const locale = getLocale();
	const appearance = useAppearance();
	const display = useDisplay();
	const singleKeys = usePreferences((state) => state.singleKeys);
	const { actions } = usePreferencesStore();
	const brand = useSectionBrand();
	// The theme in force: a branded section may resolve "system" itself (decision 0232).
	const theme = sectionTheme(appearance.theme, brand);
	// A branded section's accent wins over the visitor's (on <html>, so portalled menus match too).
	const accent = brand?.accent ?? appearance.accent;
	return (
		// suppressHydrationWarning: SystemThemeScript may add class="dark" before hydration (this element only).
		<html
			lang={locale}
			dir={getTextDirection(locale)}
			data-section={brand?.id}
			{...preferenceHtmlProps({ ...appearance, ...display, theme, accent })}
			suppressHydrationWarning
		>
			<head>
				<SystemThemeScript />
				<ThemeColor theme={theme} colors={brand?.themeColors} />
				<HeadContent />
			</head>
			<body className="flex min-h-dvh flex-col">
				<SkipLink />
				<ImpersonationBanner />
				<div className="flex flex-1 flex-col">
					<PacingProvider>
						<ShortcutsProvider singleKeys={singleKeys} onSingleKeysChange={actions.setSingleKeys}>
							{children}
						</ShortcutsProvider>
					</PacingProvider>
				</div>
				<ThemeSync theme={theme} />
				<HydrationMark />
				<ObservabilitySync />
				<SectionWorker />
				<ConsentBanner />
				{/* Vercel builds only (vite.config.ts `define`): elsewhere its script would 404. */}
				{import.meta.env.VITE_VERCEL_ANALYTICS === "true" && <Analytics />}
				<ClientOnly>
					<Suspense>
						<Toaster theme={theme} />
					</Suspense>
				</ClientOnly>
				{/* Dev only: @tanstack/devtools-vite removes this and its panels from builds ("This page" too, 0317). */}
				<TanStackDevtools
					config={{ position: "bottom-right" }}
					plugins={[
						{ name: m.learn_panel_title(), render: <ThisPagePanel /> },
						{ name: "TanStack Router", render: <TanStackRouterDevtoolsPanel /> },
						{ name: "TanStack Query", render: <ReactQueryDevtoolsPanel /> },
						{ name: "TanStack Form", render: (_el, props) => <FormDevtoolsPanel {...props} /> },
					]}
				/>
				<Scripts />
			</body>
		</html>
	);
}
