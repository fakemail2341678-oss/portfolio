import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { LogOutIcon, UsersIcon } from "lucide-react";
import { useId } from "react";
import { MAIN_CONTENT } from "@/components/layout/skip-link";
import { SettingsLayout, SettingsNavLink } from "@/components/page/layouts";
import { Button } from "@/components/ui/button";
import { AccountSections } from "@/features/auth/components/account-page";
import { AccountSectionFrameProvider, type AccountSectionProps } from "@/features/auth/components/account-section";
import { accountSecurityQueryOptions } from "@/features/auth/queries";
import { useSignOut } from "@/hooks/use-sign-out";
import { m } from "@/paraglide/messages";
import { MARQUEE_PATHS, marqueeLinks } from "../../links";

const route = getRouteApi("/_marquee/app/marquee/account");

/**
 * One section in Marquee's look: no card (the Masking record's don'ts), a rule above it,
 * and from xl the title and its note in a column beside the form, so a long page scans.
 * The form keeps a form's width (`max-w-xl`); the page around it is the full width.
 */
function MarqueeAccountSection({ id, title, description, children }: AccountSectionProps) {
	const headingId = useId();
	return (
		<section
			id={id}
			aria-labelledby={headingId}
			className="grid scroll-mt-20 gap-4 border-border border-t py-8 first-of-type:border-t-0 first-of-type:pt-0 xl:grid-cols-[17rem_minmax(0,1fr)] xl:gap-12"
		>
			<div className="flex flex-col gap-2">
				<h2 id={headingId} className="pd-display text-balance text-xl leading-tight">
					{title}
				</h2>
				{description ? <p className="max-w-prose text-pd-muted text-sm">{description}</p> : null}
			</div>
			<div className="flex min-w-0 max-w-xl flex-col gap-4">{children}</div>
		</section>
	);
}

/**
 * /app/marquee/account (decisions 0249 and 0334): the shared account page's sections
 * (profile, display, email, password, two-factor, sign-in methods, sessions, data) in Marquee's
 * frame, the full width of the page as the core's is (0309): the heading in the mask with
 * its actions at the end, as a title's lower mask has them, then the sections beside a
 * side navigation (a row that scrolls on phones). Signing out stays in Marquee.
 */
export function MarqueeAccountPage() {
	const { session } = route.useRouteContext();
	const { emailChanged } = route.useSearch();
	const signOut = useSignOut({ signedOutTo: MARQUEE_PATHS.home });
	const { data: security } = useSuspenseQuery(accountSecurityQueryOptions());
	// The route sends visitors and guests elsewhere first.
	if (!session) return null;
	const { user } = session;
	const sections = [
		{ id: "profile", title: m.account_profile_title },
		{ id: "display", title: m.account_display_title },
		{ id: "email", title: m.account_email_title },
		...(security.hasPassword ? [{ id: "password", title: m.account_password_title }] : []),
		{ id: "two-factor", title: m.account_2fa_title },
		{ id: "sign-in-methods", title: m.account_methods_title },
		{ id: "passkeys", title: m.account_passkeys_title },
		{ id: "sessions", title: m.account_sessions_title },
		{ id: "data", title: m.account_data_title },
	];
	return (
		<main {...MAIN_CONTENT} className="flex flex-1 flex-col outline-none" data-testid="account-page">
			<div className="flex flex-col gap-6 bg-pd-mask px-4 pt-10 pb-8 sm:px-6 md:flex-row md:items-end md:justify-between lg:px-8">
				<div className="flex min-w-0 flex-col gap-2">
					<h1 className="pd-display text-pd-title">{m.account_title()}</h1>
					<p className="flex min-w-0 flex-wrap gap-x-3 text-pd-muted">
						<span className="truncate font-medium text-pd-ink">{user.name}</span>
						<span className="truncate" data-testid="account-email">
							{user.email}
						</span>
					</p>
				</div>
				<div className="flex shrink-0 flex-wrap items-center gap-2">
					<Button asChild variant="ghost">
						<Link {...marqueeLinks.profiles()}>
							<UsersIcon aria-hidden />
							{m.marquee_nav_profiles()}
						</Link>
					</Button>
					<Button type="button" variant="outline" onClick={() => void signOut()}>
						<LogOutIcon aria-hidden />
						{m.nav_logout()}
					</Button>
				</div>
			</div>
			<div className="px-4 pt-8 pb-16 sm:px-6 lg:px-8">
				<SettingsLayout
					label={m.account_sections()}
					nav={sections.map((section) => (
						<SettingsNavLink
							key={section.id}
							to="/app/marquee/account"
							hash={section.id}
							activeOptions={{ includeHash: true }}
						>
							{section.title()}
						</SettingsNavLink>
					))}
				>
					<AccountSectionFrameProvider value={MarqueeAccountSection}>
						<AccountSections
							user={user}
							emailChanged={emailChanged === 1}
							twoFactorRequested={false}
							accountPath={MARQUEE_PATHS.account}
						/>
					</AccountSectionFrameProvider>
				</SettingsLayout>
			</div>
		</main>
	);
}
