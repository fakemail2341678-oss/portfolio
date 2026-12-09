import "@tanstack/react-start/server-only";
import { z } from "zod";

/**
 * Lichess's answers, kept lean: each schema reads only the fields Chaal uses
 * and maps them to its own shape, because the dehydrated state is in the page's HTML.
 * Unknown fields are dropped; a missing optional field becomes null.
 *
 * One file per area sits beside this one; this one holds the fields more than one area reads.
 */

export const color = z.enum(["white", "black"]);

export const named = z.union([z.string(), z.object({ name: z.string().optional(), key: z.string().optional() })]);
export const nameOf = (value: z.output<typeof named> | null | undefined, field: "name" | "key") =>
	typeof value === "string" ? value : (value?.[field] ?? value?.name ?? "");

/** Text a player wrote, kept short: the page shows it as text. */
export const clip = (text: string | null | undefined, max: number) => {
	const trimmed = text?.trim();
	return trimmed ? trimmed.slice(0, max) : null;
};

/** Someone else's words, clipped: shown as text, never HTML. */
export const clipped = (max: number) =>
	z
		.string()
		.nullish()
		.transform((text) => {
			const trimmed = text?.trim() ?? "";
			return trimmed ? trimmed.slice(0, max) : null;
		});

/** A web address Lichess passed on from someone (a website, a stream): http or https only, else null. */
export function webAddress(value: string | null | undefined): string | null {
	if (!value || value.length > 300) return null;
	try {
		const url = new URL(value);
		return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
	} catch {
		return null;
	}
}
