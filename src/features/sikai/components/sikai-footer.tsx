import { Link } from "@tanstack/react-router";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { ConsentSettingsButton } from "@/components/layout/observability";
import { m } from "@/paraglide/messages";

/** Sikai's footer: what the course is, the documentation, the language on a phone, and consent. */
export function SikaiFooter() {
	return (
		<footer className="border-sk-hair border-t print:hidden">
			<div className="flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 text-caption text-sk-muted sm:px-6">
				<p>{m.sikai_footer()}</p>
				<div className="flex flex-wrap items-center gap-4">
					<LanguageSwitcher className="sm:hidden" />
					<Link
						to="/dev/docs"
						className="text-sk-brass-ink underline decoration-sk-brass underline-offset-3 hover:text-sk-ink"
					>
						{m.sikai_footer_docs()}
					</Link>
					<ConsentSettingsButton />
				</div>
			</div>
		</footer>
	);
}
