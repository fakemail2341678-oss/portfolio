import { formatDate } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";

/** A TMDB date (a plain date): read at noon UTC, so no time zone moves it to another day. */
export const formatTmdbDate = (date: string, style: "medium" | "long" = "medium") =>
	formatDate(`${date}T12:00:00Z`, { dateStyle: style });

/** "Coming 18 Dec 2026": a title not out yet, on its card's detail line (decision 0505). */
export const comingLabel = (date: string) => m.marquee_coming_on({ date: formatTmdbDate(date) });
