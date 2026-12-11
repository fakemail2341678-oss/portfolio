# SEO

How every page gets its head tags, what search engines can index, and what to do when you add a page. Decisions 0100–0102 explain the choices.

## The rule

Every page is one of two kinds, and `tests/unit/route-seo.test.ts` checks every route in both languages:

| Kind | Head | In the sitemap |
| --- | --- | --- |
| **Indexable** (public content: the home page, the portfolio's pages, the apps' and products' public pages; any public page or list you add) | `seo()` or `listSeo()` | yes |
| **Private** (admin, sign-in pages, account, health, everything under `/dev`, token links) | `privateHead()` or a private layout | no |

A new page that is neither fails the test with "needs privateHead() or seo()".

## Indexable pages: `seo()`

```ts
head: () =>
	seo({
		title: m.projects_title(),            // "Projects · <site>"; omit on the home page (site name alone)
		description: m.projects_description(), // unique per page and language
		path: "/projects",                     // de-localized; include a query only if it identifies the page
		image: { url, width, height, alt },    // optional; defaults to public/og-default.png; alt says what it shows; type when the URL has no extension
		type: "article",                       // optional; "website" by default
		jsonLd: productJsonLd({ ... }),        // optional; one object or an array
		siteName: "Taskline",                  // optional: a product of its own (title suffix, og:site_name; 0208)
	}),
```

It returns, in the current language:
- the title and description;
- `robots`: `index, follow, max-image-preview:large` (or `noindex, follow` with `noindex: true`);
- the canonical URL, `hreflang` alternates for en, ne and `x-default` (English);
- with `written` (the languages the page's main content is in, from `writtenIn`), a page not written in the request's language is the base locale's page: its canonical, `og:url` and `og:locale` are English, and with one language there are no `hreflang` alternates on either address (0493). The case study and article routes pass it;
- Open Graph (type, site name, title, description, URL, locale and alternate locale, image with width, height, type and alt). `og:image:type` is the image's `type`, else its address's extension's (`ogImageType`); an address with neither, such as a bare Cloudinary transformation, leaves it out. The alt describes the picture, never the page's title alone (the route test checks it): the portfolio's cards are "“{title}” under a mountain range at dawn", an uploaded image keeps its own alt (`uploadedOgImage`), Marquee's backdrops are "A still from {title}" (0496);
- Twitter's `summary_large_image` card with the same image, and `twitter:site` and `twitter:creator` when `VITE_X_HANDLE` is set (one author, so both are the same handle);
- JSON-LD entries, each with `"@context": "https://schema.org"` added.

Merging: TanStack Router keeps the deepest route's `<meta>` per `name`/`property` and its title; links and JSON-LD from every level add up. That's why layouts can set `robots` for all their children.

### Lists: `listSeo()`

```ts
head: ({ match: { search } }) =>
	listSeo({ title: m.projects_title(), description: m.projects_description(), path: "/projects", q: search.q, page: search.page }),
```

- Page 1 is canonical at the bare path. Later pages are their own canonical URLs (`?page=2`), with "page 2" added to the title and description so each is unique.
- A search (`q`) is `noindex, follow`, titled after the query, canonical to the list.
- Other params (sort, filters) don't change the canonical.

### Item pages

Return the few fields the head needs from the loader (not the whole item; see golden rule 1), and build the image from the attachment's `og` URL (1200×630 JPEG cropped around the subject by Cloudinary):

```ts
ogImage: image ? { url: image.og, width: 1200, height: 630, alt: image.alt || title } : null,
```

The portfolio's case studies (`src/routes/_site/work/$slug.tsx`) are the example. Test CRUD's public pages under `/dev/test-crud` show the loader and the image, but are private like all of `/dev` (0162).

## JSON-LD

Builders live in `src/lib/structured-data.ts`, typed with `schema-dts` (a misspelt property or wrong value type fails typecheck):

| Where | Types |
| --- | --- |
| Home | `WebSite` (in the page's language, `websiteJsonLd(description, publisher?)`); on the portfolio its publisher is the owner's `Person` (`@id` `/#person`) |
| Pages with breadcrumbs | `BreadcrumbList`, from `<Breadcrumbs jsonLd />` (above the page's `PageHeader`) when the page shows its routes' trail, or `breadcrumbList(crumbs)` in `seo({ jsonLd })` when its trail isn't its routes' (0496). Case studies and articles: Home › Work (or Journal) › the page (`trailJsonLd`, `src/features/portfolio/lib/structured-data.ts`); Marquee titles: Marquee › Movies (or Series) › the title (`titleTrailJsonLd`) |
| Marquee title pages | `Movie`, `TVSeries` (`src/features/marquee/title/lib/structured-data.ts`): `inLanguage` is the film's original language, and no `aggregateRating`, because TMDB's vote is another site's rating (decision 0495) <!-- @marquee --> |
| Portfolio pages | `Person`, `ProfilePage`, `CollectionPage`, `Blog`, `CreativeWork` (case studies), `BlogPosting` (`src/features/portfolio/lib/structured-data.ts`); every author and creator carries a `name` and `url`, and no JSON-LD names a placeholder URL (route-seo test, decision 0490) <!-- @portfolio --> |

Add a builder there for a new type, and assert its output in the route test.

## Private pages

- **Layouts:** `_admin`, `_auth`, `_authed` and `dev` add `NOINDEX` (`noindex, nofollow`) in their `head`; their pages only set a title (`privateHead()`). Don't use `seo()`/`listSeo()` under them: the deepest route's `robots` wins, so the page would say `index`.
- **Single pages** under `_public` (health, reset-password, verify-email): `head: () => privateHead(m.title())`.

## Crawler files

| URL | Source | Notes |
| --- | --- | --- |
| `/sitemap.xml` | `src/routes/sitemap[.]xml.ts` → `src/server/seo/sitemap.ts` | The home page and every section's public pages (listed below the table); one `<url>` per language, each listing every `hreflang` alternate. A case study or article not written in Nepali (`SitemapEntry.written`) is listed once, at its English URL, with no alternates (0493). Nothing under `/dev` (0101, 0162). |
| `/robots.txt` | `src/server/seo/robots.ts` | One `User-agent: *` group for every crawler, search, AI and training agents alike: no named groups, no `llms.txt` (0492). Disallows `/admin`, `/ne/admin`, `/api/`, `/_serverFn/`; points to the sitemap and to the journal's two feeds, which Google and Bing read as sitemaps of the newest posts (0497). Other private pages stay crawlable so crawlers can read their `noindex`. |
| `/indexnow.txt` | `src/routes/indexnow[.]txt.ts` → `src/server/seo/indexnow.ts` | IndexNow's key, as plain text, when `INDEXNOW_KEY` is set; a 404 otherwise, and at `/ne/indexnow.txt` (0498). See "IndexNow" below. |
| `/feed.xml`, `/ne/feed.xml` <!-- @portfolio --> | `src/routes/feed[.]xml.ts` → `src/server/portfolio/feed.ts` | The journal's Atom feed (RFC 4287) in that language: the 20 newest published posts, newest first, each with its title, excerpt (not the body), tags and dates. In the Nepali feed a post not written in Nepali links to its English page and is marked `xml:lang="en"` (0493). The journal page's head links the current language's feed (`journalFeedLink()`, `rel="alternate"` with `type="application/atom+xml"`). Any other address of the route is a 404 (0497). |
| `/manifest.webmanifest` | `src/server/routes/manifest.ts` (Nitro) → `src/server/seo/manifest.ts` | Localized (`/ne/manifest.webmanifest`); the root head links the current language's. Id `/`, scope the whole site in both languages, shortcuts to Work, Journal, Contact and Apps (0468). |
| `/apps/manifest.webmanifest` <!-- @apps --> | the same route → `src/server/apps/manifest.ts` | The showcase apps installed on their own: `_apps` sets `staticData.manifest`, which the root links in place of the app's; a shortcut per app (0468). |
| `/app/<product>/manifest.webmanifest` | `src/server/routes/<product>-manifest.ts` (Nitro) → `src/server/<product>/manifest.ts` → `productManifest()` | A product's, from its address, colours, icon folder, shortcuts and screens (0312, 0468). |

**What the sitemap lists** (`sitemapEntries()`, each section's list in its own file):

- The home page (`/`), its last change the newest of the portfolio's rows.
- The portfolio: `/work`, each published case study, `/about`, `/journal`, each published article and `/contact`, with their last change from the database (portfolio.md). <!-- @portfolio -->
- The apps: `/apps` and each app's page (`APPS` in `src/features/apps/lib/registry.ts`). <!-- @apps -->
- Taskline: `/app/taskline`. <!-- @taskline -->
- Marquee: its home, the hubs, Discover and About (`MARQUEE_SITEMAP` in `src/features/marquee/links.ts`), then the published curated collections and the 500 most popular titles minus takedowns (`marqueeSitemapEntries`, `src/server/marquee/catalog/sitemap.ts`). A title has no `lastmod` (0495): `pd_title.refreshedAt` moves daily whether the page changed or not. The credits, person and TMDB collection pages are indexable but not listed (0491). <!-- @marquee -->
- Chaal: its home, play, analysis, puzzles, players, watch, broadcasts, tournaments and About pages (`CHAAL_SITEMAP` in `src/features/chaal/links.ts`). <!-- @chaal -->
- Kharcha: `/app/kharcha` (`KHARCHA_SITEMAP` in `src/features/kharcha/links.ts`). <!-- @kharcha -->

**What every manifest holds (0468):** an `id` that is the same in both languages, so a product installs once, in the language it was installed from (switching language leaves the scope and shows the browser's bar); `launch_handler` `navigate-existing`, so a shortcut reuses the open window; `theme_color` from `manifestThemeColor()` (`src/lib/section-brand.ts`), the colour the section's pages give the browser's frame in their default scheme, and `background_color` their ground; shortcuts as unlocalized paths, localized by `productManifest()`; screenshots from the portfolio's screens (`public/portfolio/screens/`, in `portfolio:start`/`end` blocks), each listed twice: 1440 × 960 as `form_factor: "wide"`, then the phone-sized 780 × 1688 as `"narrow"` (0469), a label each in both message files. `tests/server/manifest.test.ts` checks every manifest: one id, the colour, shortcuts inside the scope, every screen and icon file present, as many narrow screens as wide.

**Installed apps work offline (0470).** Taskline, Kharcha, Chaal and /apps each have a service worker in each language, served by `src/server/routes/app-worker.ts` at `/app/<product>/sw.js`, `/apps/sw.js` and the `/ne` ones (no worker for the portfolio or Marquee). The section's layout names it (`staticData.worker`) and the root's `SectionWorker` registers it once the page is idle, in builds only. Its scope is the section's path without the closing slash (`/app/kharcha`, so the start page is in it; the answer sends `Service-Worker-Allowed`), the same registration the push switch subscribes through. The worker (`src/server/pwa/worker.ts`):

- **Saves the section's shell when it installs:** the build's list from `vite/pwa-build.ts` (`virtual:pwa-build`): the client entry and its static imports, the root route, every `route.tsx` in the section's folder, the app's stylesheet and the section's own, and the session's queries (the root loads them on the first client-side visit). A section's `routes` (pages that work offline) add their chunks, and what they and the shell load with `import()` under its `loads` joins too (0472; Kharcha's expense and settle dialogs, 0474). Fonts are not in it: the worker keeps the subsets a page fetches. A shell is 455 to 640 kB gzip.
- **Pages network first:** a 200 HTML answer without `no-store` is saved (the newest 30); with no network the saved copy answers, or the offline page in the worker's language (`staticOfflinePage`, the 404 page's look, "Try again" a plain link).
- **Hashed files cache first** (`/assets/`).
- **Fixed files cache first (0472):** files outside the build the section names (its icons, `SectionBrand.icons` or the app's `APP_ICONS`, which the offline page links too, 0473; Chaal's engine, pieces and sounds, `chaalOfflineFiles`), saved at install; a `Range` request gets that part of the saved copy. A dedicated worker belongs to the worker whose scope holds its own address, so Chaal's engine is served inside each language's Chaal (`engineFiles(locale)`).
- **Reads network first (0472):** the server functions a section names in `pwaBuild` (`reads`: file and export; the session in every section) are kept per address (the newest 60, `app:<scope>:reads:<build>`) and answer when the network is gone. The build fails when the client calls no function by a listed one's id. Everything else (other server functions, APIs) goes to the network untouched.
- **One build at a time:** its caches are named `app:<scope>:files:<build>`, `app:<scope>:pages:<build>` and `app:<scope>:reads:<build>` (`src/lib/pwa/caches.ts`); a new build's worker deletes the old ones when it takes over.
- **A new build waits for a reload (0471):** it installs beside the running worker, and the page shows "A new version is ready" with a Reload button (`showUpdateReady`, loaded only when due); Reload sends the waiting worker `skip-waiting` and reloads once it controls the page. Closing every page of the section also lets it take over. A page left open asks for a newer worker when shown again, at most once an hour. The device's first worker takes over at once.
- **Install offer (0471):** in Chromium, `beforeinstallprompt` on a section's page is held back and shown as an "Install this app" toast (Install, Not now); Not now, or dismissing the browser's prompt, keeps it away on that device for that section (`localStorage` `app-install-declined`). Other browsers install from their own menu.
- **Saved pages and reads are the person's:** signing out and deleting the account delete them (`clearSavedData`, which also empties the outbox of kept writes, 0474), and so does a page that finds someone else signed in than the one they were saved for (`keepSavedFor`, which leaves the outbox: a session that ended keeps its person's writes, and `useOutbox` drops another person's).
- **Tests (0473):** `tests/unit/pwa-worker.test.ts` (the worker's script against stand-ins for the Cache API and the network), `tests/unit/pwa-browser.test.ts` (registration, the update and install toasts' triggers, whose saved data is kept), `tests/server/manifest.test.ts` (every manifest, install rules included), `tests/unit/static-pages.test.ts` (the offline page), and on the build `e2e/flows/pwa.spec.ts`: offline reloads and the offline page in both languages, Chaal against the computer offline, a Kharcha expense added offline kept through a reload and sent when the network is back (0474), and Chrome's own install check for every manifest.

The sitemap and robots are Start server routes (`.ts` files with only `server.handlers`); `/ne/sitemap.xml` and `/ne/robots.txt` are 404s; a file answered in each language (the feed) passes `textResponse` every address it has. The manifest is a Nitro route (one entry per locale in `vite.config.ts`): browsers fetch it with `Sec-Fetch-Dest: manifest`, which Nitro's dev server otherwise hands to Vite (0067). Responses are cached at the edge for an hour.

**Adding pages to the sitemap:** add them to `sitemapEntries()` (published rows only; a list's later pages as `?page=N`, as `listSeo()` makes them) and to `INDEXABLE` (`tests/utils/indexable-pages.ts`), which the route test and the sitemap test both read. The sitemap test fails when the sitemap lists a path no indexable route matches, or leaves out an indexable page's `path`. A page listed once per published row says `sitemap: "rows"` (its feature's own test checks the rows). One that is indexable but not listed says `sitemap: { unlisted: "<why>" }`: today Marquee's credits, person and TMDB collection pages (0491).

## IndexNow

Bing, Yandex, Naver, Seznam and the others that take part in IndexNow crawl an address soon after they are told it changed; Google doesn't take part and reads the sitemap (0498). With `INDEXNOW_KEY` set:

- **What is sent.** A write to a portfolio project or post that changes a public page: a create or edit of a published one, a publish, an unpublish, a delete of a published one. A draft's edits send nothing, nor does a save that changes nothing. The addresses are the item's page in the languages it is indexed in (every language for a page that is gone), its list (`/work` or `/journal`) and the home page, in both languages; an edit that renames the slug sends the old address too (`src/server/portfolio/announce.ts`). <!-- @portfolio -->
- **How.** One POST of `{ host, key, keyLocation, urlList }` to `https://api.indexnow.org/indexnow` through `createOutbound` (5 s, sent once), after the write's transaction committed, in the background: the server function passes `indexNow` as the service's `announce` (`announceAfter`, as `deliverAfter` does for emails); tests leave it out. A refusal (403 key, 422 host, 429) or a failure is one `indexnow.refused` or `indexnow.failed` warning; the write is never affected. Addresses on another host than `VITE_SITE_URL`'s are left out.
- **The key.** Served at `/indexnow.txt` and named as `keyLocation` in every submission: at the root, it covers every address of the host. Set the same key on every host that serves the domain, and only there: a laptop or a preview would announce addresses it can't prove.

## Icons and images (`public/`)

| File | Use |
| --- | --- |
| `favicon.svg`, `favicon.ico` (32 px) | Tab icon (SVG first; ICO for the rest and for `/favicon.ico` requests) |
| `apple-touch-icon.png` (180 px) | iOS home screen |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Manifest icons (maskable has the mark inside the safe zone) |
| `og-default.png` (1200×630) | Social preview for pages without their own image |

To rebrand, replace these files at the same sizes. `theme-color` follows the theme preference (`ThemeColor` in `__root.tsx`): one colour for light or dark, both with media queries for "system".

## Checking a page

- `pnpm test`: the route test (every route, both languages), `seo()`, sitemap, robots and manifest tests.
- Production build: `curl` the page and read its `<head>`; check `/sitemap.xml`. Absolute URLs use `VITE_SITE_URL`, which is set at build time.
- After deploying: Google's Rich Results Test and the Search Console sitemap report.

## Live example

- **seo() output and JSON-LD:** `/dev/examples/seo` (`src/routes/dev/examples/seo.tsx`), with `pnpm dev`.

## Pitfalls already solved

Moved here from CLAUDE.md, which keeps only the ones that apply everywhere. Don't reintroduce them.

- **Duplicate meta names:** `head()` keeps one `<meta>` per `name`/`property` (the deepest route's). Tags that need several of the same name (`theme-color` per colour scheme) are rendered in `__root.tsx`'s `<head>`.
- **IndexNow's key file is at a fixed address:** `/indexnow.txt`, not `/<key>.txt`. The protocol allows any file of the host named as `keyLocation`, and a file at the root covers the whole host; a fixed path needs no route with a parameter in its file name (0498).
- **A feed link is an `alternate` too:** `<link rel="alternate" type="application/atom+xml">` on the journal sits beside the `hreflang` alternates. Code that reads the language versions from a head takes the alternates without a `type` (`tests/unit/route-seo.test.ts`), or a feed counts as a language (0497).
