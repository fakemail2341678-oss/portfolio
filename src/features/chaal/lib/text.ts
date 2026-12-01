import { formatNumber } from "@/lib/i18n/intl";

/**
 * A chess figure (a count beside the notation, a distance to mate): Latin digits in both
 * languages, as the notation is written. A count inside a sentence goes through
 * `formatNumber`, and a rating is its plain digits.
 */
export const figure = (value: number) => formatNumber(value, {}, "en");

/** Texts people wrote, each with a key of its own: the same words twice are two. */
export function withKeys(texts: ReadonlyArray<string>): Array<{ key: string; text: string }> {
	const seen = new Map<string, number>();
	return texts.map((text) => {
		const count = seen.get(text) ?? 0;
		seen.set(text, count + 1);
		return { key: `${text}#${count}`, text };
	});
}
