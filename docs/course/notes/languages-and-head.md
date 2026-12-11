# Shared libraries: two languages, and the head

Notes for the module "Shared libraries and hooks": content in both languages and the formatters (`src/lib/i18n/`), then the head every page gets (`src/lib/seo.ts`, `src/lib/structured-data.ts`). Each `##` names a region as a lesson's `<!-- code: … -->` line does; each `###` is the line a note starts at, found by its text.

## src/lib/i18n/localized.ts
<!-- lines: all -->

### `import { z } from "zod";`

Zod, and Paraglide's current locale and the list of locales.

### `Content typed in both languages`

Text an admin types twice: English required, Nepali optional. The form edits it with `LocalizedField`, the database keeps it as `jsonb`.

### `export type Localized =`

One text, in both languages.

### `A localized string in a content record:`

The schema of one: English as the given string schema requires, Nepali any trimmed text, empty allowed. `@public` tells knip it is kept for the generator's `--localized` features.

### `export const localized =`

The object, its English rule passed in.

### `(default: the current one), English when there is no`

The text to show: Nepali when the page is Nepali and there is some, English otherwise. Called at render time, so it reads that request's locale.

### `export const localizedValue =`

`trim()`: a Nepali text of spaces counts as none.

### `shows its English text`

True when the page isn't English and this text has no Nepali: the component marks it `lang="en"`.

### `Whether any localized text in`

Does a record, however deep, have any text of its own in this language? A case study's blocks are an array of objects, each with its texts.

### `export const hasTextIn =`

A localized text answers for itself; an object or an array asks each of its values, and the first yes is enough.

### `The languages a page's main content is written in`

The languages a page is really in. A Nepali page whose main text is English still answers at `/ne/`, but it is not a Nepali page: its head points search engines at the English one.

### `export const writtenIn =`

Each locale where every part that has text has some of its own. English always passes: a part's English is required. A part with no text at all (an empty body) doesn't decide.

### `once every Localized field in it is resolved`

The type a record has once resolved: each `{ en, ne }` a string, deeply, and an object may gain `lang: "en"`.

### `export type Resolved<T>`

A localized text becomes a string; an array maps its items.

### `// A mapped type over an array`

A mapped type keeps a tuple's length, so a pair stays a pair.

### `: T extends object`

An object maps its fields and may carry `lang`; anything else stays as it is.

### `const LOCALE_KEYS`

The locales, sorted and joined: the key set a localized object must have.

### `True for an object whose keys are exactly`

What makes an object a localized text: exactly the app's locales as keys, each a string.

### `export const isLocalized =`

An object, not null, not an array, with those keys and only strings.

### `Resolves every Localized field of a content record`

Pure and synchronous: the server's text and the browser's are the same.

### `A missing Nepali text falls back`

The marking rule: an object whose every localized text fell back gets `lang: "en"`; one partly translated is read mostly in its own language, so it stays unmarked.

### `export function resolveLocalized<T>(`

The value and the locale to resolve it to.

### `if (isLocalized(value)) return`

A localized text: its string. An array: each item. Anything that isn't an object: itself.

### `let texts = 0;`

The object's own localized texts and how many of them fell back.

### `const count = (item: unknown) => {`

A text with no English counts for nothing; each other one is counted, and counted again if it fell back.

### `const resolved = Object.fromEntries(`

Each field counted (an array's items each), then resolved, deeply.

### `if (texts > 0 && fallbacks === texts)`

Every text fell back: the object is English.

## src/lib/i18n/intl.ts#cache
<!-- lines: all -->

### `// Intl constructors are relatively expensive`

Making an `Intl` formatter costs more than using one: one is kept per locale and options.

### `function cached<`

Given the key and how to make one.

### `const hit = formatters.get(key);`

The one already made, or a new one, kept.

### `const numberFormat =`

A number formatter, keyed by the tag and the options as JSON.

### `const toDate =`

Each formatter takes a `Date`, milliseconds or an ISO string.

## src/lib/i18n/intl.ts#dates
<!-- lines: all -->

### `date/time patterns`

Nepali dates from CLDR's patterns, built here: the browser's `ne` data can't be relied on.

### `const f = dateFields(date, timeZone);`

The date's fields in the time zone (Nepal's by default), from locale-neutral data every runtime has, and the Nepali month's name.

### `const datePart = {`

