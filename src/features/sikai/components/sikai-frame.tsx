import { Link, Outlet } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { NotFoundPage } from "@/components/errors/not-found-page";
import { SectionHome } from "@/components/errors/section-home";
import { DbScope } from "@/components/layout/db-scope";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { m } from "@/paraglide/messages";
import { SikaiFooter } from "./sikai-footer";
import { SikaiHeader } from "./sikai-header";

/**
 * Sikai's frame (decision 0449): the steel masthead and the footer around every page, on the
 * drawer's floor. Nothing of the /dev shell. The page renders its <main>.
 */
function SikaiFrame({ children }: { children: ReactNode }) {
	return (
		<div className="flex flex-1 flex-col bg-sk-ground text-sk-ink" data-testid="sikai-frame">
			<NavigationProgress />
			<SikaiHeader />
			<div className="flex flex-1 flex-col">{children}</div>
			<SikaiFooter />
		</div>
	);
}

/** Where Sikai's status pages send people: the course. */
const courseLink = () => <Link to="/dev/learn">{m.sikai_go_home()}</Link>;

/**
 * The `_sikai` layout's component: the frame, with the course as its pages' "home" on errors,
 * and TanStack DB for the learner's read cards (decision 0451).
 */
export function SikaiSection() {
	return (
		<SectionHome link={courseLink()}>
			<DbScope>
				<SikaiFrame>
					<Outlet />
				</SikaiFrame>
			</DbScope>
		</SectionHome>
	);
}

/** A 404 under /dev/learn (a layout's notFoundComponent replaces the layout, so it brings the frame). */
export function SikaiNotFound() {
	return (
		<SectionHome link={courseLink()}>
			<SikaiFrame>
				<NotFoundPage />
			</SikaiFrame>
		</SectionHome>
	);
}
