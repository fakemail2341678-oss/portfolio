import { z } from "zod";
import { localizedText } from "@/lib/validation";
import { m } from "@/paraglide/messages";

/** An https:// link or a mailto: address: the only links the portfolio's content may hold. */
export const href = () =>
	z
		.string()
		.trim()
		.min(1, { error: () => m.validation_required() })
		.regex(/^(https:\/\/|mailto:)\S+$/, { error: () => m.validation_url() });

/** A project's link to the live thing: a label in both languages and its address. */
export const linkSchema = z.strictObject({ label: localizedText({ max: 80 }), href: href() });

/** An https:// address, or empty for none. */
const optionalHttps = () =>
	z
		.string()
		.trim()
		.max(500, { error: () => m.validation_text_max({ max: "500" }) })
		.regex(/^(https:\/\/\S+)?$/, { error: () => m.validation_url() });

/**
 * A case study's links into the public repository (decision 0476): its code folder, its guide and
 * the decision that founded it. Each is optional; the page's "Source" lists the ones set.
 */
export const projectSourceSchema = z.strictObject({
	code: optionalHttps(),
	guide: optionalHttps(),
	decision: optionalHttps(),
});
/** A project's source links, as stored and as the pages receive them. */
export type ProjectSource = z.output<typeof projectSourceSchema>;

/** No source links: a new project's, and the column's default. */
export const NO_SOURCE: ProjectSource = { code: "", guide: "", decision: "" };