Each date style and time style as CLDR's `ne` writes it: year first, the month's name, the day.

### `const text =`

Date and time joined (`: ` after a long date, `, ` after a short one), or either alone, or a medium date; then every digit in Devanagari.

### `A date in the locale (medium by default)`

The formatter every page calls: a date, the options, the locale (the current one by default).

### `const date = toDate(value);`

Nepali is built by hand.

### `const resolved = { timeZone: APP_TIME_ZONE`

English through `Intl`, in Nepal's time zone unless the caller gives another: the server runs in UTC and the browser in the visitor's zone, and both must print the same.

### `A date and time in the locale`

A medium date with a short time.

## src/lib/i18n/intl.ts#relative
<!-- lines: all -->

### `const RELATIVE_STEPS`

The units from the largest, in seconds; a month is 30 days, close enough for "2 months ago".

### `picking the largest fitting unit`

"3 days ago", "in 2 hours": the largest unit the difference fills at least once.

### `is required so server and client render`

The caller passes `now`, so the server and the browser compare with the same instant.

### `export const formatRelativeTimeFrom =`

The date, now, the options (`numeric: "auto"` says "yesterday" for -1 day) and the locale.

### `const diffSeconds =`

The difference in seconds, negative in the past.

### `const [unit, seconds]`

The first unit the difference reaches, else seconds.

### `return formatRelativeTime(`

The count in that unit, rounded, to `formatRelativeTime`: `Intl` in English, CLDR's Nepali patterns in Nepali.

## src/lib/i18n/intl.ts#parse
<!-- lines: all -->

### `const DEVANAGARI_ZERO`

The code point of ०.

### `Devanagari digits written as Latin ones`

Each digit ० to ९ replaced by its value: its code minus zero's. Anything else stays.

### `Parses a number typed by a user`

A number field takes what either keyboard types.

### `const latin = latinDigits(`

Trimmed, Latin digits, without grouping commas or spaces (the narrow ones a formatter writes too).

### `if (latin === "") return undefined;`

Empty is "no value".

### `return /^[-+]?`

A plain decimal is a number; anything else `NaN`, which the field's schema refuses.

## src/lib/seo.ts
<!-- lines: all -->

### `import type { ComponentProps } from "react";`

A `<meta>`'s props, schema.org's types, the messages, Paraglide's locale helpers, the public environment and the number formatter.

### `Title template:`

"Page · Site", or the site's name alone.

### `Absolute URL on the public origin`

A path on `VITE_SITE_URL`, the origin the site is served at: canonical and preview URLs must be absolute.

### `The page's URL in a given language`

The path in a locale (`/ne/…` for Nepali), made absolute.

### `The Open Graph locale for each app locale.`

`og:locale` names a language and a country.

### `A social preview image.`

