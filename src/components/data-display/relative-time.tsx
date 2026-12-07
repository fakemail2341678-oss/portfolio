import { useMinuteClock } from "@/hooks/use-minute-clock";
import { type DateInput, formatDateTime, formatRelativeTimeFrom } from "@/lib/i18n/intl";

const MINUTE = 60_000;

/**
 * "3 minutes ago" / "३ मिनेट पहिले", with the exact date and time in a tooltip
 * (`title`) and the machine-readable value in `<time dateTime>`.
 *
 * Hydration-safe: the server and the first browser render both use `now`, the
 * time the data was read (a loader's `generatedAt`), so they print the same
 * words. After hydration it follows the browser's clock and updates each minute
 * (useMinuteClock, one timer for the page). A time less than that minute ahead of the clock
 * (something saved since its last tick) is "now", not "in 20 seconds".
 */
export function RelativeTime({
	value,
	now: renderedAt,
	className,
}: {
	value: DateInput;
	now: DateInput;
	className?: string;
}) {
	const current = useMinuteClock(new Date(renderedAt).getTime());
	const at = new Date(value).getTime();
	const now = at > current && at - current < MINUTE ? at : current;
	const iso = new Date(value).toISOString();
	return (
		<time dateTime={iso} title={formatDateTime(value)} className={className}>
			{formatRelativeTimeFrom(value, now)}
		</time>
	);
}
