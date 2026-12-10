import { Link } from "@tanstack/react-router";
import { CheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useReturnTo } from "@/hooks/use-return-to";
import { formatDate } from "@/lib/i18n/intl";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { useReadMarks } from "../hooks/use-read-marks";
import { StartGuestButton } from "./sikai-account-menu";

/**
 * A card's date stamp once the learner marked it read (decision 0451): "Read" and the day, in the
 * stamp's violet ink, set a little askew.
 */
export function ReadStamp({ readAt, className, lang }: { readAt: string; className?: string; lang?: string }) {
	return (
		<span lang={lang} className={cn("sk-stamp text-xs leading-5", className)}>
			{m.sikai_read_stamp()}
			<time dateTime={readAt}>{formatDate(readAt)}</time>
		</span>
	);
}

/**
 * The foot of a lesson's card (decision 0451). Signed in (a guest too): "Mark this card read",
 * then the card's date stamp and "Mark unread", one button whose words change, so the focus stays
 * on it; the stamp is announced. Signed out: how to keep your place, with Log in and Start as guest.
 */
export function ReadMark({ lesson }: { lesson: string }) {
	const { userId, marks, setRead } = useReadMarks();
	const returnTo = useReturnTo();
	if (!userId)
		return (
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<p className="max-w-prose text-sk-muted">{m.sikai_read_keep_place()}</p>
				<div className="flex shrink-0 items-center gap-1">
					<Button asChild variant="ghost" size="sm">
						<Link to="/login" search={{ redirect: returnTo }}>
							{m.nav_login()}
						</Link>
					</Button>
					<StartGuestButton testId="sikai-read-start-guest" />
				</div>
			</div>
		);
	const mark = marks.find((each) => each.id === lesson);
	return (
		<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
			<p role="status" className="max-w-prose text-sk-muted">
				{mark ? <ReadStamp readAt={mark.readAt} className="text-sm" /> : m.sikai_read_not_yet()}
			</p>
			<Button
				variant={mark ? "ghost" : "default"}
				className="shrink-0 self-start sm:self-auto"
				onClick={() => setRead(lesson, !mark)}
				data-testid="sikai-read"
			>
				{mark ? null : <CheckIcon aria-hidden />}
				{mark ? m.sikai_read_unmark() : m.sikai_read_mark()}
			</Button>
		</div>
	);
}