What a preview needs: the image, its size, its text (what the picture shows, read aloud where it can't be seen) and, when the address doesn't say it, its type.

### `const IMAGE_TYPES`

The file extensions a preview may have, each with the MIME type it means.

### `The image's MIME type for`

`og:image:type`: the type the image gives, else its extension's. The address is read as a URL, so a query after the name (`x.jpg?v=1`) doesn't hide it. An address with neither, such as a Cloudinary transformation with no extension, gets no tag rather than a guess.

### `Used when a page has no image of its own`

The site's default card, 1200 by 630.

### `A schema.org object;`

Any schema.org thing but a bare string; `seo()` adds `@context`.

### `Private pages (admin, auth`

The robots tag that keeps a page out of search results and its links unfollowed.

### `Head for a private page:`

The title and that tag: a private route's `head`. A private section's layout adds the tag for every child.

### `What seo() takes:`

A public page's head, as data.

### `Page title without the site name`

The page's own title; the home page leaves it out.

### `description: string;`

What a search result shows under the title.

### `De-localized path with any query`

The page's path in no language, with the query that makes it this page (`?page=2`); the canonical and the alternates are made from it.

### `Preview image; the site default`

The page's own preview, or the default.

### `type?: "website" | "article";`

`og:type`.

### `For indexable-looking pages`

A page that looks public but shouldn't be listed (search results): `noindex`, its links still followed.

### `schema.org data for the page`

One object or several, written as JSON-LD.

### `The product the page belongs to`

A section with a name of its own uses it in the title and `og:site_name`.

### `The languages the page's main content is written in`

When a page's main text isn't in every language (a case study with no Nepali yet), the languages it is in. Elsewhere its other address serves English, so that address is not a version of its own.

### `written?: ReadonlyArray<Locale>;`

The list, from `writtenIn` (`src/lib/i18n/localized.ts`).

### `One entry of a route head`

A `<meta>`'s props.

### `A JSON-LD head entry.`

The router writes `{ "script:ld+json": data }` as a JSON-LD script, escaping `<`, `>` and `&`, so data can't close the tag. Its `head()` type knows only `<meta>` props, hence the cast.

### `export const jsonLdMeta =`

The data with `@context`, typed by schema-dts, then cast to a head entry.

### `const isJsonLdList`

One object or a list: a list.

### `Head tags for a public page:`

Everything a public page's head has. A route spreads it: `head: () => seo({…})`.

### `export function seo({`

The input, with defaults.

### `type = "website",`

A website unless it says article; indexed; no JSON-LD; the site's name unless the page's product has one; written in every language.

### `// The language the page's text is in:`

The request's language, or the base locale when the page isn't written in it: a Nepali address showing English is the English page.

### `const canonical = localizedUrl(path, locale);`

The page's one address in this language: what search engines index it as.

### `const shortTitle = title ?? siteName;`

The title alone, for the preview cards.

### `const preview = image ?? defaultOgImage();`

The preview, and its absolute URL.

### `const structured:`

The JSON-LD as a list.

### `const meta: HeadMeta[] = [`

The `<title>`.

### `{ name: "description", content: description },`

The description.

### `{ name: "robots", content: noindex`

Indexed with large image previews, or not indexed with its links followed.

### `{ property: "og:type", content: type },`

The Open Graph card: its type, the site, the title, the description and the canonical URL.

### `{ property: "og:locale", content: OG_LOCALES[locale] },`

The page's language and, as alternates, the other languages it is written in.

### `{ property: "og:image", content: imageUrl },`

The image, its size and its text.

### `{ name: "twitter:card"`

The same for X's large card.

### `...structured.map(jsonLdMeta),`

Each schema.org object as a script.

### /^\s*return \{$/

The tags, and the links.

### `{ rel: "canonical", href: canonical },`

The canonical link.

### `...versions.map((other) => ({ rel: "alternate"`

The page's address in each language, its own included: a search engine sends each reader to theirs.

### `...(versions.length ? [{ rel: "alternate", hrefLang: "x-default"`

`x-default`: the page for a language the site doesn't have, the base locale's. Neither list for a page in one language: it has no other version.

### `What listSeo() takes:`

`seo()`'s input without `noindex`, which the list decides, plus the search and the page.

### `The list's de-localized path`

The list's bare path.

### `q: string;`

The search text and the page, from the list's URL.

### `A public list page. Page 1 is canonical`

The rules for a public list: page 1 at the bare path, each later page its own address and title, a search not indexed, and the sort ignored.

### `No page uses it today`

Kept for the next public list; `@public` tells knip so.

### `export function listSeo(`

The input; the title defaults to the site's name.

### `const paged = page > 1 && !q;`

A later page of the list, not of a search.

### `const pageLabel = formatNumber(page);`

The page number in the page's digits.

### `return seo({`

The rest of the input as given.

### `title: q`

A search's title, a later page's, or the list's own.

### `description: paged`

A later page says which page in its description too, so no two pages share one.

### `path: paged`

A later page is canonical at `?page=N`; page 1 and searches at the bare path.

### `noindex: q !== "",`

A search is not indexed.

## src/lib/structured-data.ts
<!-- lines: all -->

### `import type { WebSite } from "schema-dts";`

schema.org's `WebSite` type, the locale helpers, the public environment and `absoluteUrl`.

### `schema.org objects for seo({ jsonLd }).`

Typed by schema-dts, so a misspelt property fails the type check. The breadcrumbs and a section's own objects live with what draws them.

### `The site itself, in the current language`

The home page's `WebSite`; `publisher` points at who runs it by `@id`.

### `"@type": "WebSite",`

Its type, and an `@id` other objects can point at: the home page's URL with `#website`.

### `name: clientEnv.VITE_APP_TITLE,`

The site's name and the home page's description.

### `url: absoluteUrl(localizeHref("/")),`

The home page in this language.

### `inLanguage: getLocale(),`

The language the page is in.

### `...(publisher ?`

The publisher, only when given.
