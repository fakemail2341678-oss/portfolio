# Public pages from the admin's rows

Some rows are written in the admin and read by everyone: a project, an article, a shared note. Three things make that safe and findable. A public read returns only what is published, and a draft looks exactly like a missing page. A preview of a draft is a privilege the server grants, never a flag the page sets. And every public page is in the sitemap, in both languages. This lesson reads the core's sitemap, then a product's public reads and its preview.

## The sitemap: every page, every language

`/sitemap.xml` (`src/routes/sitemap[.]xml.ts`) answers `sitemapEntries` written out by `sitemapXml`. A feature with public pages adds a source of entries to the list:

<!-- code: src/server/seo/sitemap.ts#sources -->

Each entry is a path without its language. The XML gives each path once per language, and every one of those lists every language's address:

<!-- code: src/server/seo/sitemap.ts#xml -->

```quiz urls-per-entry
The sitemap has 12 entries, and the site has two languages. How many `<url>` elements does `sitemapXml` write, and how many alternate links does each carry?
- [ ] 12 `<url>`, each with 2 alternates
- [x] 24 `<url>`, each with 3 alternates: one per language and `x-default`
- [ ] 24 `<url>`, each with 1 alternate: the other language

`flatMap` writes one `<url>` per locale for every entry, and each lists the same alternates: every locale's address and `x-default` (the base locale's). Search engines expect every language version to list all of them, itself included.
```

Only public pages are listed: the private ones (the admin, an account, `/dev`, a link with a token) are `noindex` in their head and never appear here. `tests/unit/route-seo.test.ts` checks that every route is one or the other.

<!-- portfolio:start -->
## The portfolio's pages in the sitemap

The portfolio lists its pages and every published project and article, each with the time it last changed:

<!-- code: src/server/seo/sitemap.ts#portfolio -->

A page's `lastmod` is when what it shows changed: the work index changes with its newest project, the home page with the newest of the projects, the profile and the posts (decision 0343).

## Published only, or a preview

The public reads are one module, each read a page's whole content in its language:

<!-- code: src/server/portfolio/public.ts#reader -->

A case study shows its place among the published projects and the next one. A draft answers null like a missing slug, unless the read is a preview:

<!-- code: src/server/portfolio/public.ts#project -->

The route turns null into the 404 page (`throw notFound()` in the loader of `/work/$slug`), so a visitor can't tell a draft from a project that was never written.

```quiz draft-without-preview
A visitor guesses the slug of a draft project and opens `/work/<slug>`. What do they see?
- [ ] The case study, marked as a draft
- [ ] A 403 page: the project exists but isn't published
- [x] The 404 page, the same as for a slug that doesn't exist

Without a preview `visible(row)` is false for a draft, `getProject` returns null and the loader throws `notFound()`. A 403 would tell the visitor that the slug exists.
```

## Who may preview

The preview is asked for in the address (`?preview=1`), but granted by the server:

<!-- code: src/functions/portfolio-public.ts#preview -->

```quiz grant-preview
Click the line that decides whether a preview may show drafts.
<!-- code: src/functions/portfolio-public.ts#preview -->
answer: `return session !== null && hasAll(session.permissions, ["portfolio:read"]);`

The address only asks. The server reads the session itself, and only a holder of `portfolio:read` gets drafts. A preview page is also `noindex`, so a draft never reaches a search engine.
```

The session is read only when a preview is asked for: an ordinary visit to the portfolio never looks it up (decision 0161).
<!-- portfolio:end -->

<!-- apps:start -->
## A shared note: a user's row made public

A note is its owner's ("Rows that are someone's") until they share it: then anyone with its link reads it, at `/apps/notes/s/<token>`.

<!-- code: src/server/apps/notes/service.ts#share -->

The public read asks for the token and `mayPublish` (`src/server/apps/ownership.ts`): a guest's note, or a banned account's, is the 404 page like a link that was never made. Stopping sharing sets the token to null, so the old link is a 404 from then on, and sharing again makes a new one.

```quiz guest-share
Click the line that keeps a guest from sharing a note.
<!-- code: src/server/apps/notes/service.ts#share -->
answer: `if (user.isGuest) throw ruleError("FORBIDDEN", "Guests can't share notes", m.notes_share_guest());`

A guest can see the note, so this is FORBIDDEN with a reason the page shows, not NOT_FOUND. Nothing a guest made is ever public: their data lasts a week and has no one behind it.
```
<!-- apps:end -->

## Checked by tests

`tests/server/sitemap.test.ts` checks that the sitemap never lists a private page and writes one `<url>` per page and language with every alternate.

`tests/server/portfolio-public.test.ts` reads each page's content in each language, a draft only in a preview, and English where Nepali is missing, marked `lang="en"`. <!-- @portfolio -->
