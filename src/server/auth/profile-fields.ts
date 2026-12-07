import "@tanstack/react-start/server-only";

/**
 * What Better Auth stores of a person's own profile (decision 0355). Its endpoints take any
 * string, of any length, and the name goes into emails to addresses the sender chose (the
 * verification email, a Kharcha invite): it must not be able to carry a link or a paragraph.
 */

/** The longest name kept. */
export const NAME_MAX = 80;
const IMAGE_MAX = 2_048;

/** Control characters, line breaks and the marks that reorder text: none belongs in a name. */
const CONTROL = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/gu;

/**
 * A name as it is stored: on one line, at most NAME_MAX characters, and with nothing a mail
 * app would turn into a link ("example.com" becomes "example. com").
 */
export function cleanName(name: string): string {
	const text = name
		.replace(CONTROL, " ")
		.replace(/[a-z][a-z0-9+.-]*:\/\//gi, " ")
		.replace(/(?<=[\p{L}\p{M}\p{N}])\.(?=[\p{L}\p{N}])/gu, ". ")
		.replace(/\s+/g, " ")
		.trim();
	return Array.from(text).slice(0, NAME_MAX).join("").trim();
}

/** A picture's address as it is stored: https only, or none. */
export const cleanImage = (image: string): string | null =>
	image.length <= IMAGE_MAX && URL.canParse(image) && new URL(image).protocol === "https:" ? image : null;

/** A new or changed user with its name and picture cleaned; the rest is left as it is. */
export function cleanProfile<T extends { name?: unknown; image?: unknown }>(user: T): T {
	return {
		...user,
		...(typeof user.name === "string" ? { name: cleanName(user.name) } : {}),
		...(typeof user.image === "string" ? { image: cleanImage(user.image) } : {}),
	};
}
