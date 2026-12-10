import { Link } from "@tanstack/react-router";
import { SearchIcon } from "lucide-react";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { m } from "@/paraglide/messages";
import { SIKAI_NAME } from "../lib/brand";
import { SearchForm } from "./search-form";
import { SikaiAccountMenu } from "./sikai-account-menu";

/**
 * Sikai's masthead, a steel drawer front (decision 0449): the brass label holder (the course), the
 * search slot (on a phone, a link to the search page), the language and theme, and the account.
 */
export function SikaiHeader() {
	return (
		<header className="sk-masthead print:hidden">
			<div className="flex h-14 w-full items-center gap-2 px-4 sm:gap-3 sm:px-6">
				<Link
					to="/dev/learn"
					className="sk-label ms-2.5 shrink-0 outline-none focus-visible:ring-[3px] focus-visible:ring-sk-brass/70"
				>
					<span className="font-extrabold text-[1.0625rem] leading-6 tracking-tight">{SIKAI_NAME}</span>
					<span lang="ne" className="font-semibold text-sk-muted text-sm leading-6">
						सिकाइ
					</span>
				</Link>
				<SearchForm variant="masthead" className="ms-auto max-lg:hidden" />
				<Button asChild variant="ghost" size="icon" className="ms-auto lg:hidden">
					<Link to="/dev/learn/search" aria-label={m.sikai_search_label()}>
						<SearchIcon aria-hidden />
					</Link>
				</Button>
				<LanguageSwitcher className="max-sm:hidden" />
				<ThemeToggle />
				<SikaiAccountMenu />
			</div>
		</header>
	);
}
