/**
 * A section's own stylesheet (decision 0433). app.css holds what every page needs; a
 * product's design (its tokens, faces and rules) is a file of its own that only its pages
 * load: the layout's head() links it, and its loader awaits `loadStylesheet` first.
 */

/** The head() link of a section's stylesheet (a `?url` import). */
export const stylesheetLink = (href: string) => ({ rel: "stylesheet", href }) as const;

const loads = new Map<string, Promise<void>>();

/**
 * Resolves once the stylesheet at `href` applies to this document, so a client-side visit
 * to a section never paints before its design arrives. At once on the server, and on a
 * page the server rendered, whose head already links the sheet (and blocked rendering on
 * it). Otherwise it links the sheet itself and waits; head()'s own link to the same file
 * then comes from the cache. The link stays when the visitor leaves: every rule in it is
 * scoped to its section. A failed load resolves too, so the page still renders.
 */
export function loadStylesheet(href: string): Promise<void> {
	if (typeof document === "undefined") return Promise.resolve();
	const pending = loads.get(href);
	if (pending) return pending;
	// Not remembered: head()'s link goes when the visitor leaves the section.
	const linked = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')).some(
		(link) => link.getAttribute("href") === href,
	);
	if (linked) return Promise.resolve();
	const load = new Promise<void>((resolve) => {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = href;
		link.addEventListener("load", () => resolve(), { once: true });
		link.addEventListener("error", () => resolve(), { once: true });
		document.head.append(link);
	});
	loads.set(href, load);
	return load;
}
