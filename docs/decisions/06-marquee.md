# Decisions 0228–0253: Part 6: Marquee, named Parda then (Tasks 59–70)

Part of the record of decisions; the index of every file is [README.md](README.md).

## 0228: Parda is a layer; its playback starts as a placeholder

**What:** Parda is a removable layer like Taskline (`"parda"` in `LAYERS`, `SPECS.parda`, `// @parda` markers, a row in CI's strip matrix) at `/app/parda`, run from `/admin/parda`. Task 59 ships no third-party player. The sources are Servers 1 to 4, which the owner named: `/parda/api/{1-4}/movie/:id` and `/parda/api/{1-4}/tv/:id/:season/:episode`, served by a placeholder that plays no video. The owner will connect a real provider later.

**Why:** PLAN 12.4 measured embed players (Vidy, Viduki, XPass, VidRock and others) whose streams are, in the plan's own words, "aggregated, not licensed". The AI session building this declined to wire them in, even temporarily, because the result is a public site streaming unlicensed films. The owner then chose placeholder routes, with a paid provider to follow. Everything around a player can be built against the placeholder, so nothing is lost by waiting. The seed, the adapters and the lab carry none of those hosts, and 12.4 and 12.5 say so.

**Controls kept from 12.2:** the kill switch and the takedown list (`pd_settings.playback_enabled`, `pd_blocked_title`) exist from this task. TMDB stays non-commercial only, with its attribution due in Task 61. Scoped guests (12.5) are built in Task 64, when a viewer first needs one.

**Alternatives considered:** an empty sources table (nothing to test the player against); seeding the measured hosts disabled (the code and data would still be an integration with them).

## 0229: TMDB behind one client, one cache and one service

**What:** `createTmdb` (timeout, one retry on 5xx, one `Retry-After` wait on 429), an in-process LRU with a TTL per class and stale-while-revalidate, lean Zod DTOs, and `catalog/service.ts` as the only way in. Cache keys carry `{path, params, locale, region, cap, epoch}`. Takedowns, settings and sources come from Postgres at most every 30 s per process (`controls.ts`).

**Why:** the dehydrated state is in every page's HTML, so DTOs stay lean. Rails can serve stale answers through a TMDB outage. One service means a takedown can't be skipped by a new page. Takedowns filter after the cache, so one takes effect within 30 s without purging; bumping the epoch purges without touching the map.

**Fixtures:** recorded by `pnpm tmdb:record` from the real API. Tests read their ids from the popular lists, so a new recording changes no test. They're excluded from Biome: they're generated, and 512 KB of formatting would be noise.

**Alternatives considered:** a shared cache such as Redis (another service for data that is cheap to refetch); CDN page caching (0147).

## 0230: Sources as data, adapters as code, a frame-only CSP

**What:** `pd_source` holds URL templates and origins, so a source changes without a deploy. An adapter is the only code per provider, and it turns messages into one event stream. A message counts only from the source's own frame and origin, through the adapter's parser. `buildCsp` gains `embedOrigins`, which reach `frame-src` only. `security-headers.ts` adds them only on Parda's pages (the enabled sources, or all rows on the lab), so every other page keeps the strict policy. A failed read of the sources frames only trailers rather than failing the page.

**The `parda` protocol** is our own (`parda.player` messages, `parda.command` commands). The placeholder speaks it, and a real player may too. Relative templates count as this app (`'self'`), or as `PARDA_PLAYER_BASE` when set.

**The placeholder** is a Nitro route, not a page: a whole document with its own nonce and CSP (`frame-ancestors 'self'`) and a route rule that turns the global `x-frame-options: DENY` into `SAMEORIGIN`. It doubles as e2e's fake player, so the harness only stands in for TMDB. `?cue=` rehearses a failure, a stall and silence.

**Deviations from 12.5:** the adapter list is `parda` and `none`. `PARDA_PROBE_SECRET` and `PARDA_REALTIME_KEY` arrive with Tasks 65a and 69a, which use them.

**Alternatives considered:** `frameOrigins` (it also goes into `script-src`, for Turnstile); one adapter per server (they all speak the same protocol).

## 0231: No sandbox decision is taken yet

**What:** PLAN 12.2 and its Task 59 decision record iframes without a `sandbox`, because the measured players refuse one. With none of those players here, the question doesn't arise. `pd_source.sandbox` still defaults to `none`.

**Why:** the choice depends on the provider. Decide it in the player lab when one is connected, and prefer a sandbox if it plays under one.

## 0232: Parda's look is "Masking", dark by default, and a section can resolve its own theme

**What:** the owner picked Masking from three comped worlds: two masks hold the interface and fit each picture's shape, and subtitle yellow is the one colour. `SectionBrand` gains `id` (`<html data-section>`), `defaultScheme` and `themeColors`. `sectionTheme()` turns "system" into the section's scheme in the root, and that value feeds `preferenceHtmlProps`, `ThemeSync`, `ThemeColor` and `<Toaster>`. An explicit Light or Dark wins.

**Why:**
- **Masking keeps text off the picture,** apart from the subtitle over its scrim, so contrast doesn't depend on the image. Pictures keep their real shape, which suits posters on phones and backdrops on laptops equally.
- **Resolving in the root, not in a script:** the section is known on the server, so the first byte is already dark. `SystemThemeScript` only acts on `data-theme="system"`, so it stays out of the way with no change.
- **`ThemeSync` takes a prop** because the store holds the preference, which stays "system" so the toggle shows the viewer's real choice. Only the document uses the resolved value.

**Fonts:** Anek Devanagari sets display type, because it covers both scripts and its width axis gives the wide Latin the owner chose. Its variable Devanagari files are 258 and 726 kB, over the 150 kB preload budget, so Latin uses the variable width file (114 kB) and Devanagari the static 700 cut (95 kB). That means two Fontsource packages. Nepali display type is therefore one weight at one width.

**The scrim:** a test proves subtitle text at 4.5:1 on a pure white picture under 72% black, so no backdrop can make it unreadable.

**Changed in the plan:** Task 61's header is a solid top mask, not transparent over the billboard.

**Rejected:** The Listings (bars as long as a title's runtime, starting from now), which the design roll assigned, and Cyclorama (a stage wall lit from below), both the owner's call after seeing the comps. A `.dark` class set by a script for the section, which would flash.

## 0233: Parda's frame and media kit

**What:** Task 61's shell, brand and kit.
- **One frame on every page.** The `_parda` layout renders `PardaFrame` (the solid 60 px top mask, the footer, the phone's tab bar) around every page, sign-in and sign-up included. Taskline gives its auth pages a frame of their own; Parda's pages are a frame plus one `<main>`, so they don't need one.
- **Parda's own 404:** `/app/parda/$` throws `notFound()`, so the layout's `notFoundComponent` answers in Parda's frame. Without it nothing under `/app/parda` matches and the site's 404 answers.
- **The home is a private placeholder until Task 62:** a header link needs a route, but its billboard and rails come with their data. It's `noindex` until then. The notice page `/app/parda/about` is indexable and in the sitemap.
- **The brand:** the mark is a lit screen at 2.4:1 between two masks (`public/parda/icon.svg`); the PNGs are rendered from it with Playwright. The accent (`amber`) is never seen, because `parda.css` redefines `--primary`. The manifest takes the dark ground and mask.
- **TMDB's logo is TMDB's own file** (`public/parda/tmdb.svg`, its "blue short" logo from themoviedb.org), smaller than Parda's mark, as its terms ask. Its notice is a message: English word for word, translated in Nepali.
- **The kit takes server-built images** (`PardaImage`, the type `tmdb/images.ts` now returns, with `still` and `profile` sizes added) and links typed `LinkOptions`, so a rail of cards needs no generics. A missing picture is a piece of mask holding the title in display type.
- **The billboard** keeps only the current, previous and next pictures in the page (a slow connection loads three, not all). The lower mask has one height whatever the title: two lines on phones, one from `md`, where a title over 22 characters is set at half size in two lines. It moves every 8 s and stops for the pause button, a resting mouse, focus inside it and a hidden tab. Under reduced motion it never moves: the JavaScript checks the media query and CSS hides the button, so nothing shifts on hydration.
- **The Top 10** puts the rank in the mask under each poster, beside the title, not over or beside the picture: big numerals next to posters are a known service's signature (PLAN 12.6).
- **`Rail`** is core (`src/components/data-display/rail.tsx`), but only Parda uses it so far, so strip-demo removes it with Parda (`SHARED`). Its buttons show for fine pointers and measure the list only once the rail is touched. The list is `relative`, or sr-only text inside it widens the page.
- **The poster preview** is Radix's `HoverCard`, which ignores touch, so a tap always follows the link.

**Why:** PLAN Task 61 and the direction contract (decision 0232).

**Alternatives considered:** a full home in this task (it would need the catalogue functions and middleware Task 62 builds); an auth frame with a picture panel like Taskline's (Masking keeps the picture for titles); rendering every billboard slide (bandwidth on slow connections); a fixed 2-line title box on every width (a void under short titles on laptops).

## 0234: Parda's home and hubs, the catalogue gate, and a title page stub

**What:** Task 62's home (`/app/parda`) and hubs (`/app/parda/$hub`: movies, series, anime).
- **Rails are a config in code** (`src/server/parda/catalog/rails.ts`): per page, an ordered list of rails, each an id, a kind (`top10` or `poster`), a label and the TMDB request behind it, plus the rail whose first titles with a backdrop fill the billboard (5). Task 69 replaces it with `pd_rail`. The module imports nothing at runtime, so `pnpm tmdb:record` records exactly the requests the pages make.
- **Rails per page:** the home has Top 10 today (`trending/all/day`), trending this week, popular movies, series and anime, top rated movies and series, coming soon and three genre rails; movies and series have Top 10 today, trending, popular, top rated, coming soon (movies) or on the air this week (series) and five genres; anime has aired today, new this season, popular, top rated, anime films and four keyword rails (isekai, shounen, mecha, slice of life; TMDB keyword ids checked 2026-11-04). Anime's "today" and "season" are Tokyo's dates, because anime airs on Japanese dates. Genre rails ask for 100 votes and top rated anime for 200, so nothing three people rated leads a rail.
- **Loading:** `getPardaHub` returns the billboard (with each title's details, for tagline, runtime and certificate) and the first two rails; every later rail has only its head, and the loader starts `getPardaRail` for each without waiting, so it streams into the same response behind a skeleton of its size. A rail TMDB can't answer is `null` and renders "couldn't load" in place; only `UPSTREAM_UNAVAILABLE` degrades, anything else is a bug and throws. An empty rail (a takedown, a quiet day) isn't shown.
- **Lean answers:** pictures travel as TMDB paths with one `imageBase` per answer, and the client builds the srcsets (`tmdbImage` moved from `src/server/parda/tmdb/images.ts` to `src/features/parda/kit/image.ts`); overviews are cut to 280 characters (the preview shows four lines); genres are ids named by our messages; rail labels are structured (`{ key }`, `{ genre, of }`, `{ keyword }`) and rendered by the client in the page's language.
- **Trending lists** mix movies, series and people, and TMDB's `include_adult=false` doesn't reach them: the mapper keeps movies and series and drops `adult` and `softcore` items. A mixed list's Nepali fill-in matches by media type and id.
- **`withPardaCatalog`** (`src/middleware/parda.ts`): the session is optional, the region comes from `pd_settings`, the cap is null until profiles exist (Task 64), and the context is null without `TMDB_READ_TOKEN` (the page says the catalogue isn't connected). Anonymous **server-function calls over HTTP** are limited to 300 per 5 minutes per IP; a page load reads the catalogue inside its own request, so SSR isn't counted (it's bounded by the cache), and the e2e review isn't throttled.
- **A title page stub** at `/app/parda/$type/$id` (`movie` or `series`), chosen by the owner: every card and the billboard's *Details* need a target, and the full page is Task 63. It shows the backdrop between the masks (16:9, narrowed so the title stays on a laptop's first screen), the tagline, the title and facts in the lower mask and the overview. It's private until Task 63 makes it indexable; a blocked or unknown title is Parda's 404, TMDB failing a 503.
- **SEO:** home and hubs use `seo()` with JSON-LD (`WebSite` on the home, `CollectionPage` on hubs), are in `INDEXABLE` and the sitemap (`PARDA_SITEMAP`), and preload the first billboard picture in the shape each width shows (the poster below `md`, the backdrop from it).
- **Nav:** Movies, Series and Anime in the top mask and the tab bar. `/app/parda/<anything>` now reaches `$hub`, which answers Parda's 404 for anything but a hub.
- **Fixtures:** a recording's name now carries the parameters that pick the answer (`fixtureName` in `e2e/harness/tmdb.ts`, shared by the recorder, the stand-in and the tests), with date values left out so "aired today" keeps answering. Details answers are trimmed (12 cast and crew, 4 of each image kind, 6 videos, 8 recommendations and similar, certificates for US, IN and GB) and every file is one line: 96 files, 1.5 MB (3.5 MB untrimmed and indented).

**Why:** PLAN Task 62 and 12.5 (lean DTOs, rails degrade, catalogue reads through `catalog/service.ts`). Sending paths instead of srcsets keeps a home of eleven rails from carrying about 200 kB of image URLs in its HTML.

**Alternatives considered:** labels as server-rendered strings (a client-side change of language would read another locale's labels); one call returning every rail (it can't stream); counting SSR reads against the per-IP limit (the review's 18 passes of each page would trip it, and page loads are already bounded by the cache); links to a title route that doesn't exist yet (typed links refuse it) or posters without links until Task 63 (the owner chose the stub); untrimmed details fixtures (3.5 MB in the repo).

## 0235: Parda's title, credits, person and collection pages

**What:** Task 63's pages, replacing Task 62's stub.
- **Addresses:** `/app/parda/{movie|series}/{id}-{slug}`, `…/credits`, `/app/parda/person/{id}`, `/app/parda/collection/{id}` and `/app/parda/surprise`. The slug is made from the **English** title in both languages (`features/parda/slug.ts`), so a page has one address; the Nepali answer takes English's (`fillIn`). The id finds the title; a missing or wrong slug is a 301 to the canonical one, keeping the search. A title with no Latin name has no slug (`/movie/123`). Every list item carries its slug, so cards link straight to the canonical address. People and collections have no slug (PLAN 12.5's route list).
- **One details call** still holds the title page (PLAN 12.4): `append_to_response` gains `aggregate_credits` (a series' cast across seasons, with episode counts), `watch/providers`, `alternative_titles` and `reviews`, and `include_image_language=en,null` brings the logo and stills. The shared requests live in `catalog/requests.ts`, which imports nothing, so `pnpm tmdb:record` asks for what pages read. The full credits, a season, a person (`combined_credits,external_ids`) and a collection are their own cached reads ("details" class).
- **Lean answers, names on the server:** the cache keeps ISO codes (one answer per language); the page builder (`catalog/title-page.ts`) names countries and languages with `Intl.DisplayNames` in the page's language, so the browser's ICU data can't change them on hydration (Chrome's Nepali data differs, 0234). Lists are cut to what the page shows: 20 cast, 8 key crew, 12 videos, 12 of each picture kind, 12 recommendations and similar (overviews cut like the hubs'), 5 reviews of 1,200 characters, 300 per credits list, 200 per filmography department.
- **Nepali fill-in** adds the videos and reviews (TMDB filters both by language and has almost no Nepali ones), season and episode names (and replaces "एपिसोड 3"-style placeholders), the collection's name and a person's biography. Never the tagline (0232).
- **Seasons a page at a time:** a long-running series has over a thousand episodes in one season (recorded: 1,464), so the page shows 30 (`?page`). `?season` picks the season (specials last) and `?episode` opens an episode's sheet, so all three are links and work in the URL. A season TMDB can't answer stays inside its block ("couldn't load"); the page doesn't fail. "Upcoming" and "New episode" (aired within 7 days) compare with the server's date, sent in the answer, so the HTML and the browser agree.
- **Play until Task 64:** the hero is a poster facade (PLAN 12.5): Play swaps the backdrop for the player in the same box, on the first enabled source that fills its template (a series on its first episode). Nothing when the kill switch is off. No server choice, fallback or resume yet: those are the watch page's.
- **Trailers and clips** open YouTube's privacy-enhanced embed in a dialog; the iframe exists only while it's open, so a title page loads nothing from YouTube until asked. It sends `strict-origin-when-cross-origin`, because YouTube refuses an embed without a referrer.
- **The logo** is drawn for a dark ground, so it shows in the dark theme only; the light theme sets the name, and screen readers read the name either way.
- **Key crew:** a series' creators, then Director, the writing jobs, music, photography, editing and producers, merged per person. Departments, jobs, statuses and video kinds TMDB sends in English are named by our messages where we know them, and shown as sent otherwise.
- **"Surprise me"** is a route whose loader redirects to a random title from the page's popular and top rated lists (cached for an hour), minus takedowns and titles without a picture, so it works as a plain link without JavaScript. The billboard's link to it is never preloaded, or hovering would pick one.
- **SEO:** the four pages use `seo()`, titled by their content (`CONTENT_TITLED`), with `Movie`/`TVSeries`, `WebPage`, `Person` and `CollectionPage` JSON-LD, the 1280 backdrop as the preview image, and the hero preloaded. The loader (`title/load.ts`, imported lazily) builds the head; the route's `head` only renders it (`title/head.ts`). The sitemap lists the top 250 of each media type from `pd_title`, minus takedowns, with their slugs (`catalog/sitemap.ts` in `SITEMAP_SOURCES`).
- **The bundle budget is 280 kB:** every route definition is in the entry (0151), and these five routes with their search schemas took it from 274.3 to 276.0 kB. Task 70 measures the rest of Part 6.
- **Fixtures:** the recorder also writes each recorded title's full credits and first season (60 episodes, guest stars and crew cut), the first actor of the review's and the popular titles, and every recorded movie's collection; key crew and trailers are kept first when a list is cut. 160 files, 3.4 MB (1.5 before).

**Deviations from PLAN Task 63:**
- **My List, ♥, Like and Mark watched aren't on the page:** their tables come with Tasks 64 and 67, and a control that does nothing isn't shown (12.3: links and actions arrive with their data). The same goes for each season's "your progress" and the episodes' watched bars (Task 64).
- **Keywords aren't links yet:** Discover is Task 66, which adds them (as with the genre rails, 0234).
- **The sitemap has no billboard or collection titles of their own:** the billboard's are popular titles already listed, and curated collections are Task 69's tables.

**Alternatives considered:** a slug from the title in the page's language (two addresses per title, and Devanagari slugs); the full season in one answer (a thousand episodes in the HTML); the episode sheet as local state (it couldn't be linked); "Surprise me" as a server function behind a button (nothing without JavaScript); raising the budget further now (the rest of Part 6 should be measured, not assumed).

## 0236: Parda's player, progress and Continue watching

**What:** Task 64's watch page, the viewer's library tables and guests scoped to Parda.
- **The watch page** `/app/parda/watch/{movie|series}/{id}-{slug}` (`?s=&e=`), noindex. Its loader returns every enabled source filled for the title **except `{start}`** (`fillTemplate`'s `keep`), in two orders: `ok` (pinned first, then the seed position, until Task 65a ranks them) and `slow` (adaptive first). The page measures the connection on mount (`navigator.connection`, absent outside Chromium: `ok`), takes the viewer's stored pick (`pd_server`), and only then sets the iframe's `src`, so SSR renders the picture in the same box and nothing shifts. A series without `?s=&e=` plays where the viewer is (resume or next), else its first episode; an episode the series doesn't have is a 404.
- **The rules are pure** (`player/machine.ts`, `library/progress.ts`, both isomorphic and unit-tested): the order, falling back to another CDN group first, the start position (30 s earlier on another source), stuttering (2 stalls or 6 s in the first 2 minutes: a toast offers a switch, Parda never switches by itself), Up next (the last 30 s, a 10 s countdown when the profile autoplays), and Continue watching (started after 60 s or 2%, finished at 92% or 5 and 2 minutes left, next unwatched across seasons skipping specials and finished episodes, unaired goes to Schedule, complete leaves the rail).
- **Deadlines:** 15 s before Task 65a measures a source (`deadlineFor`: later p90 + 5 s, kept between 12 and 30). A needs-click source's deadline starts at the first click in the player (a window `blur` while the iframe has focus); no click is never a failure. A `none` source or one with auto-fallback off never falls back. A picked source that fails clears the pick ("back to Auto").
- **The click shield** covers the iframe once a commanding player is `ready`; Parda's bar plays, pauses, seeks and goes full screen on our wrapper, and *Player menu* lifts the shield with a warning. The bar's controls are rendered from the server (disabled until ready) when the first source obeys commands, so the bar never grows on mount (the review's CLS).
- **The redirect guard:** a click in the player arms `beforeunload` for 5 s; at any other time leaving doesn't ask.
- **uBlock Origin Lite:** the hint is the page's last block, so hiding it moves nothing below; SSR links to the notice page's `#ad-blocker`, and on mount `blockerStore(userAgent)` swaps in the store's page in a new tab with the same visible text. Phones, tablets and in-app browsers keep the notice-page link. `BLOCKER_STORES` moved to `player/blocker.ts`.
- **Progress:** the player's report is saved when its position first moves, then at most every 15 s, on pause, on the end, when switching, and on `pagehide` (a server function with a `fetch` that sets `keepalive`). The upsert throttles inside the statement (a row written under 10 s ago keeps its values unless the report finishes it or names another source), and the latest report decides `finished`, so replaying a finished episode from the start is a resume again. One row per episode: a unique constraint `NULLS NOT DISTINCT` over profile, title, season and episode (a movie has neither).
- **Without a session**, progress is kept in the browser (`pd_progress`, 50 entries) with what its card needs (title, slug, backdrop, the next episode), and a `pd_local` cookie tells the server to keep the Continue watching rail's space while the browser fills it in. **Watching never starts a guest:** a library action does (a mark, *Remove* on the server's rail, *Rewatch*), with `guest_scope=parda`, and the browser's progress is imported once a session exists, however it started (the frame's hook).
- **Marks, *Remove*, *Rewatch*:** marks are rows (`marked`, finished); unmarking deletes them; a season or series marks every aired episode. *Remove* sets `hidden_at`, so the title is back with its next save. *Rewatch* sets `rewatch_at`: older rows no longer count but stay for History (Task 67), and the player's own memory is untouched.
- **`pd_play`:** the page makes the playback id; counters only grow in the upsert and the title and source can't change under an id. Plays and *Report a problem* are public writes on `withPardaCatalog` (POSTs), rate limited per user or IP (`player/limits.ts`): 120 plays and 5 reports per 10 minutes.
- **Profiles:** `requirePardaViewer` makes the default profile `on conflict do nothing` (a partial unique index, one per owner) and honours a `pd_profile` cookie only when it names the caller's own profile. `withPardaCatalog` caps a kids' profile from the cookie; with no cookie there's no query (the default profile is never a kids' one). Picking profiles is Task 67.
- **Guests:** `GuestData` gains `section`; a `guest_scope` cookie set just before `signIn.anonymous()` seeds only that section's owners, and without one, every owner without a section (as before, since Parda's seed is a no-op). The claim merges the guest's default profile into the account's (the later row wins, like `claimSandbox`'s labels), hands other profiles over whole, and moves the guest's reports. The banner under the top mask names the deletion day, read by the layout's loader for guests only.
- **The title page:** Play is a link to the watch page with the profile's action (*Resume · 23 min left*, *Next: S2 E6*, *Rewatch*, or a caught-up note); a movie's bar sits under the picture; episodes have bars, Play and a watched mark; seasons a bar and a mark. The data's `player` became `playable`.
- **The placeholder servers** are grouped in two CDN groups (1–2, 3–4, in migration `0029`), so falling back across groups is rehearsed.

**Deviations from PLAN Task 64:**
- **`library/progress.ts` is in `src/features/parda/`,** not `src/server/parda/`: the browser applies the same rules to its own progress.
- **Volume isn't in Parda's controls:** the `parda` protocol has no volume command; the real provider's adapter adds one if it has it.
- **"A needs-click source with no click → no fallback"** is a unit test, not an e2e flow: no seeded source needs a click, and changing a row reaches the server only after the controls' 30 s cache.
- **The click shield, the redirect guard and resume are checked against the placeholder only** (0228): a real player's behaviour waits for the provider.

**Alternatives considered:** starting a guest on the first progress save (a user row for every visitor who watches a minute); a Nitro route with `sendBeacon` for `pagehide` (a second write path beside the server function); deleting rows on *Rewatch* (History would lose them); the controls row appearing on `ready` (the bar grew and shifted the page).

## 0237: Parda's admin I: sources, takedowns, reports and settings

**What:** Task 65's control pages under `/admin/parda`, each route checking its permission, each server function `requirePermission` → `withServices`, every write audited (`parda.*` actions on `parda-source`, `parda-title`, `parda-report`, `parda-settings`).
- **Sources** (`/sources`, `/sources/new`, `/sources/$id`): every field of `pd_source`. The list is the whole table (a short list read whole), in the order the watch page starts from, with each row's open reports and how many are about ads (linking to the reports filtered by that source). Enable, disable, pin and unpin are row actions; "Reorder" is the shared dnd-kit dialog and saves the whole order at once (every source once, or BAD_REQUEST). A new source starts disabled, so it's tried in the player lab first ("Test in the player lab" opens the lab on that row, `?source=`). A sandbox shows a warning, because most players refuse one (0231).
- **Templates are checked on the server** with `sourceFieldProblems` (beside `sourceProblems` in `player/templates.ts`), and each problem comes back on its own field: `movieTemplate`, `tvTemplate`, `origins`. Because a template is checked against the origins, changing the origins clears the templates' server errors.
- **Versions:** forms save from the row's integer `version` (sent as `updatedAt`, as every admin form), through Parda's own `saveVersioned` (`server/parda/admin/context.ts`; Taskline's is in its layer, 0215). Single-field changes (enable, pin, the kill switch, the purge) are last-write-wins and leave the version alone, so they never make an open form stale.
- **The controls' cache is cleared on every write** (`controls.invalidate()`, given to the services as `PardaAdminServices`): the server that took the write sees it on its next read; others within the 30 s TTL (0229). Without it the e2e flows (and an admin checking their change) would wait 30 s.
- **Takedowns** (`/titles`, `/titles/new`): media, TMDB id and a reason, named from the `pd_title` snapshot where Parda has it. A unique index (`pd_blocked_title_unique`, migration `0030_parda_admin`) makes a title blocked once; the insert is `on conflict do nothing`, and no row back is the field error on the id. Unblocking deletes the row ("Delete" in the shared list).
- **Reports** (`/reports`): open ones by default, filtered by status, kind, source and a search over the note, the title and the id; resolve, dismiss or reopen one, or resolve and dismiss the selected ones (`CrudListPage` gained `bulkActions`, beside "Delete selected", and `notice`, a block between the header and the table). A report already in the asked status records nothing.
- **Settings** (`/settings`): region (two letters), the kids' cap (TMDB's US ladder: G, PG, PG-13, R), the players' languages, the banner, the kill switch (asks before turning off) and the purge (bumps `cache_epoch`, showing how many times it has run). The kill switch is also above the sources.
- **The settings now do something:** the banner (empty English hides it) renders under Parda's top mask on every page, read by the layout's loader (`getPardaBanner`, a catalogue function that needs no TMDB); `languages` decides `{lang}`: the page's language when listed, else the first listed (`playerLanguage`).
- **Permissions:** reading any of these pages is `parda:read`; sources and settings are changed with `parda:configure`, takedowns and reports with `parda:moderate`.

**Why:** PLAN Task 65 and 12.5 ("Admin"), the CRUD standard (0173) and the legal controls of 12.2.

**Deviations from PLAN Task 65:**
- **No seeded disabled rows:** the seed is Servers 1 to 4, enabled (0228); the measured players were never seeded.
- **"Its old `pd_play` rows remain with a null source"** is a PGlite test, not an e2e step: the flow's source is an https origin that doesn't exist (so its frame-src entry can be checked), and nothing plays from it.
- **Takedowns leave rails, title pages and the sitemap** today; search and discover arrive with Task 66, through the same `catalog/service.ts`.
- **`source_order` (auto or manual) is Task 65a's,** with the measurement columns.

**Found on the way:** a unique violation inside a transaction crashed the e2e harness's PGlite socket server ("Received unexpected commandComplete message from backend"); the takedown insert avoids the failed statement altogether.

**Alternatives considered:** clearing the cache only by waiting for the TTL (an admin's change would look ignored for 30 s); a dialog for blocking a title (a page is the CRUD standard, and the palette's "Block a title" can open it); a separate kill-switch page (it belongs with the sources it stops, and the settings).

## 0238: Parda ranks its sources from viewers and a daily probe

**What:** Task 65a. Each play starts on the source most likely to play well for that viewer and title, and the admin can still pin a source or take the order into their own hands.
- **The daily rollup** (`player/stats.ts`, the second step of `GET /api/cron/parda`) reads the last 7 days of `pd_play` per source, per connection band and in all (`grouping sets`), leaving party plays out, plus the probe's runs, and writes the day's `pd_source_stat` rows with each source's score. Running it again the same day replaces the day; rollups, probes and spent failures older than 35 days are pruned. A rollup failure doesn't stop the title refresh, or the other way round.
- **The score** (`player/ranking.ts`, pure) is the plan's, with its weights unchanged: `availability × (0.4 × quality + 0.4 × smoothness + 0.2 × speed) − ads`. Quality is height ÷ 1080 capped at 1 (the plan's 0.67 and 0.44 for 720p and 480p are that ratio), unknown 0.5. With 20 plays or more, availability, smoothness and speed are the viewers'; under 20, availability is the probe's alive rate and smoothness and speed are neutral (0.5), because the runners aren't where the viewers are. With neither, no score. A `none` source is never scored. The 12.4 table, as measures, ranks Vidy first (a unit test).
- **The orders are made at each play** from the latest day's scores and the rows as they are now, not stored: pins, enabling, the admin's adaptive flag and the mode apply at once, while the scores (so the automatic order) still change only once a day. Pinned rows lead in both modes. In automatic order an unscored row keeps its seed slot and the scored rows fill the others by score (ties by seed). `slow` keeps pins first, then adaptive sources, each part in the `ok` order.
- **Exploration:** in automatic order, with no pin, and only once some source has 20 plays, 5% of plays start on a measurable source with fewer. Without the last condition every play would roll the dice on a fresh install, where no source has data, and the e2e flows (and a new site's first viewers) would start on random servers.
- **Per-title failures** (`pd_source_title_fail`): a playback that turns failed (the transaction compares the row before and after, so a repeat counts once) counts against its source on that title. A failure from someone other than the first reporter within 24 h skips the source for that title for 24 h. Who reported is a hash of the rate limiter's key (the user, or the hashed IP), kept at most 48 h; the same client failing again changes nothing, so one client can't hide a source. These failures have their own limit (10 an hour per client); past it a failure still counts in the rollup. A skipped source goes last, not away: it stays in the server menu and is tried when the rest have failed.
- **Deadlines and labels:** with 20 plays, a source's failure deadline is its p90 start + 5 s (12–30 s), else 15 s. The server menu's quality ("Server 2 · 1080p") is the admin's quality, else the probe's.
- **The admin's word wins over the probe's:** `pd_source.adaptive` is now nullable (null: the probe's) and `pd_source.quality` (a height) is new. Migration `0031_parda_ranking` turns every existing `false` into null, because `false` was the column's default, not anyone's choice; `true` stays.
- **The probe:** `GET /api/parda/probe` names each enabled source's absolute addresses for the most popular movie, series and anime in `pd_title` (anime: TV with TMDB's Animation genre, because the snapshot doesn't keep the original language), past takedowns, and nothing while playback is off. `POST` takes up to 200 strict results and drops unknown sources. Both need `Bearer PARDA_PROBE_SECRET`; without it the route is a 404. `scripts/probe-sources.ts` (`pnpm parda:probe`) plays each in real Chrome on a page it serves itself at the app's origin (so a player framed only by this app, like the placeholder, still plays), reads the longest `<video>` in every frame or else the player's position messages, takes the ladder from `#EXTM3U` responses, clicks the centre when nothing plays, and closes and counts popups. `.github/workflows/parda-probe.yml` runs it daily at 01:40 UTC, before the rollup, when the repo has the `PARDA_PROBE_URL` variable.
- **The admin:** the sources page shows each row's rank today, score (and whether it's the probe's), plays, failure rate, median start, stall seconds per minute, quality (set or probed), popups per click and last probe; CDN group and player flags moved behind the Columns menu to make room. The order's mode is a switch beside the kill switch (`setPardaSourceOrder`, audited `parda.source.order`, its own write like the kill switch). The form's adaptive flag and quality are selects whose first choice is "From the probe".

**Why:** PLAN 12.2 ("Order", "Quality") and 12.5 ("Source ranking").

**Deviations from PLAN Task 65a:**
- **Orders aren't stored,** only scores: see above. The plan's "computes the score and the `ok` and `slow` orders" is met at read time from the stored scores.
- **One client can't hide a source:** the plan asked for a rate limit; a limit alone still lets one client fail a title twice. The second failure must come from someone else.
- **Skipped sources go last** rather than leaving the order.
- **The probe hasn't run against a real provider:** Servers 1 to 4 play no video, so it measures start time and nothing else (0228). Its quality, ladder, popups and hosts wait for the provider, as the player lab's questions do. Its Actions minutes can't be checked from here: the owner checks them after the first runs.
- **The e2e flows set standings through the harness** rather than running the rollup on seeded plays (the cron would also refresh `pd_title` from fixtures that don't cover it); the rollup itself is covered on PGlite.

**Alternatives considered:** racing hidden iframes and a speed test from the browser (rejected in 12.5); storing the orders with the scores (an admin's pin or mode would wait for the next run); a per-title skip from any two failures (one client could hide a source for everyone); requiring the original language for anime in the probe (the snapshot would need a new column for one probe title).

## 0239: Parda searches and discovers through the catalogue service

**What:** Task 66. Search (an overlay and a page) and Discover, both reading TMDB through `catalog/service.ts`, so takedowns apply to them like every other list.
- **The overlay** (`features/parda/search/search-overlay.tsx`, cmdk with its own filtering off) opens from the top mask's Search, Ctrl/⌘ K or `/`. It's a `lazy()` chunk loaded on first use; the button is a link to the search page, so it works without JavaScript. Empty, it lists this browser's recent searches and recently viewed titles and people (`search/recent.ts`, localStorage, try/catch, never sent) and the home's trending rail (the same query, no new function). Typed, it asks `getPardaSuggest` after a 250 ms pause, from two letters, and lists "See all results" first, so Enter opens the page; the arrow keys move through the rest.
- **The search page** (`/app/parda/search?q=&tab=&page=`, noindex) has four tabs (all, movies, series, people: `search/multi`, `search/movie`, `search/tv`, `search/person`), 20 a page up to TMDB's 500, and for no query or nothing found, tips, a link to Discover and the trending titles. Its box is a GET form inside `<search>`; it searches on submit, not while typing, so the statistics hold what people meant to search.
- **`pd_search_stat`** (migration `0032_parda_search`): one row per UTC day and normalized query (NFKC, lower case, single spaces, 100 characters) with a count and whether the latest search found nothing. No user, profile or IP. Only the search page writes it, and only for a search really shown: its first page of all kinds, from the loader when it isn't a preload (`notePardaSearch`, which reads the answer the page just cached).
- **Discover** (`/app/parda/discover`, indexable, canonical without its filters) is a `FilterBar`: type, genres (TMDB's per type), years, a minimum score, a runtime band, original language (named on the server, 0234), a series' status, a network for series or a studio for movies (a fixed list of TMDB ids checked against its API on 2026-11-05) and sort. `?keyword=` comes from a title's keywords, named from `keyword/{id}`. The server keeps only what applies to the type (`applicableFilters`), so a stale field after switching type does nothing.
- **Sorting by score or date has a vote floor** (score 200, newest 10, oldest and title 50; a minimum score 50), and newest stops at today, or each list would open on titles nobody has seen or that aren't out.
- **Rails link to Discover:** `discoverOfRail` turns a rail's discover request into Discover's filters when it can (genre, language and keyword rails); rails with dates or other lists (trending, airing this week) have no "See all".
- **Limits:** a search without a session (the page with a query, the overlay; not the statistics' note) counts against its own per-IP limit, 150 per 5 minutes, page loads included, beside the catalogue's 300 for direct calls. Over it, the page says so in place of results (`limited`), rather than failing, and the overlay shows the same line.
- **Requests are pure** (`catalog/discover-requests.ts`, like `rails.ts`), so `pnpm tmdb:record` records exactly what the pages ask: Discover's samples, the two search samples in every tab, the first search hit's title, and the popular movie's first keyword.

**Why:** PLAN Task 66 and 12.5 ("Catalogue": takedowns in one place; "Routes": `/discover`, `/search`; "SEO": Discover indexable, search not).

**Deviations from PLAN Task 66:**
- **The kids' cap doesn't filter search or Discover yet:** no screen makes a kids' profile until Task 67, which applies the cap to every list at once.
- **About left the phone's tab bar** for Discover (the footer links it on every page), and the top mask shows About and the language only from `lg`: at 768 px seven links and the controls overflowed.
- **No 90-day prune of `pd_search_stat` yet:** Task 69 reads it and prunes it with `pd_play`.

**Found on the way:** the billboard test failed after re-recording, because a takedown brings in the sixth title and a Nepali answer can lack a backdrop the English one has; the recorder now keeps two spare billboard titles.

**Numbers:** entry 279.9 of 280 kB (278.7 before): two routes and Discover's URL contract. The next task with a route must trim route options or raise the budget, with a decision.

**Alternatives considered:** counting searches inside the page's server function (a hover preload would count, and the query cache would hide repeats unevenly); `FilterBar` for the search box (it applies after each pause in typing, which would count "sta", "star", "star w"); free-text network and studio ids (TMDB has no Nepali names for them, and a select works without JavaScript); TMDB's `with_genres` as "any of" (a pipe): "all of" is what a viewer narrowing a list expects.

## 0240: Parda's library, profiles and the kids' cap

**What:** Task 67. The library at `/app/parda/library/{list,favourites,continue,history}`, profiles at `/app/parda/profiles` (both noindex), the save buttons, the home's personal rails, and the kids' cap applied to every catalogue read.
- **Tables** (migration `0033_parda_library`): `pd_list_item` (My List is `watchlist`, ♥ is `favourite`, unique per profile, kind and title), `pd_favourite_person` (the name and portrait as TMDB gave them: people have no snapshot table), `pd_rating` (`like` or `dislike`; taking it back deletes the row), `pd_account` (the email digest, per user, never for a guest), and `pd_title.certification_checked_at`.
- **Saving a title reads it through the catalogue** (so a takedown or a kids' cap refuses it, a 404) and writes its snapshot to `pd_title` (titles in both languages, pictures, year, genres, its US certificate). My List and ♥ are named and sorted from `pd_title` with no TMDB call; the daily refresh keeps the rank and never deletes a row (0229). History names its titles through the catalogue, as Continue watching does, because watching writes no snapshot.
- **The buttons:** the `_parda` layout loads, for a session, the profile and its saved keys (`getPardaSaved`, the latest 2,000 of each kind), so every + My List, ♥ and Like renders pressed or not from the server. A press changes the keys at once, writes, then reads the library again; without a session it starts a Parda guest first (`useEnsureViewer`, as marks do). Cards take the button through a new `action` slot on `PosterCard`, a sibling of the link over the poster's corner (like Continue watching's *Remove*): shown on hover or focus for a fine pointer, always on touch and when listed.
- **History** is the progress rows by day in `APP_TIME_ZONE`, each title once a day with its episodes, 60 rows a page. Taking a day out deletes those rows, so Continue watching forgets them too; *Clear history* (confirmed) deletes every row and every `pd_continue_state`.
- **Personal rails** on the home, awaited by its loader for a session: "Because you liked …" (TMDB's recommendations for the latest liked title, else the latest ♥, minus Not for me and My List) and "New from people you love" (the eight newest favourite people's titles from the last two years and those to come, newest first, talk shows out).
- **Profiles:** at most five per owner; the default is the account's own and never a kids' one (dropping the cookie must never lift a cap). Pictures are eight drawn icons, not uploads. A kids' profile can only switch: adding, changing, deleting and locking are FORBIDDEN from it. Region is a TMDB watch region or Automatic; the players' language is one the admin lists or Automatic; autoplay is the Up next switch.
- **PIN locks:** any profile can have a four-digit PIN (scrypt, a random salt). Choosing a locked profile from another asks for it, five tries per profile in 15 minutes; a wrong PIN is a field error. The `pd_profile` cookie for a locked profile carries `id.HMAC(secret, id, pin hash)`, so knowing an id opens nothing and a new PIN ends every old cookie. Without a usable cookie a browser is on the default profile, or on the oldest unlocked one when the default is locked (so a kid who clears cookies lands on their own profile); when every profile is locked, the default. A locked profile is changed only from inside it, so another adult profile can't lift its lock.
- **Switching** sets the cookie and reloads Parda at its home: every cached list may differ for another profile (a cap, a region).
- **The kids' cap** (the profile's, else `pd_settings.kids_cap`) in `catalog/service.ts`, the one module every read goes through:
  - lists TMDB can filter are asked as discover queries with the cap's exact US certificates (`certification_country=US&certification=G|PG`; TV gets TV-Y…TV-PG for PG): discover rails, and a type's popular, trending and top rated lists (`cappedRequest`, pure, beside `rails.ts`). `certification.lte` isn't used: TMDB counts NR as below every rating, so it let unrated titles in (checked 2026-11-05);
  - everything else (trending of both types, upcoming, on the air, search, recommendations, similar, filmographies, collections) keeps only titles whose US certificate `pd_title` knows to be within the cap. An unknown certificate is out (fail closed);
  - a title over the cap, or with no US certificate, is a 404, and so are its season and credits.
- **Certificates:** the daily job's new step asks `movie/{id}/release_dates` and `tv/{id}/content_ratings` for the ranked titles never asked, then those asked over 30 days ago, 400 a run, four at a time; a failure is tried again next run. The controls cache the known certificates for 10 minutes. Saving a title writes its certificate too.
- **The cap left the cache key:** it decides which requests are made and what passes, never TMDB's answer to one, so a kids' page shares the cache with everyone's.
- **Region:** the profile's, else `x-vercel-ip-country` when TMDB has watch data for that country (`TMDB_REGIONS`, 139 on 2026-11-05, no NP), else the admin's. The catalogue now reads the default profile when there's no cookie (one query) so its region counts.
- **Players' language** (`{lang}`): the profile's when the admin lists it, else the page's rule (0237).
- **Guests:** the claim merges the guest's My List, ♥, favourite people and likes into the account's default profile (the account's row wins, a later like wins).
- **Fixtures:** the recorder also records a kids' home (each capped rail at PG); `pnpm tmdb:record --kids` adds only those files, which is what this task did (16 files) instead of re-recording all 224.

**Why:** PLAN Task 67 and 12.5 ("Kids", "Data model", "Guests").

**Deviations from PLAN Task 67:**
- **The PIN locks a profile** rather than being a kids' profile's own: a PIN on the kids' profile would keep others out of it, not the kid in it. Locking the parents' profiles is what keeps a kid in theirs.
- **No automatic "Who's watching?" on arrival:** the picker is a page linked from the account menu ("Switch profile" from two profiles); redirecting every page load to it would cost a query and a hop for everyone.
- **Without a session the library says how it starts** rather than listing the browser's own progress (Continue watching stays on the home's rail): that progress needs the catalogue's image base, which only the catalogue's pages carry.
- **The kids' home has no billboard and no Top 10 in the e2e build:** both come from the mixed trending list, filtered through `pd_title`'s certificates, which the harness never fills.
- **The digest is only the opt-in;** Task 68 sends it.

**Found on the way:** the four flows that start a guest with the first click (Task 64's "marking a season watched" among them, flaky since Task 66) clicked before hydration; they wait for the network to settle first now. The title hero's actions, four buttons longer, crushed its facts at 768 px: they sit under the title until `xl`. Seven top-mask links overflowed at 1024 px: About shows there from `xl` (the footer has it), and the links don't wrap.

**Numbers:** entry 280.8 kB (279.9 before): two routes. The budget is 285 kB (was 280): Tasks 68 to 69a add four routes, and Task 70 measures and trims.

**Alternatives considered:** a title snapshot on each list row (a second copy of `pd_title`); filtering every list through `pd_title` (the kids' rails would be nearly empty until the certificates fill in); a details call per title to check its certificate (hundreds of TMDB calls for a kids' home); `certification.lte` (lets NR in); a plain profile id in the cookie for a locked profile (anyone who saw the id could open it).

## 0241: Parda's schedule and new-episode alerts

**What:** Task 68. A daily new-episode check with alerts per profile, the bell, the home's New episodes rail, the email digest, and the schedule at `/app/parda/schedule` (noindex).
- **Following:** a profile follows a series it has in My List or ♥, or played or marked in the last six months (Continue watching's window). No Follow button: what a viewer already does says what they care about.
- **Tables** (migration `0034_parda_alerts`): `pd_follow_state`, one row per series for all profiles (the latest aired episode the check saw, the next air date, `ended`, `checked_at`), and `pd_notification` per profile (a range of one season, `episode` to `last_episode`, with the series' names, poster and backdrop as data, `read_at`, `emailed_at`; unique per profile, series, season and last episode). `pd_account.locale` holds the digest's language, the page's when it was chosen.
- **The check** (`notify/check.ts`, the daily job's fourth step): every followed series not taken down is asked `tv/{id}` in English with no appends, once a day (20 h since the last check), or once a week when TMDB says it ended or no longer has it; at most 1,500 a run, the longest unchecked first. Seven at a time, each batch at least 200 ms, so under 35 requests a second (TMDB allows about 40, PLAN 12.4). Ten failures in a row is TMDB down: the run stops and the rest wait a day.
- **What's new** (`notify/rules.ts`, pure): the first check only records where a series is, so following a long-running series alerts nothing. After that, when the latest aired episode is past what the check saw, the range is the rest of that season, or a new season from its first episode, so a whole season dropped at once is one alert. Specials (season 0) and episodes that aired over 14 days ago (a gap in checking, or TMDB filling in old data) aren't news.
- **Who's told:** every profile following the series at that moment, in the transaction that moves the state, minus a profile that already finished the range's last episode and a kids' profile whose cap `pd_title`'s certificate doesn't allow (unknown is out, as everywhere, 0240). Takedowns stop the check asking at all; the bell and the rail hide a blocked series' alerts.
- **The digest** runs after the check's transactions committed (as 0214): one email per account that chose it (`pd_account.digest`, never a guest), with the unread alerts of all its profiles from the last week, a series once, in the account's language. Rows are claimed (`emailed_at`) before the send, a failed send hands them back for tomorrow, and read alerts are claimed without a line. The email links each series' first new episode on the watch page, the schedule, and the profiles page to stop it. Template `parda-digest` in `parda-emails.tsx`, a layer file.
- **The bell** sits in the top mask for a session, between the theme and the account; the layout loads its alerts (the latest 30 and the unread count) beside the profile and its saved keys, so the count renders with the page. Opening it marks every alert read and keeps the dots on what was new until it closes. An alert opens the watch page at its first new episode; the bell's footer leads to the schedule.
- **New episodes** on the home: each series once, from its latest alert of the last 30 days, until the profile finishes that alert's last episode. It's part of `getPardaForYou`, which the home's loader already awaits for a session, so it costs no new function.
- **The schedule:** the profile's followed series (the 60 most recently active) for the 14 days from today, from each series' details (its next episode) and that season's dates (both cached a day, through the catalogue service), plus anime airing in the 7 days from today: TMDB's discover list of anime with an air date in the week (20 most popular), each placed by its details' latest or next episode. By day, followed series first by title, then anime; an episode in both shows once. Days with nothing on are left out.
- **Today is the viewer's:** Vercel's `x-vercel-ip-timezone`, when it names a real zone, else `APP_TIME_ZONE`. Air dates are the airing country's dates as TMDB gives them; without a time there's nothing to convert.
- **Links:** the schedule is in the account menu, the bell's footer and Parda's footer (a visitor reaches it too: anime is for everyone), not the top mask, which is full (0240).

**Why:** PLAN Task 68 and 12.5 ("Data model": `pd_follow_state`, `pd_notification`).

**Deviations from PLAN Task 68:**
- **"Followed" is defined here** (the plan didn't): My List, ♥ or recent watching, with no Follow button.
- **The state is per series, not per profile:** one TMDB call per series however many follow it, and the first check's baseline is the series', so a profile that follows later is told from then on.
- **The schedule reads TMDB through the cache at page load** rather than from `pd_follow_state`: a series followed today shows today, and takedowns and caps apply as on every page.
- **The schedule's anime list shares its recording** with the anime hub's "Airing today" (fixture names drop date values); the details of the week's titles aren't recorded, so the e2e schedule has no anime. The PGlite tests patch the airing data they need.

**Numbers:** see PLAN Task 68.

**Alternatives considered:** a state per profile and series (a TMDB call per follower, and a first-check baseline per profile); TMDB's `tv/on_the_air` for anime (every country's series, and no day); TMDB's changes feed (it says a series changed, not that an episode aired, and still needs the details); a browser time-zone cookie (the first page would still need a zone, and a reload once it's set); an instant email per alert (the daily check makes them all at once anyway, so the digest is the instant email).

## 0242: Parda's admin II: overview, curation and layout

**What:** Task 69. `/admin/parda` (the overview), `/billboard`, `/collections` and `/layout`, each server function `requirePermission` → `withServices`, read with `parda:read`, changed with `parda:curate`, every write audited (`parda.billboard.*`, `parda.collection.*`, `parda.layout.update`). Curated collections at `/app/parda/c/$slug`. Tables `pd_billboard`, `pd_collection`, `pd_collection_item`, `pd_rail`, `pd_daily_stat` and the column `pd_play.viewer_key` (migration `0035_parda_curation`).
- **Read through the controls:** slots, collections and rails are one more entry in the controls' 30 s cache (`controls.curation`, `src/server/parda/curation.ts`), cleared by every write, so a page's read adds no query. That module holds the pure rules and imports nothing from the catalogue, which would be a cycle.
- **Curated titles go through `titleDetails`:** takedowns and kids' caps apply with no code of their own, and a blocked title drops out of a slot, a rail and a page by itself.
- **A title is read when it's chosen,** on the server, and its snapshot kept in `pd_title`: a forged or blocked ref is refused on its field, and admin lists name their titles without TMDB. It happens before the audited transaction, so a TMDB call never holds one open.
- **Overview's sources:** finished days from `pd_daily_stat`, today live from `pd_play` (a morning rollup of today would be stale all day), and the range's lists from their rows, which the 90-day prune bounds and the `created_at` index serves.
- **The rollup fills in:** it recomputes every day since the last stored one, so a missed cron run loses nothing, and a repeat replaces the same rows.

**Why:** PLAN Task 69 and 12.5.

**Deviations from PLAN Task 69:**
- **Unique viewers are per day.** `pd_play` deliberately holds no user or IP (12.5, 0236), so "unique viewers" had nothing to count. `viewer_key` is an HMAC of the user or hashed IP with the UTC day: a day's viewers can be counted, and nobody can be followed from one day to the next. Different days' keys can't be compared, so 7 and 30 days show the average per day, labelled as such, not a true unique count over the period. A stable key would give that number, at the price of tracking viewers across 90 days; the owner can ask for it.
- **`pd_rail` isn't seeded.** The config is the starting state: no rows means its order, and rows that don't name a rail leave it on, last. A seed would copy the config into a migration, and a rail added in code later would stay invisible until someone added a row. A row is written only when the admin saves.
- **"Curation" is two pages,** `/billboard` and `/collections`, because each is a list with the shared `CrudListPage` (delete, export, row actions), which takes a whole page.
- **Collections also have a description,** optional and in both languages, because a page without any text gives search engines only a generated line.
- **A collection placed as a rail reads each title's details,** at most 50, cached for 24 h, because `pd_title` has no overview or score for the poster's preview.
- **Slots also belong to a page** (the home or a hub), since each has a billboard.
- **Server failure rate is a table with meters, not a chart.** The only other chart here is the daily plays. With few servers, a bar chart drew a page-wide block, and a rate means little without its plays beside it.

**Alternatives considered:** a stable hashed viewer id (see above); a client-made id in the browser (a persistent tracker needing consent, and easy to reset); a jsonb of top titles per day in `pd_daily_stat` (daily top lists can't be added up into a true 30-day top); seeding `pd_rail` in the migration (see above).

**Numbers:** see PLAN Task 69.

## 0243: Parda's watch party: Ably, and sync through commands

**What:** Task 69a. A shared link plays one title together, on a hosted realtime service, with `pd_party` and `pd_party_member` behind it (docs/guides/parda.md, "Watch party").

- **Ably, not Pusher.** Checked 2026-11-05: Ably's docs give its free package 200 concurrent connections, 200 channels, 6 million messages a month and 50 messages a second per channel; Pusher's sandbox has 100 connections and 200,000 messages a day. Pusher's client is smaller (17.6 kB gzipped against 38.2 kB for `ably/modular` as built here), but it loads only on the party's page, so that decides nothing. A room sends few messages: presence, and what people press.
- **Sync through commands only.** No player reports buffering or takes a speed, and a page can't reach inside another origin's frame. Full sync is for sources that obey commands. Every other source starts together and runs on its own, with no pause on buffering, and the page says so and offers a source that can.
- **An Ably JWT, no server SDK.** Ably documents the format, an HMAC is a few lines, and the SDK would be a large server dependency for one signature. The e2e relay checks the same token, so the path from the function to the channel is real there.
- **A member's id in the channel is `pd_party_member.id`,** never a user id, so nobody in a room learns anyone's account.
- **The reducer is pure** (`party/sync.ts`): the rules are the hard part, and each has a unit test with no browser, clock or channel.
- **The server keeps what clients can't be trusted with:** seats, the host, ending. The channel carries everything else, and anyone in it can publish anything, so messages are parsed, the host's count only from the host, and a source is named by id from the page's own list. Pausing a room is open to everyone by design, so a member can annoy a room but can't send it anywhere.
- **Ending reaches a room through its pulse,** at most 30 s later, plus the controls' 30 s cache. It needs no server-side publish and still works with the channel down, and a 404 on the next token or pulse closes the door to a modified client too. Its player keeps running until then, as any open page does after a takedown.

**Why:** PLAN 12.2 and Task 69a.

**Deviations from PLAN Task 69a and 12.5:**
- **`pd_party_member`:** the limit of 10, the longest-present rule and an id that isn't a user id need a row per member; a seat is free once its member left or hasn't pulsed for 90 s.
- **`PARDA_REALTIME_URL`:** the plan's relay needs an address. It's for e2e only, and with it `connect-src` gains the relay instead of Ably.
- **A room starts by itself only with two or more people.** With the plan's "once all are", a host alone would start at their own *Ready*, before anyone arrived.
- **A party starts where the host is** on the watch page.
- **`pardaHead`, not `privateHead()`,** as the watch page: the layout already makes it noindex.

**Not tested against the real service:** no key exists yet, so `connectAbly` and the CSP's Ably hosts haven't run. All the flows use the relay.

**Alternatives considered:** Pusher (above); a server-side publish on the kill switch (a server SDK or REST call, and it reaches only those still connected); a WebSocket server of our own (Vercel functions can't host one); user ids as client ids (they'd reach everyone in the room); a host-only control scheme (the plan has anyone control play, pause and seek).

**Numbers:** see PLAN Task 69a.

## 0244: Part 6 reviewed: what changed and what stayed

*Task 70. Supersedes 0240's "when every profile is locked, the default" (PIN locks).*

- **The security review** covered `6c5c4e5..HEAD` (Tasks 59 to 69a). `/security-review` couldn't run as written, because this clone has no `origin/HEAD` and the skill would have pasted a 125,000-line diff into one context. An agent ran the same brief instead: high-confidence, exploitable findings only.
  - **One finding, MEDIUM, fixed.** With every profile locked and no proof in the `pd_profile` cookie, the fallback handed over the locked default. Someone with the browser (a child on a shared laptop) could delete the cookie and get the adult's library and history. They could then lift the PIN: `switchProfile` and `setPin` treated "the profile you're in" as proof.
  - **The fix:**
    - **An account keeps one profile without a PIN.** `setPin` refuses to lock the last open profile, and `deleteProfile` refuses to delete it, with "One profile stays without a PIN: it's the one Parda opens when no PIN has been entered." So the fallback always has an unlocked profile to land on. A single profile with a PIN guarded nothing anyway, because the fallback opened it.
    - **`PardaViewer.opened`:** true when the profile has no PIN or the cookie proved it. Only an opened profile counts as "inside it" for `switchProfile`, `setPin`, `updateProfile` and `deleteProfile`.
    - **`browsingProfile` is null** when every profile is locked and none is proved, so the catalogue browses as a visitor's would.
  - **What's left:** rows locked before this rule, or two locks racing, can still leave every profile locked. Library reads then still land on the locked default, but its lock can't be lifted and nothing can switch into it without the PIN. Parda isn't deployed yet (its migrations haven't run on Neon), so no such rows exist.
  - **Found sound** (the agent's list): every function's guard and its order; profile and owner scoping (no client-sent profile or owner id anywhere); PIN hashing, rate limit and cookie proof; the kids' cap and takedowns from every entry point; the party's token (one channel, 30 min, renewed only with a seat), seats under a row lock, host-only actions; the probe's bearer check (constant time, 404 without it); the cron secret; source origins and templates (no way into the CSP header or `script-src`); `postMessage` origin and source checks; the placeholder player's escaping and its own CSP; TMDB paths (no SSRF) and JSON-LD escaping; redirects; the guest claim; server-only secrets and dehydrated data; the digest email.
- **The finish review** (the `impeccable-finish-reviewer` agent, against the contract, the Masking comp and 97 screenshots of the production build): "ship after fixes", eight items.
  - **Fixed:**
    - **The phone billboard's actions were under the tab bar** at 390×844, found by a viewport-only capture before the agent ran. The 2:3 screen now narrows to the height left between the top mask, the lower mask (15rem) and the tab bar, and the masks close in at the sides. At 390×844 that's a 325 px poster.
    - **The billboard offers Play and My list,** as the comp and the first viewport have it. Play goes to the watch page when a source can start the title (`isPlayable`, now in `catalog/playable.ts` and shared with the title page), and *Details* takes its place when none can. *Surprise me* stays (0235), as its icon alone on phones.
    - **The scrim:** solid only where two subtitle lines and their padding sit (4.5rem on phones, 5.5rem from `md`), then gone 2.5rem higher instead of at 10rem. The 4.5:1 test still holds.
    - **Nepali titles in a third language.** Without a Nepali translation, TMDB answers a title in its original language (モブサイコ100, Socias por accidente), not blank, so the blank check never fell back. A Nepali title (or a collection's name) now counts only when it's written in Devanagari; otherwise it's the English one (`nepaliName`).
    - **Yellow's three jobs:** rating stars, Top 10 numbers and avatar letters are ink now. On-states (a checked My list, a filled ♥, the current tab's bar, the slide indicator) keep the action colour, which is ink in light.
    - **Square corners:** the library's tabs, the poster's quick ♥ and the profile's lock badge were round.
    - **The 404's heading** is in Anek. The shared page gains `NotFound({ titleClassName })`; `NotFoundPage` stays the router's.
    - **The display title** reaches 64 px at 1280, as the contract says (it reached 58 px).
    - **"My list"** in sentence case in English.
    - **The placeholder player fits a phone's 219 px frame,** and its button is square.
  - **Kept:**
    - **The logo in the dark theme** (0235): the reviewer saw a grey box because the fixtures' pictures are placeholders. TMDB's logos are the titles' own lettering.
    - **The poster column and the actions on the title page,** and *Surprise me* (0235).
    - **Empty states** use the shared `EmptyState`, and the seek bar is the shared slider with its round thumb: shared kit, not Parda's own.
  - **Left for later (the owner's call):** the watch page's lower mask as the comp draws it, with the title at its left, the servers as plain buttons, one ad-blocker button and a full-width progress line. Today it's the Task 64 layout (0236): a server menu, the ad-blocker note under the description, and the title below the mask. That's a redesign of the player chrome and its e2e flows, not a wrap-up fix.
  - **Also left, found by the design record:** the contract's signature interaction, the masks gliding to the next picture's shape on navigation, was never built. Only the billboard's pictures cross-fade. It would need view transitions across Parda's routes.
- **The design record** is `docs/design/parda.md` (the `impeccable-documenter` agent, from the shipped code), stripped with the layer.
- **The template matrix** (CI's template job by hand, in short scratch clones with CI's env, plus `--keep-parda --keep-taskline`) failed in two rows at first. Nothing is pushed during a part, so the job hadn't run since Task 59:
  - **Stripping every layer broke `e2e/review.spec.ts`.** Biome had moved the `// @parda` marker off the line that opens `if (… "parda-curated") {` onto a line of its own, so stripping left an open brace. The block now uses `parda:start` and `parda:end`, as 0226 did for `vite.config.ts`.
  - **`--keep-parda` lost `ChartColumnIcon`,** marked `@taskline` in `admin/sections.ts`, though Parda's overview used it too. Parda's overview now has its own `ChartNoAxesColumnIcon`, marked `@parda`.
  - **`setGuestScope`** is tagged `@public`: only Parda calls it, and a project without Parda keeps it as core, like 0226's helpers.
  - Then every row passed: all layers, each `--keep-…` and `--keep-parda --keep-taskline`, with both `new:feature` runs.

**Why:** PLAN Task 70.

**Alternatives considered:** a "door" state (a viewer with no profile until a PIN is entered) instead of the one-open-profile rule. It would mean a refusal in every library function and a picker that works without a profile, so it's a larger change for a case the rule removes. Also considered: keeping *Details* on the billboard (the comp and the first viewport both have Play), and a 45% gradient for the scrim, which fails the 4.5:1 test on a white picture.

## 0245: Part 6 measured (Task 70)

Measured on the owner's Windows machine (Node 24.11, 12 threads, 11.7 GB), 2026-11-05.

- **The library's queries, on a heavy seed:** PGlite, so these are CPU and plans, not Neon's network. One profile has 400 movies and 80 series of 36 episodes over a year (3,280 rows), 1,000 titles on My list, 300 ♥ and 300 ratings. 200 other profiles hold 44,400 rows, for 47,680 progress rows and 11,300 list rows in all; `pd_title` has 4,000 titles. Each query is the repository's own SQL, captured at the driver, with `EXPLAIN ANALYZE`, best of three warm runs.

  | Read | Queries | Execution |
  | --- | --- | --- |
  | Continue watching (`recentTitles`) | 2 | 3.6 + 1.4 ms |
  | A series' rows (title and watch pages) | 2 | 0.0 + 0.1 ms |
  | My list by added, page 1 | 2 | 0.2 + 2.3 ms |
  | My list by title, page 20 | 2 | 3.3 + 2.1 ms |
  | My list, series by year | 2 | 0.4 + 0.4 ms |
  | History, page 1 / page 20 | 1 | 0.1 / 0.7 ms |
  | Saved keys (the badges), 500 | 1 | 0.3 ms |
  | Likes | 1 | 0.3 ms |

- **What the plans say:** no new index.
  - Continue watching and History start from `pd_progress_recent_idx` (profile, `updated_at`).
  - A series' rows come from `pd_progress_episode_unique`, and My list's pages from `pd_list_item_recent_idx`.
  - The list's count and its title sort read `pd_title` whole (a seq scan of 4,000 rows, under 1 ms), because a hash join is cheaper than looking up 1,000 keys at that size. On a much larger snapshot the planner moves to the primary key, which is there.
  - Ratings scan the profile's 300 rows.
- **Every page's JavaScript:** 283.5 kB gzip (budget 285; 270.5 at the end of Part 5). Parda's pages add on top of it:
  - viewer pages: profiles 196.9 kB (the form and its dialogs), Discover 85.6, the library 84.5, search 78.1, watch 72.6, a title 70.6, the schedule 64.5, a party 64.2, a person 62.8, credits and collections 61, home and hubs 60.7, sign-in 26.6, about 4.4;
  - the layout adds 51.4 kB;
  - the admin's heaviest are the collection and billboard forms, about 204 kB.
- **Lighthouse 13.6, mobile, simulated throttling,** behind a local HTTP/2 proxy with brotli, as Vercel serves pages. The harness server compresses nothing, and over HTTP/1.1 Lantern queues its 150 early requests six at a time.
  - **Scores in three runs:** the home 73, 73 and 80; a title 85, 85 and 80. Accessibility 100 on both, best practices 100 on the home and 96 on the title, SEO 100. CLS 0, FCP 1.1–1.2 s, TBT 170–430 ms.
  - **LCP 3.8–4.6 s simulated, 375 ms observed.** The billboard's or title's picture is the LCP element. For an image LCP, Lantern counts every request started before the paint: 150 of them, with 285 KB of JavaScript, 159 KB of fonts (Anek's variable width file alone is 112 KB), 54 KB of HTML and 31 KB of CSS. Taskline's landing has a text LCP and scores 968 ms on the same JavaScript.
  - **The plan's ≥ 95 isn't met.** Getting there means fewer bytes before the first paint: no Anek preload on phones (its no-shift fallback is measured, 0232), a subset of Anek, or a smaller entry. That's the owner's call.
  - **One change made here:** the hero picture is preloaded from where it renders (`preloadHero` calls `ReactDOM.preload` with `fetchPriority: "high"`). React puts it first in `<head>`, where the route `head()` link sat 78th, after 65 modulepreloads and both fonts. A browser fetches it first. Lantern's number barely moved, because it counts the same 150 requests either way.
- **`pnpm test:e2e`,** the full suite, with 0244's fixes and before the preload change: 2,598 passed and 1 flaky in 37.1 min. The flaky one was `/admin/audit` in Nepali, dark, at 1280: a CLS of 0.0224 from its table's rows on a loaded machine. It passed on retry and isn't Parda's code. After the preload change, Parda's flows passed 66 of 66 and the review of Parda's pages 396 of 396.
- **The rest:** `pnpm test` 157 files and 1,653 tests; Storybook 116 files and 552 tests. On one full run, one story (search's overlay, `ne`/dark) didn't render under load; it passes alone, as in Tasks 58 and 59. After `preloadHero`, 30 stories failed on one run: Vite found `react-dom` itself only mid-run, optimized it and reloaded the browser. `vitest.config.ts` now pre-bundles it (`STORY_DEPS`), and a run from a cleared cache passed all 552.
- **Template matrix:** see 0244.

## 0246: `PARDA_PLAYER_BASE` holds the whole prefix

**What:** The owner set `PARDA_PLAYER_BASE="https://www.parda.net/parda/api"`, and the seeded templates also began with `/parda/api`, so the player's URL repeated it. The prefix now lives only in the base. Migration 0037 turns `/parda/api/1/movie/{id}` into `/1/movie/{id}` on each row. `playerUrl` puts every relative template after the base, or after this app's `/parda/api` when the variable is unset.

**Why:** The owner wants the address in the environment and not repeated in code. The local fallback stays because `pnpm dev:offline`, the tests and a deployment without a provider still play the placeholder at that route.

**Alternatives considered:**

- A base with no path (`https://www.parda.net`): refused by the owner, and it would tie every provider to our route names.
- Removing a repeated prefix when building the URL: it hides the mismatch and keeps the prefix in every row.

## 0247: Parda switches servers only on a crash, and only in Auto

**What:** The watch page moves to the next source only when the adapter reports `failed`, the viewer is in Auto, and the row allows falling back (`autoFallback`). A source that hasn't moved by its deadline is no longer treated as failed: the viewer gets a toast that offers the next source ("Taking a while to start"). If the viewer picked the server that crashed, the pick stays: the viewer is offered the next source, and the pick is not cleared. Stuttering still only offers a switch, as before.

**Why:** The owner found the player switching servers too quickly to watch, even on a server picked by hand. A real embed often waits for a click, a pre-roll or a slow CDN without reporting a position. The deadline read that as a failure and moved on. The viewer's own choice should win over Parda's guess.

**Alternatives considered:**

- A longer deadline: it still switches away from a stream that is only slow, just later.
- Recording the deadline as a failed play for ranking: a slow start already counts through `startMs`, and calling it a failure would punish sources for pre-rolls.

## 0248: Servers 1 to 4 follow the Viduki embed contract

**What:** The owner's player API follows Viduki.net's embed contract, so a new adapter, `viduki`, reads it. The adapter takes two messages. `MEDIA_DATA` reports progress for every title the player remembers: keyed by TMDB id, and for a series by `s{season}e{episode}`. It takes the watched position and duration of the title on screen. `viduki:all-servers-failed` becomes `failed`, with `stage:status` as its reason. The adapter sends no commands and resumes from the player's own memory (`self`). It sets `infersStalls: false`: progress arrives too seldom to infer buffering from, so it records no stalls and makes no stutter offers. Migration 0038 moves Servers 1 to 4 to it, with templates `/{n}/movie/{id}?color={color}` and `/{n}/tv/{id}/{season}/{episode}?color={color}`. It changes only rows the admin hasn't edited. `{color}` defaults to Parda's action yellow (`f6d743`). Because the player obeys no commands, the watch page shows no click shield, play button or seek bar for it. The bar keeps full screen and theater mode and gains picture-in-picture. The K shortcut is listed only for a player that obeys commands. A watch party on it runs in "together" mode.

**Picture-in-picture:** a page can't put a cross-origin frame's `<video>` in picture-in-picture, so the button opens a Document Picture-in-Picture window and renders the frame there. This works in Chromium on a computer. Elsewhere the button stays, disabled, so the bar never changes size. Moving a frame between documents reloads it. A `param` player gets the current position as `{start}`. A Viduki player resumes from its own memory, as on any reload.

**The placeholder** now speaks the Viduki contract by default and the `parda` protocol on `?protocol=parda`. The e2e harness switches its Servers 1 to 4 to `parda`, so the flows still test the shield, commands, resume by `{start}` and a party that pauses together. It adds a disabled "Viduki" row that the player lab flow loads.

**Why:** The owner asked for working controls only. Viduki documents no resume parameter, language parameter or command. The `parda` protocol stays: any provider that obeys commands still gets Parda's controls.

**Alternatives considered:**

- Keeping the seek bar and play button: they would do nothing on this player.
- A `<video>` picture-in-picture call: a page can't reach a cross-origin frame's video.
- Removing the `parda` protocol, the shield and party sync: a provider that does obey commands would need them all again.

## 0249: Parda's billboard fills the first screen, names no provider, and has its own account page

**What:**

- **The billboard from `lg`** is exactly the first screen under the top mask: the frame is `100svh - 3.75rem` (at least 32rem), the lower mask keeps its height, and the picture takes the rest, cover-fit. Phones keep the poster and `md` keeps 2.39:1. The title, facts and actions stay in the lower mask, under the picture.
- **Slides move faster:** every 6 s (was 8 s), and every 4 s on phones. The pause button, the hold on a resting mouse or focus, and reduced motion are unchanged (WCAG 2.2.2).
- **No catalogue provider is named:** TMDB's logo (`public/parda/tmdb.svg`, deleted) and notice left the footer and the notice page, the title and person pages lost their TMDB link, and every message that said "TMDB" now says Parda or "the catalogue". The footer shows Parda's wordmark. Code, env names (`TMDB_READ_TOKEN`) and the server's `tmdb/` modules keep their names.
- **`/app/parda/account`:** the shared account page's sections in Parda's frame. `AccountPage` now composes `AccountSections`, which a product can reuse; `AccountSection` draws a card unless `AccountSectionFrameProvider` gives it another frame. Parda's frame has no card: a rule, and from `lg` the title beside the form. The heading sits in the mask like a title's. A visitor goes to Parda's sign-in, a guest to its sign-up, the email-change link returns here, and the account menu links here.
- Native checkboxes, radios and ranges take Parda's action colour (`accent-color`).

**Why:** The owner asked for all four (2026-11-07). The billboard left the rails below the fold at 1440 × 900 with a band of page under it; one screen exactly reads as one picture. The owner first asked for the text on the picture, then chose this instead, because text on a picture breaks Masking's thesis (decision 0232). Parda is for the owner's own use, so the attribution TMDB's terms ask of a public product isn't shown: re-add it before Parda is offered to anyone else.

**Alternatives considered:**

- Text over the picture from `lg` (a shade and on-picture tokens): built, then dropped for the reason above.
- Copying the account forms into Parda: two copies to keep in step; the frame context reuses them.
- Linking the account menu to `/account` (as before): the visitor left Parda's look for the admin's.

## 0250: A resting mouse holds the billboard only over its lower mask

**What:** The billboard's hold on a resting mouse (`onPointerEnter`/`onPointerLeave`, mouse only) moved from the whole section to its lower mask: the title, facts, actions and dots. Focus inside the billboard still holds it, and the pause button, the hidden tab and reduced motion are unchanged.

**Why:** From `lg` the billboard is the whole first screen under the top mask (0249), so wherever a visitor left the cursor it was over the billboard, and the slides never moved: the owner reported them "not playing" (2026-11-07). WCAG 2.2.2 asks for a way to pause, which the visible button gives; a hover hold is a courtesy for someone reaching for the controls, and the lower mask is where they are.

**Alternatives considered:**

- Dropping the hover hold: a visitor moving to Play or the dots could see the slide change under the cursor.
- Holding only from `md` down, or over the picture's centre: harder to explain, and the screen's size still decides where the cursor rests.

## 0251: The database pool listens for dropped idle connections

**What:** `src/server/db/client.ts` adds an `error` listener to the `pg` `Pool` when it creates it, logging `warn` "db idle connection dropped" with the error's message. Nothing else changes: the pool has already removed the broken client, and the next query opens a new connection.

**Why:** `pnpm dev` showed `read ECONNRESET at TCP.onStreamRead` in the Vite overlay (2026-11-07). Reproduced with the same pool settings against the dev Neon database: a connection left idle was reset by the server after 402 s (`ECONNRESET`), and a query afterwards succeeded. Dev keeps idle connections up to 5 min (`idleTimeoutMillis: 300_000`), as long as Neon's compute stays awake after the last query, so a suspend can drop them first. A pool emits `error` for an idle client that fails; with no listener, Node treats that as an uncaught exception. The listener is added inside `createPool`, so the pool reused across hot reloads gets exactly one.

**Alternatives considered:**

- A shorter dev idle timeout: fewer resets, not none (network blips still drop connections), and every request after a pause pays a new TLS handshake.
- Neon's pooled (`-pooler`) host in dev: 0015 assumes it; worth doing, but it changes where connections end, not whether one can drop.

## 0252: The Vercel deployment opens on Parda

**What:** On a Vercel build (`VERCEL=1`, set by Vercel at build time), Nitro `routeRules` in `vite.config.ts` redirect `/` to `/app/parda` and `/ne` to `/ne/app/parda` with a 307. Nitro compiles them into `.vercel/output/config.json`, so Vercel answers before the function runs. The rest of the site keeps its URLs. `vercel.json` keeps only the framework and the crons.

**Why:** The owner uses Parda as the deployed app for now (2026-11-07). A `rewrites` entry in `vercel.json` (host `portfolio-ak-lime.vercel.app`, `/` to `/app/parda`) did nothing visible: Nitro writes the deployment's routing itself, and a rewrite keeps `/` in the address bar, so the router hydrates the portfolio's page even if the server rendered Parda. A redirect changes the URL, so server and client agree. 307 because it is temporary: browsers don't cache it for good.

**Alternatives considered:**

- A redirect in the portfolio's route (`beforeLoad`): it would apply in dev and e2e too, or need an env check in app code.
- Matching only the production host: every preview deployment would show the portfolio, which isn't the deployed app now.
- An env variable to turn it on: one more setting to remember; `VERCEL` already says where the build runs.

## 0253: Vercel Web Analytics renders only in Vercel builds

**What:** The root layout renders `<Analytics />` from `@vercel/analytics/react` when `import.meta.env.VITE_VERCEL_ANALYTICS === "true"`. `vite.config.ts` defines that value from `VERCEL`, which Vercel sets at build time. It needs no consent and no CSP change (observability.md, "Vercel Web Analytics").

**Why:** The component injects `/_vercel/insights/script.js`, which only Vercel serves. In dev, local production builds and e2e the request 404s, and the browser review fails any page with a console error. The `next` entry point the Vercel docs show is for Next.js; this app uses the framework-neutral React one.

**Alternatives considered:**

- Always render it: every page in the browser review would log the 404.
- A `VITE_` variable set in the Vercel dashboard: one more setting to remember; `VERCEL` already says where the build runs (as in 0252).
- Its `mode` prop: `"development"` swaps the script for a debug one from Vercel's CDN (`va.vercel-scripts.com`) that logs every event; it still loads a script.
