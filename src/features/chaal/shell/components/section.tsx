import { Link, Outlet } from "@tanstack/react-router";
import { ConfirmProvider } from "@/components/dialogs/confirm";
import { NotFoundPage } from "@/components/errors/not-found-page";
import { SectionHome } from "@/components/errors/section-home";
import { m } from "@/paraglide/messages";
import { chaalLinks } from "../../links";
import { ChaalFrame } from "./chaal-frame";

/** The status pages' heading in the section's display face (decision 0308). */
const TITLE = "ch-display text-ch-title";

/** Built at render time, so the label is in the request's language. */
const home = () => <Link {...chaalLinks.home()}>{m.chaal_go_home()}</Link>;

/**
 * The `_chaal` layout's component: every page in Chaal's frame, and errors (rendered in
 * the frame, where the page would be) lead back to Chaal's home.
 */
export function ChaalSection() {
	return (
		<SectionHome link={home()} titleClassName={TITLE}>
			{/* Disconnecting asks first. */}
			<ConfirmProvider>
				<ChaalFrame>
					<Outlet />
				</ChaalFrame>
			</ConfirmProvider>
		</SectionHome>
	);
}

/** Chaal's 404 (a layout's notFoundComponent replaces the layout, so it brings the frame). */
export function ChaalNotFound() {
	return (
		<SectionHome link={home()} titleClassName={TITLE}>
			<ConfirmProvider>
				<ChaalFrame>
					<NotFoundPage />
				</ChaalFrame>
			</ConfirmProvider>
		</SectionHome>
	);
}
