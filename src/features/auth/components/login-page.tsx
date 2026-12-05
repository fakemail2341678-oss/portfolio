import { getRouteApi, Link } from "@tanstack/react-router";
import { GoogleButton } from "@/features/auth/components/google-button";
import { LoginForm } from "@/features/auth/components/login-form";
import { SessionEndedBanner } from "@/features/auth/components/session-ended-banner";
import { useAuthNavigation } from "@/features/auth/hooks/use-auth-actions";
import { m } from "@/paraglide/messages";

const route = getRouteApi("/_auth/login");

export function LoginPage() {
	const search = route.useSearch();
	const features = route.useLoaderData();
	const { afterSignIn } = useAuthNavigation();

	return (
		<>
			<h1 className="font-semibold text-2xl tracking-tight">{m.auth_login_title()}</h1>
			{search.reason === "session-ended" ? <SessionEndedBanner /> : null}
			<LoginForm onSignedIn={() => afterSignIn(search.redirect)} />
			<div className="flex flex-col gap-2 text-sm">
				<Link to="/forgot-password" className="underline underline-offset-4">
					{m.auth_forgot_link()}
				</Link>
				<Link to="/sign-in-code" search={search} className="underline underline-offset-4">
					{m.auth_otp_link()}
				</Link>
			</div>
			{features.google ? (
				<>
					<p className="text-center text-muted-foreground text-sm">{m.auth_or()}</p>
					{/* Back here signed in, the guard (routes/_auth.tsx) picks the landing. */}
					<GoogleButton redirectTo={search.redirect ?? "/login"} />
				</>
			) : null}
			<p className="text-sm">
				{m.auth_no_account()}{" "}
				<Link to="/register" search={search} className="font-medium underline underline-offset-4">
					{m.auth_register_title()}
				</Link>
			</p>
		</>
	);
}
