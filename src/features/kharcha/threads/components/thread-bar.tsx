import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon, SearchIcon } from "lucide-react";
import type { ReactNode } from "react";
import { m } from "@/paraglide/messages";
import { kharchaLinks } from "../../links";
import { useKharchaActions } from "../../shell/hooks/use-kharcha-actions";

/** A control on the cloth: 44 px, the thread's yellow ring on focus. */
export const ON_CLOTH =
	"kh-ease grid size-11 shrink-0 place-items-center rounded-md outline-none hover:bg-kh-cloth-deep/70 focus-visible:ring-[3px] focus-visible:ring-kh-thread";

/**
 * A thread's own top bar on a phone (decision 0330, 0291's comp): back to People and the
 * thread's name in the red bar, so a long name has the bar's width instead of truncating in
 * the header under it. It stands in for the shell's wordmark bar, which hides itself while a
 * page holds one (`data-kh-own-bar`, CSS alone, so the server's HTML is already right).
 * Search stays in it; `children` are the page's own controls (a friend's More menu). The
 * name is the page's `<h1>`, kept in the header for screen readers.
 */
export function ThreadBar({ title, children }: { title: string; children?: ReactNode }) {
	const { openPalette } = useKharchaActions();
	return (
		<div
			data-kh-own-bar
			className="sticky top-0 z-20 flex h-13 shrink-0 items-center gap-1 bg-kh-cloth px-1.5 text-kh-on-cloth shadow-[inset_0_-2px_0_var(--kh-thread)] md:hidden print:hidden"
			data-testid="kharcha-thread-bar"
		>
			<Link {...kharchaLinks.people()} className={ON_CLOTH} data-testid="kharcha-thread-back">
				<ChevronLeftIcon className="size-6 rtl:-scale-x-100" aria-hidden />
				<span className="sr-only">{m.kharcha_thread_back()}</span>
			</Link>
			<p className="kh-display min-w-0 flex-1 truncate text-[1.1875rem]" aria-hidden>
				{title}
			</p>
			<button type="button" onClick={openPalette} className={ON_CLOTH} aria-keyshortcuts="Control+K Meta+K">
				<SearchIcon className="size-5" aria-hidden />
				<span className="sr-only">{m.command_open()}</span>
			</button>
			{children}
		</div>
	);
}
