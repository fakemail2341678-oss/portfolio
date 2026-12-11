import type { HeadLink } from "@/lib/section-brand";
import { m } from "@/paraglide/messages";

/**
 * The static 404 and 500 pages (decision 0308): what a visitor sees when the app itself can't
 * answer, so nothing here may need the app. One HTML file each, both languages on the page, a
 * stylesheet of its own (light and dark), no script, no font, no image. Served by Nitro's error
 * handler (src/server/plugins/error-page.ts) and as `public/404.html` and `public/500.html`, which
 * `tests/unit/static-pages.test.ts` keeps equal to this (`-u` writes them again). The offline
 * page of a section's service worker is made the same way, in one language (decision 0470).
 */
export type StaticStatus = 404 | 500;

const LOCALES = ["en", "ne"] as const;
type Locale = (typeof LOCALES)[number];

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const TEXT: Record<
	StaticStatus,
	(locale: Locale) => { title: string; text: string; action: { href: string; label: string } }
> = {
	404: (locale) => ({
		title: m.not_found_title({}, { locale }),
		text: m.not_found_description({}, { locale }),
		action: { href: locale === "en" ? "/" : "/ne", label: m.error_go_home({}, { locale }) },
	}),
	500: (locale) => ({
		title: m.error_title({}, { locale }),
		text: `${m.error_internal({}, { locale })} ${m.error_static_note({}, { locale })}`,
		// With no script there is no "Try again" to offer that a reload doesn't already do: the text says when.
		action: { href: locale === "en" ? "/" : "/ne", label: m.error_go_home({}, { locale }) },
	}),
};

// Graphite's colours (app.css), written out: the stylesheet can't be reached when the app is down.
const STYLE = `
:root { color-scheme: light dark; --bg: #fdfdfe; --fg: #16181d; --muted: #5b6070; --line: #d9dbe1; }
@media (prefers-color-scheme: dark) { :root { --bg: #0d0e11; --fg: #eceef2; --muted: #a3a8b5; --line: #2c2f37; } }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", "Noto Sans Devanagari", sans-serif; }
.skip { position: absolute; left: -9999px; }
.skip:focus { left: 1rem; top: 1rem; padding: .5rem 1rem; background: var(--fg); color: var(--bg); }
main { max-width: 36rem; margin: 0 auto; padding: 4rem 1rem; display: flex; flex-direction: column; gap: 2.5rem; }
section { display: flex; flex-direction: column; align-items: flex-start; gap: .75rem; }
section + section { border-top: 1px solid var(--line); padding-top: 2.5rem; }
h1, h2 { margin: 0; font-size: 1.5rem; line-height: 1.3; font-weight: 600; }
p { margin: 0; color: var(--muted); }
a.action { display: inline-block; margin-top: .5rem; padding: .5rem 1rem; border: 1px solid var(--line); border-radius: .5rem; color: var(--fg); text-decoration: none; }
a.action:hover { background: var(--line); }
a:focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }
`.trim();

/** The page for `status`, English first, then Nepali. */
export function staticErrorPage(status: StaticStatus): string {
	const [en, ne] = LOCALES.map((locale) => ({ locale, ...TEXT[status](locale) }));
	if (!en || !ne) return "";
	const block = (part: typeof en, heading: "h1" | "h2") =>
		`<section lang="${part.locale}"><${heading}>${escapeHtml(part.title)}</${heading}><p>${escapeHtml(part.text)}</p><a class="action" href="${part.action.href}">${escapeHtml(part.action.label)}</a></section>`;
	return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(en.title)} · ${escapeHtml(ne.title)}</title>
<link rel="icon" href="/favicon.ico" sizes="32x32">
<style>${STYLE}</style>
</head>
<body>
<a class="skip" href="#main">${escapeHtml(m.skip_to_content({}, { locale: "en" }))}</a>
<main id="main" data-status="${status}">
${block(en, "h1")}
${block(ne, "h2")}
</main>
</body>
</html>
`;
}

/**
 * The page a section's service worker shows for a page neither reachable nor saved on the device
 * (src/server/pwa/worker.ts, decision 0470), in the worker's language: the section's name above
 * the app's own offline message. "Try again" links to the address asked for (an empty href), so
 * it needs no script. It links the section's `icons`, which the worker saves: without them the
 * browser asked the network for `/favicon.ico` and logged a failed load (Task 47).
 */
export function staticOfflinePage(locale: Locale, section: string, icons: ReadonlyArray<HeadLink> = []): string {
	const title = m.error_title_offline({}, { locale });
	const links = icons
		.map(
			(icon) =>
				`<link ${Object.entries(icon)
					.map(([name, value]) => `${name}="${escapeHtml(String(value))}"`)
					.join(" ")}>`,
		)
		.join("\n");
	return `<!DOCTYPE html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)} · ${escapeHtml(section)}</title>
${links}
<style>${STYLE}</style>
</head>
<body>
<main id="main" data-status="offline">
<section><p>${escapeHtml(section)}</p><h1>${escapeHtml(title)}</h1><p>${escapeHtml(m.error_offline({}, { locale }))}</p><a class="action" href="">${escapeHtml(m.error_retry({}, { locale }))}</a></section>
</main>
</body>
</html>
`;
}
