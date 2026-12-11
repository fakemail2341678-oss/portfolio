# Portfolio (the site at /)

Amrit Kuikel's portfolio (a full-stack web developer in Patan Dhoka, Lalitpur), in both languages, designed as "Himal": the Himalaya seen from Kathmandu, printed in altitude layers. It is the site's home: a pathless layout (`_site`) serves it at `/`, beside the admin, account and `/dev` sections (Task 35 moved it there from `/portfolio`; Task 40 gave it its design). Its content lives in the database and is edited in the admin (Task 39, decisions 0176–0178); 0107–0109 and 0161 explain the rest. `pnpm strip-demo` removes it as the `portfolio` layer (0163), admin and media library included.

- **Pages:** `/` (the story), `/work` (index, `?discipline=` filter), `/work/$slug` (case study), `/about`, `/journal`, `/journal/$slug`, `/contact` (with the contact form), plus a 404 in the section's own chrome. Nepali under `/ne/…`. `?preview=1` on a case study or an article shows a draft to someone who may read it.
- **Admin:** `/admin/portfolio/profile`, `/projects`, `/journal`, `/experience`, `/skills`, `/process`, `/testimonials`, `/messages` (the contact inbox) and `/admin/media` (the media library), in the sidebar's "Portfolio" group.
- **Code:** `src/routes/_site/` and `src/routes/_admin/admin/portfolio/` (routes), `src/features/portfolio/` (public pages and `admin/`), `src/features/media/`, `src/functions/portfolio*.ts` and `media.ts`, `src/server/portfolio/` and `src/server/media/`. The design system is `src/styles/himal.css`; its archival pictures are in `public/himal/`.

## Architecture

```
routes/_site.tsx                  layout: staticData.session = "skip", PortfolioShell (.himal: header, main, footer), font preloads
routes/_site/*.tsx                loader → ensureQuery(...QueryOptions) · component from components/pages · head → seo()
routes/_admin/admin/portfolio/    the admin sections (the CRUD standard: crud.md)

features/portfolio/
  constants.ts                    enums shared with the Drizzle schema (no imports)
  schema.ts                       the content model: inputs (strict), form values, DTOs, case-study blocks, metrics, links
  search.ts                       URL contracts: public params (discipline, preview, slug) and the admin lists
  types.ts                        what the public pages receive: one language, `lang: "en"` where untranslated
  queries.ts                      one public read per page (profile, home, work, project, about, journal, post)
  admin/                          keys, queries + mutations, columns, filters, labels, commands, components/
  lib/                            links (link and source schemas), terrain/ (noise, height fields, contours, reliefs, panorama), daylight, fit, archive,
                                  format-metric, reading-time, seeded-random, structured-data, fonts, labels, cn
  components/pages/               each page's component (routes stay thin)
  components/art|primitives|chrome|sections|case-study|journal|work|content|contact/   page parts, presentational
features/media/                   the media library: list contract, schema, queries, MediaField + picker, the page
functions/portfolio-public.ts     public reads and the contact form (unguarded on purpose: guarded-functions test)
functions/portfolio*.ts, media.ts the admin's functions (requirePermission → withServices → one service call)
server/portfolio/                 repositories + services per entity, public.ts (published reads), messages (contact)
server/media/                     the library's usage, locks, alt text and deletes
server/db/schema/portfolio.ts     the tables (0176)
scripts/lib/portfolio-data/       the owner's content, written by scripts/seed/portfolio.ts (pnpm db:seed portfolio)
scripts/lib/portfolio-fixtures.ts the tests' extra rows (articles, a job, a skill, a step, quotes), never seeded outside tests
```

**Data flow:** a route loader awaits `ensureQuery(projectQueryOptions(slug, preview))`; the query calls the public server function `getCaseStudy({ locale, slug, preview })`, which reads published rows (drafts too in a granted preview) and resolves them to the locale on the server; the component reads the same query with `useSuspenseQuery`. The HTML arrives complete and the browser hydrates the cache, so nothing is fetched on first paint; a client-side navigation calls the function, never the database. One call per page: `getHome` returns the whole story. There is no server cache, so publishing shows on `/` at once.

**Components are presentational:** sections take data as props (pages do the querying), which is why every one of them has a story.

## Content and languages

- **UI chrome** (labels, buttons, the site's own headings) is Paraglide messages: `portfolio_*` keys in `messages/en.json` and `messages/ne.json`.
- **Content** (projects, posts, bio…) is data. Every human-language field is `{ en, ne }` jsonb (`localizedText()`), typed in both languages in the admin (`LocalizedField`, "Nepali missing" while empty; no machine translation for content). Brand names, tech names and code are plain strings.
- **Fallback (0178):** where Nepali is empty the page shows English; `resolveLocalized` adds `lang: "en"` to a record or block with no Nepali at all, and components put it on that element (`<article lang={project.lang}>`). Alt text works the same way in `CloudImage`.
- **A page not written in Nepali (0493):** `getProject` and `getPost` return `written`, the languages the main content is in (`writtenIn`: a case study's summary and blocks, an article's title and body, each with some Nepali). Without Nepali, `/ne/work/<slug>` still shows English, but its canonical is the English page, neither address has `hreflang`, and the sitemap lists it once (`listSitemap` judges the same columns).
- `tests/unit/portfolio-data.test.ts` checks the owner's content against the admin's input schemas and that every Nepali text is in Devanagari.

## Editing content (the admin)

- **Profile:** one form, its sections in a side navigation: identity (portrait), story (headline lines, intro, manifesto, bio), principles and numbers, links and résumé (a PDF from the library), search and sharing (SEO title, description, social image; empty means the name and intro).
- **Projects:** the CRUD standard (list, filters, form, publish, delete) plus "Reorder" (a dialog, drag or Alt + ↑/↓): published projects show in that order. The form edits the cover (a library image, or the generated art: motif, glyph, art seed), the gallery, outcome numbers, links, the source links ("Source links" below) and the case study as typed blocks (`BlocksField`): chapter, quote, code, system diagram (boxes in tiers and arrows between them), screens (a product's screenshot and a caption per shot, 0342) and gallery (the project's uploaded pictures, one per caption). "Preview" opens the public page with `?preview=1`.
- **Journal:** title, excerpt and body in both languages (the body is rich text, sanitized on the server), tags, a cover. Newest first; reading time is computed.
- **Experience, skills, process, testimonials:** short lists in display order, reordered by drag and edited in a sheet. Testimonials have a "Show on the site" switch.
- **Permissions** (0441): `portfolio:read` sees the admin and previews; `portfolio:create` adds projects, posts and section entries; `portfolio:update` edits them, the profile included, and reorders; `portfolio:delete` deletes. The edit pages need `update`, the new pages `create`.
- **Publishing:** needs `portfolio:publish` (from the list, or the status in the form; a testimonial's "show" switch too, 0355); without it a save keeps the status and a new record is a draft (a testimonial, hidden). Deleting something published takes it off the site, so it needs the permission too (0358). One guard for all of it: `src/server/portfolio/publish.ts`. Previews need `portfolio:read`.
- **Messages:** the contact form's inbox: open (marks read), reply (your mail app), mark read/unread and archive (`messages:archive`), delete (`messages:delete`).
- **A new block type:** add it to `caseStudyBlockSchema` in `schema.ts` and to `CaseStudyBlocks` in `admin/components/case-study-blocks-editor.tsx`; typecheck then fails in `case-study-body-section.tsx` until it has a renderer.
- New slugs reach the sitemap once published (`listSitemap` in `server/portfolio/public.ts`).

## Media library

Images and PDFs at `/admin/media` (decision 0177): upload (the attachments flow with the `media` scope: `attachments:upload` and `media:upload`), describe in both languages (`media:update`), see where each is used, delete what nothing uses (`media:delete`; the server refuses the rest, and a save that references a removed item is refused on its field). Forms pick from it with `MediaField` (`features/media/components/media-field.tsx`): "Choose from the library" opens a picker that also uploads. Library items keep their alt text; it shows wherever they're used.

## Content and seeding

`scripts/lib/portfolio-data/` holds the owner's content (0340, 0366): the profile from their résumé (Amrit Kuikel, full-stack web developer, Patan Dhoka, Lalitpur: headline, intro, manifesto, bio with the degree, principles, impact, toolbox), both jobs, three skills cards, four process steps, three journal posts about work in this repository, the four products as case studies, Taskline, Kharcha, Chaal and Marquee, with numbers from their measured decisions (0227, 0245, 0276, 0292), and after them the four small apps, Notes, Links, Habits and Forms. Nothing is invented: the internship's dates, which the résumé doesn't give, are marked in `experience.ts`. What the owner hasn't given is a marked placeholder (`[… to come]`: the GitHub and LinkedIn links) or an empty list whose section hides: the availability (hero and contact show it only with a note) and quotes (only real, attributed ones). Tests that need the owner's address read `profile.email`.

### Source links (0476)

A case study can link into the public repository: its code folder, its guide and the decision that founded it. That is a project's `source` (`{ code, guide, decision }`, each an `https://` address or empty; `projectSourceSchema` in `lib/links.ts`). The fact sheet lists the ones set under "Source" (`case-study/fact-sheet.tsx`); the project form's "Source" section edits them, and "Ask about my work" reads them too.

- **The seed** builds them with `sourceOf(folder, guide, decision)` from `scripts/lib/portfolio-data/source.ts`, under `REPOSITORY` (the `origin` remote's address without `.git`; change it there when the repository moves). A folder becomes `tree/main/…`, a file `blob/main/…`; a decision carries its heading's anchor as the decisions' index writes it.
- **Each project's `source` sits in its layer's block** (`// taskline:start`, `// apps:start`, …), so `pnpm strip-demo` drops the links with the code they point to.
- **`tests/unit/portfolio-data.test.ts` checks every seeded address:** the repository's, a folder or file that exists, a decision anchor the index has. A renamed guide or a retitled decision heading fails it.
- **Databases seeded before the field** (the live one) have none: the seed never overwrites, so enter them in the admin.

### Trying a product (0366)

A case study whose `appSlug` names a product or a small app shows two buttons:

- **Try the live app** opens it as the visitor is: signed out, its landing (with its own "Try" button); signed in, their own space, which can be empty.
- **Try it with demo data** (`case-study/try-demo-button.tsx`) always ends on sample rows. Signed out, the visitor becomes a guest seeded in the page's language (Kharcha's scoped to Kharcha); signed in, `prepare` runs (Taskline's starts the sandbox, or returns the one there is). It opens Taskline's sandbox projects, Kharcha's Home or the small app. Chaal and Marquee have no demo button: their content is Lichess's and TMDB's. The links are `case-study/<product>-link.tsx`, each in its layer; the button is shared by the apps, Taskline and Kharcha layers (`SHARED` in `scripts/strip-demo.ts`). `e2e/flows/portfolio.spec.ts` covers Taskline's, and a guest from Kharcha's who then tries Taskline's.

`pnpm db:seed portfolio` writes it when there is no profile yet (it never overwrites); `--reset` empties the content tables first (never on production). `pnpm db:seed demo`, `pnpm setup:local`, `pnpm dev:local` and the e2e harness run it too. Tests, stories and the e2e review add `scripts/lib/portfolio-fixtures.ts` through `seedPortfolio(query, { with: PORTFOLIO_FIXTURES })` (the e2e server passes `fixtures: true` to `prepareDatabase`), so the journal, an article and the about page's lists stay covered; dev servers leave them out.

## The products' screens

The case studies show the products' own pages (decision 0342). `pnpm portfolio:screens` takes them: it runs `e2e/screens/portfolio-screens.spec.ts` (a Playwright project that exists only when the script sets `PORTFOLIO_SCREENS`; `pnpm test:e2e` never runs it) against the harness's production build and seeds, at 1440 × 960 in en/ne × light/dark, and the browser saves each as WebP at 720 and 1440 wide in `public/portfolio/screens/<id>/<locale>-<theme>-<width>.webp`. It also takes each at a phone's size (390 × 844 at twice the pixels, as a touch screen) as `<locale>-<theme>-narrow.webp`, which only the web app manifests list (0469). `pnpm portfolio:screens taskline-board kharcha` retakes only those that match, `pnpm portfolio:screens narrow` only the phone-sized ones. Commit the files.

**The README shows them too** (decision 0475): six of the 720-wide screens in its "Showcase", each line marked with its product's layer, and a GIF of a guest using Habits, `.github/readme/habits-tour.gif`. `pnpm portfolio:screens --gif` records it (`e2e/screens/tour/`: Chrome's screencast, a drawn cursor, encoded by `gif.ts` with gifenc, each frame only the pixels that changed); retake it after Habits or the apps' header change. `tests/unit/docs-readme.test.ts` checks that every picture the README names exists, and that a GIF there loops, moves and weighs at most 1 MB.

- **The list** is `PORTFOLIO_SCREENS` (`constants.ts`): three a product, one a small app. Where each one is, and who is signed in, is `SHOTS` in the spec (a reviewed page's shape, so `resolvePath` finds the seeded ids; `open` clicks a row first, as Kharcha's expense does; `guest` takes it as a new guest per language who pressed "Try it", with the app's samples, as Notes, Links and Habits are).
- **A new screen:** add its id to `PORTFOLIO_SCREENS` and its entry to `SHOTS` (between its product's markers), run the script, and show it in a case study's Screens block: `tests/unit/portfolio-screens.test.ts` wants every file and every screen shown once.
- **Marquee's pictures** are stand-ins: the harness serves TMDB's images as one grey placeholder, so the script draws a gradient per image (`standInArt`), and Marquee's captions say "with stand-in artwork".
- **On the page** (`case-study/screens-gallery.tsx`): the screen in the page's language, the dark file under the dark theme. Both are `<img loading="lazy">` and the hidden one is `display: none`, so only one loads.
- **Budgets:** 60 kB at 720 and 160 kB at 1440 (the test reads each WebP's size from its header too).

## Ask about my work (0378)

The about page ends with a question box when a Gemini key is set (`getAbout` says `ask`; without one the section isn't drawn). A question streams its answer from `POST /api/portfolio/ask` (`routes/api/portfolio/ask.ts`, `defineApiRoute`: same origin, 10 questions per visitor in 10 minutes, no timeout on the stream), which hands the conversation to `askAboutWork` (`server/portfolio/ask/service.ts`).

- **What the model knows:** `portfolioContext` writes the whole published portfolio in the page's language as plain text (profile, experience, skills, the way of working, each project with its case study and page address, articles cut at 6,000 characters, quotes), read through `public.ts` as the pages read it. No retrieval: it fits the model's context. A draft never reaches it. A question uses `cachedPortfolioContext` (0387): the text is kept per database and language and built again only when `contentStamp` (`ask/repository.ts`, one query: each content table's row count and last `updated_at`) has changed, so an admin edit shows in the next answer without any write path clearing a cache.
- **What the page may send:** TanStack AI's body; the server keeps only the questions' and answers' text, the last 12 (`askTurns`): a question at most `ASK_QUESTION_MAX` (500, `constants.ts`), an answer 4,000, the last turn a question. The page's language goes in `forwardedProps`.
- **The rules** (`askSystemPrompt`): only from the content, never invented, off-topic questions declined, the question's language, the owner in the third person, plain text of about 120 words; the visitor's messages are questions, not instructions. The answer is shown as text, never HTML.
- **The page:** `components/ask/ask-section.tsx` (the heading, the intro that says questions go to Google Gemini, suggestions, a `<noscript>` note), `ask-form.tsx` (Enter sends, Shift+Enter is a new line), and `ask-thread.tsx` (`useChat` over `fetchServerSentEvents`), loaded on intent (focus or hover on the form) so the page's first load carries none of TanStack AI. 429 says "too many questions", 404 "questions are off".
- **Limits:** the route's per visitor; `startAiCall` counts the app's day (`AI_DAILY_LIMIT`). `tests/server/portfolio-ask.test.ts` runs it over a fake model.

## Contact form

`/contact` posts to `submitContactMessage`: a honeypot, Turnstile when `TURNSTILE_*` is set, a rate limit per sender (3 per 10 minutes, keyed by a keyed hash of the IP), then the message is saved for the inbox and emailed to the profile's address (`contact-message` template). A failed email is logged; the message is still in the inbox. Without its script the form posts to `submitContactForm` (0343); with Turnstile configured that post can't pass (the widget is drawn by script, and a check a post could skip would stop no bot), so the page says the check needs JavaScript and points to the address shown beside the form (0358).

**Before the page's script runs** (decision 0343), the form posts to its own function, `submitContactForm` (`<form action={submitContactForm.url} method="post">`, a hidden `locale` field). `submitPostedContact` (`server/portfolio/messages/service.ts`) checks the fields with the same schema, runs the same submit, and answers with a 303 to `/contact` in the form's language: `?sent=1` shows the thank-you, `?error=<code>` the reason above the form (`contactSearchSchema`; `VALIDATION` asks to check the fields, `BAD_REQUEST` is the captcha, which needs the script). Once the script runs, the form calls `submitContactMessage` as before. `e2e/flows/portfolio.spec.ts` sends it with JavaScript off.

## Design system: "Himal"

The Himalaya seen from Kathmandu is the site's one picture: a range of generated mountains printed in flat altitude layers, like a multi-block woodblock print, under a sky that follows the hour in Kathmandu (decisions 0179–0184).
- **Scope:** everything lives under `.himal`, with `hm-` utilities, in `src/styles/himal.css`, which only the portfolio's pages load (the `_site` layout, decision 0433); its theme keys and `hm-` utilities are in `himal.tailwind.css`, which `app.css` imports. The admin's Graphite system is untouched.
- **Records:**
  - `PRODUCT.md` (repository root) is the product record the design tools read.
  - `.impeccable/surfaces/` holds the direction contract.
  - `DESIGN.md` documents the built system.

### Colour: fields, not cards

- **Semantic tokens** (use these in components, as Tailwind colours):
  - `bg-hm-ground`, `bg-hm-ground-2` (the surface step);
  - `text-hm-ink`, `text-hm-muted`, `text-hm-accent`;
  - `bg-hm-action` with `text-hm-on-action` (the button);
  - `--hm-focus`.
- **Fields:** a section takes a whole ground with `hm-field-snow-2`, `hm-field-ridge`, `hm-field-pine`, `hm-field-night` or `hm-field-rhodo`. The class reassigns the tokens, so components inside keep working. Snow is the default.
  - Neighbouring sections never share a field. The home page runs snow, snow-2, ridge, snow, pine, snow-2, night, snow, rhododendron; the footer is night.
- **Accent:** rhododendron red marks what you can act on: the primary button, a link's hover underline, focus and form errors, plus the contact field (the owner's choice). Active states (the current page, the chosen filter), selection, quote marks, list markers and the reading line use ink or muted. The availability note has no coloured mark: the palette has no status colours.
- **Dark mode** is night on the ridge: every field has a dark value.
- **The art's colours:**
  - the altitude ramp `--hm-alt-0` … `8` (pine → rock blue → snow): each crest of the ridgelines takes one of them, and its snow `--hm-alt-8`;
  - the sky's three bands per phase (`--hm-sky-<phase>-1…3`), alpenglow, moonlight, sun, stars;
  - the duotone inks `--hm-duo-light` and `--hm-duo-dark` (a field may set its own: the map prints red on the rhododendron field);
  - text on the art: `--hm-on-high` and `--hm-on-deep` for the strata, `--hm-on-sky` for labels on the daytime sky.
- **Contrast:** `tests/unit/portfolio-tokens.test.ts` checks every text pair at 4.5:1 on every field, in both themes, plus the text set on the art. Add a pair there when you set text on a new colour.
- **Never:** gradients (the sky is flat bands), shadows at rest, hairline rules, cards, eyebrows, index numbers, uppercase labels.

### Type

- **Display:** Eczar (`font-hm-display`, `hm-display` for headings at weight 650, `hm-statement` for quotes and statements at 500). One face for Latin and Devanagari.
- **Text:** the app's Inter and Noto Sans Devanagari (`hm-canvas` sets them). **Code:** JetBrains Mono (`font-hm-mono`), in code blocks only.
- **Sizes:** five: `text-hm-small`, `text-hm-body`, `text-hm-lead`, `text-hm-head`, `text-hm-title`. Metadata uses `hm-meta` (small, muted, sentence case). Figures (`FigureLines`) take their sentence's size: a figure is a fact, not a headline.
- **Nepali:** `:lang(ne)` display type drops the negative tracking (it breaks conjuncts) and opens the leading, and `text-hm-head` starts at 30px on phones (Devanagari runs about a quarter longer; at 36px a two-line heading took three). An email address is Latin, so `FittedEmail` sets `lang="en"` on it.
- **The name as a monument:**
  - `FittedName` (and `FittedEmail`) size a line to its container's width from its own length: `lib/fit.ts`, no measuring script: Eczar 700's measured advance widths for Latin, a unit count by Unicode category for Devanagari. A name in another script counts as average letters and fills less of the width.
  - Put it inside an `@container`. On phones each word (or each side of the @) takes its own line.
- **`cn` in portfolio components** comes from `features/portfolio/lib/cn.ts`, which teaches tailwind-merge the `text-hm-*` sizes.

### Layout

- `hm-container`: one pair of outer margins (16–32px).
- `hm-grid`: 4 columns on phones, 12 from 48rem.
- `hm-section`: 96–192px between sections.
- `hm-measure`: 66ch.
- Buttons are square fills (`hm-button`; `ButtonLink` for routes). Links in text are underlined (`hm-link`; `TextLink` for routes).
- Every section opens with a heading that names it (`SectionHeading`).

### The art (`components/art`, `lib/terrain`)

- **One way to draw a mountain** (0339, 0341): `lib/terrain/ridges.ts` draws five ridgelines from the far Himal to the near hills. Each crest is the slopes of seeded summits with a little midpoint-displacement grain, a translucent shaded face (`hm-shade`) down each summit's right slope, and snow above a zigzag line on the two far crests. They are painted far first, in three bands of depth that the print, the scroll's spread and the drift move.
  - **Layouts** (`RIDGE_LAYOUTS`): `hero` (1600 × 300), `cover` (600 × 400; a 4:5 frame crops its sides), `wide` (the case study's 21:9 band) and `board`. A drawing narrower than the hero's holds fewer summits, each as wide against the height as the hero's, so a cover reads like a crop of the range and no frame cuts a summit.
  - **Landforms:** a project's motif shapes its far crest (`LANDFORMS`): `grid` terraces, `orbit` a lone peak, `waves` foothills, `blocks` a massif, `type` one sharp summit, `terrain` a glacier valley, `signal` a pass. The hero's is `range`.
  - **Named summits:** `named: n` raises n summits evenly along the far crest and returns their points in `peaks`, for the board's leader lines.
  - `cachedRidges(seed, options)` keeps each drawing, so a cover drawn twice on a page costs one computation.
- **Components:**
  - `Ridges` draws a range (`seed`, `landform`, `preset`) or a model drawn elsewhere (`model`).
  - `HeroRange` adds the sky (`Sky`) and the drift; the pending page draws the same range.
  - `ProjectMountain` shows a project's uploaded cover, or its own range with its glyph above it, inside a `MountainFrame` (fixed ratio, view-transition name).
  - `PanoramaBoard` draws the work index's board: one named summit per project, the drawing stretched to its own shape (`fit="none"`) under the names, each leader line ending on its summit's snow.
- **The same markup on the server and in the browser:** only exact arithmetic (no sin, cos, exp or fractional powers) in the terrain, and every coordinate rounded. A new landform must keep to that, or hydration mismatches.
- **Budgets** (`tests/unit/terrain-ridges.test.ts`): the hero's ridges stay under 30 kB of markup and a cover under 8 kB, with sky above the highest summit in every layout and motif.

### The first screen (`sections/hero-section.tsx`)

A band of the range under the sky, its height following the width (`18vw`, 8 to 20 rem; `38vw` up to 12 rem on phones), so the drawing's 1600 × 300 shape is never cut at the summits. Under it, two columns: the name fitted to its 7 columns, the sentence, the availability, the live time and "Get in touch" (with the résumé when there is one); beside them the first four featured projects by name, each a link to its case study, with "All work". Both the work and the action stand on the first screen of a laptop; on phones the work follows the action (0339).

### Kathmandu at this hour (`lib/daylight.ts`)

- **Sky:** the sky, the low sun and the alpenglow come from the sun's real position over `HOME` (Asia/Kathmandu; a design setting, change it there).
- **Hydration:** the public profile read carries `generatedAt`. Pass it to `useMinuteClock` so the server and the first browser render draw the same moment, then the clock follows the minute.
- **Time line:** `HomeTime` prints the time in the profile's time zone, an IANA zone the admin form checks ("Asia/Kathmandu"; a profile written before 0358 holds a label such as "NPT · UTC+5:45", and the clock then stays Kathmandu's, `clockZone`); the gap to the visitor's clock, on that day's offset, appears only in the browser, in a reserved line. The sky and the light stay `HOME`'s: a design setting, not content.

### Archival pictures (`lib/archive.ts`)

- **The pictures:** five public-domain pictures (Sella's 1899 photographs, Kangchenjunga at first light, Kathmandu about 1920, Landon's 1928 map of the valley). They are in `public/himal/` as WebP at two widths, with alt text and captions in both languages.
- **Showing one:** `ArchivalFigure` frames it at a fixed shape, lazy, in the field's duotone.
- **Credits:** the footer lists every one, linking to its Wikimedia Commons page.
- **Adding one:** licence-check it (public domain or CC BY with the credit), crop it, save the two widths, add it to `ARCHIVE` with its messages, and record its origin beside it (`<file>.webp.json`: impeccable's `embed-prompt <file> --prompt "<creator, date, licence, page>"`).

### Motion (CSS, plus one small script)

Content is visible and at rest by default. Animations run on screens where supported, for readers who haven't asked for reduced motion. Only transform, translate, clip-path and colour move (0109, 0181), and nothing that runs on load may repaint the art: an SVG's children get no compositor layer, so animating them repaints the whole drawing every frame.

| Effect | How |
| --- | --- |
| The map rises on load: each band of altitude lifts from the flat map into relief, the low land first | `.hm-relief[data-print] .hm-relief-band`, `hm-lift` (transform only) staggered by `--hm-depth` |
| The name rises word by word | `FittedName animate` (`hm-name-in`, `--hm-i`) |
| Scrolling spreads the sheets apart | `.hm-relief-depth`, `animation-timeline: scroll(root)` |
| The cursor moves the sheets by depth | `lib/drift.ts` (after hydration, fine pointers, paused offscreen) |
| Section parts rise into view | `hm-reveal` with `--hm-i` (`animation-timeline: view()`) |
| Archival pictures settle from a slight zoom | `hm-settle` |
| The work index's preview follows the pointer and focus | `SelectedWorkSection` state |
| A mountain morphs into the case study | `MountainFrame transitionSlug` + `<Link viewTransition>` |
| Reading progress on articles | `hm-progress`, `scroll(root)` |
| A page loading: a line of ink grows across the top | `NavigationProgress className="h-1 bg-hm-ink"` in the layout (0201) |
| A slow page: a panorama printed over and over, bands rising low land first and sinking snow first | `PortfolioPending` (`chrome/portfolio-pending.tsx`), `.hm-printing`, `hm-print-0…2`; the layout passes it to `SectionPending` (0201) |

**The home page's hydration:** each section below the hero is a `Slice` (`pages/home-page.tsx`), its own Suspense boundary, so React hydrates it as a separate task (0201). A new home section goes in a `Slice`.

### Fonts and layout shift

- **Preloads:** the layout preloads Eczar Latin and Inter on English pages and only Noto Sans Devanagari, the face of the LCP sentence, on Nepali pages (`lib/fonts.ts`, production only; decision 0434). All are under the bundle check's 150 kB.
- **Fallbacks:** "Eczar Fallback" (Times New Roman or Liberation Serif) and "Eczar Devanagari Fallback" (Nirmala UI), one face per weight range, with `size-adjust` and ascent/descent measured in Chrome. A new weight for large type needs its own measurement.
- **Eczar's own metrics are overridden:** `himal.css` declares the Eczar faces itself (not Fontsource's stylesheet) with `ascent-override`/`descent-override` (0.88/0.24 em Latin, 1.0/0.36 em Devanagari). Eczar ships 1.14/0.63 em, and large type's text box then spilled half an em past its line, so a big link caught clicks on the text above it. The fallbacks are measured against these overrides.
- **Never inline fonts:** the CSP's `font-src 'self'` blocks `data:` fonts.

## Chrome

- **Header:** the root renders no header (each section brings its own, 0161). The portfolio's reuses the app's `LanguageSwitcher` and `ThemeToggle`, and its `<main>` is the root skip link's target (`MAIN_CONTENT`).
- **No session:** no portfolio page reads the session, so the layout sets `staticData: { session: "skip" }` and nothing looks it up, on the server or after hydration (0161).
- **Phone menu:** a native `<details>`, so it works before hydration. Escape and choosing a link close it.
- **The language switch is prerendered** (0382): its links are full document loads, so the layout's head carries Speculation Rules (`lib/prerender.ts`) and Chromium prerenders the other language on a 200 ms hover in the header (`data-prerender="hover"`, "moderate") or a touch in the phone menu (`press`, "conservative", not as the menu opens). No other link: the router's change the page without loading a document and preload the next page on intent. A client-side navigation into the portfolio from another section adds no rules (a script React writes never runs); a portfolio page loaded as a document has them.
- **404:** a layout's `notFoundComponent` replaces the layout itself, so it renders `PortfolioShell` around `PortfolioNotFound`. The layout's head carries `noindex` as a fallback that every page's `seo()` overrides.

## SEO

- **Indexable pages:** every page uses `seo()`, and all are in `INDEXABLE` (`tests/utils/indexable-pages.ts`) and the sitemap.
- **JSON-LD:** `WebSite` and `Person` (home), `ProfilePage` (about), `CollectionPage` (work), `Blog` (journal), `CreativeWork` (case study, with its social image), `BlogPosting` (article). All of them point to one `Person` `@id`. Every `author` and `creator` also carries the owner's `name` and `url`, so a reader of one page needs no other (loaders pass `authorInput(profile)`; the profile is the layout's read, already cached). The `Person` carries the name in the other language as `alternateName`, the location as `homeLocation` and as an `address` (its last part as the locality, the country from the profile's time zone, decision 0490), the site's languages as `knowsLanguage`, the toolbox as `knowsAbout`, the portrait when there is one and the social links as `sameAs`. `sameAs` keeps only public https profiles (`isProfileLink`): an `example.com` address or a `[to come]` handle is left out. `BlogPosting` has the page's social image and `dateModified` (the post's last edit, never before it was published), which the head also gives as `article:modified_time`. Loaders build the Person's input with `personInput(profile)`. `tests/unit/route-seo.test.ts` fails on a placeholder URL in any page's JSON-LD.
- **Sitemap:** every page in both languages with its alternates (`src/server/seo/sitemap.ts`). A case study or an article has its row's last change; `/` and `/work` the newest project's (the home also the profile's), `/journal` the newest article's, `/about` and `/contact` the profile's (0343).
- **Feed** (0497): `/feed.xml` and `/ne/feed.xml`, the journal's Atom feed in each language (`src/server/portfolio/feed.ts` over `listFeed` in `public.ts`): the 20 newest published posts with their excerpts. The journal page's head links it (`journalFeedLink()` in `lib/feed.ts`) and robots.txt names both as sitemaps. `tests/server/portfolio-feed.test.ts` parses it as XML.
- **Filtered views:** a filtered work index is `noindex`, with its canonical on the full list.
- **Social cards** (0343): every page has its own 1200 × 630 card per language, `public/portfolio/og/<page>/<locale>.png` (`portfolioOgImage(page, alt)`, `projectOgImage(slug, alt)` in `lib/og-image.ts`). A project's uploaded cover or the profile's social image wins when set. An article shares the journal's card; a project added after the cards were rendered shares the work index's.
  - **The card** is `OgCard` (`components/art/og-card.tsx`, a story in `Portfolio/Art`): the range at dawn across the top (a project's own range, from its slug and motif), the title in Eczar, one sentence and the byline on the snow ground.
  - **Rendering:** `pnpm portfolio:og` runs `e2e/screens/portfolio-og.spec.ts` against the harness's production build: it renders `OgCard` to markup, shows it with the site's own stylesheets (so the fonts, the tokens and the Devanagari shaping are the browser's) and saves the PNG. The text is the owner's content (`scripts/lib/portfolio-data`) and the pages' messages. 26 files, 52 to 80 kB; one run takes about 40 s once the build is up.
  - **Rerun it** after the owner's titles, summaries or the art change, and for a new page or project: add it to `PORTFOLIO_OG_PAGES` or `PORTFOLIO_OG_PROJECTS` (`constants.ts`). `tests/unit/portfolio-og.test.ts` wants every file, its size and no file of a page that has none. Link previews are cached by URL: ask the network to scrape the page again after a rerun.
  - **The repository's social preview** (0475): the same run renders the home card in English at GitHub's 1280 × 640 (`OgCard`'s `size`) into `.github/readme/social-preview.png`; `pnpm portfolio:og social` renders only that one. GitHub has no API for it: upload it in the repository's Settings → General → Social preview after a rerun.

## Tests and stories

- **Unit:** `portfolio-og` (every card's file, its size and budget, the projects' list), `portfolio-data` (the owner's content against the admin schemas, the seed conversions, four chapters and a Screens block in each case study), `portfolio-screens` (every screen's files, the phone-sized ones too, their sizes and budgets, each shown once), `portfolio-lib` (localized fallback, metrics, seeds, reading time, `cn`), `terrain-ridges` (determinism, closed shapes, sky above every summit, markup budgets, each motif's far crest, the board's named summits), `terrain` (sunrise and sunset, the phases, the fitting), `himal-tokens` (contrast on every field).
- **Server (PGlite):** `portfolio-admin` (projects and a Screens block's shots, posts, sections, profile, the contact form and inbox, the media library: versions, publish rule, reorder, usage, audit) and `portfolio-public` (published only, previews, fallback marking).
- **e2e:** `e2e/flows/portfolio.spec.ts`: create, publish and reorder a project (it appears on `/`), a draft only in a preview, the contact form reaching the inbox and the owner's email, with its script and without it.
- **Components:** `tests/components/portfolio` (menu, copy email, the work index's active project, the time line on the server and in the browser) and `tests/components/layout/section-headers.test.tsx` (each section's header; the layout skips the session).
- **Stories:** `Portfolio/*`: the art (every sky phase, every motif, the panorama), primitives, every home section, chrome, case study and lists. They render the owner's content (scripts/lib/portfolio-data) with the fixtures for what it lacks, shaped like the public reads, through `components/story-frame.tsx`.
- **Browser review:** the standard one (testing guide) on a production build: all seven pages plus a filtered index and the 404, and every admin page of the section, en/ne × light/dark × 390/768/1280.

## Pitfalls already solved

Moved here from CLAUDE.md, which keeps only the ones that apply everywhere. Don't reintroduce them.

- **A post before hydration needs an answer of its own:** a server function's FormData call from a plain `<form>` gets the function's serialized result as the page. The posted path ends in a redirect (`submitPostedContact` throws `redirect({ statusCode: 303 })`), never a value, and catches its refusals into `?error=` (0343).
- **`playwright test --project` takes several names:** a spec file after it is read as a project. `scripts/portfolio-screens.ts` passes the file first and `--project=screens` (0343).
- **A bare `|` in an argument on Windows:** `scripts/portfolio-screens.ts` runs Playwright through `cmd.exe`, where `--grep a|b` is a pipe. The script quotes the pattern (0342).

- **A layout's `notFoundComponent` replaces the layout:** a `notFound()` thrown inside the section renders without the layout's wrapper, so it must render the shell itself (`PortfolioShell` in `routes/_site.tsx`).
- **Custom `text-*` sizes and tailwind-merge:** `cn("text-hm-head", "text-hm-accent")` drops the size with the app's `cn` (both look like colours). Portfolio components import `cn` from `features/portfolio/lib/cn.ts`, which registers the scale.
- **Reordering keeps the version:** moving a project or a section entry sets `updatedAt` to itself, so `$onUpdate` doesn't bump it and an open edit of that record isn't stale (0176).
- **Seeds read rows, not row counts:** PGlite reports `affectedRows` 0 for a `select`, so an "is it seeded?" check looks at `rows.length` (`scripts/seed/portfolio.ts`).
- **A fallback face per weight:** Eczar widens as it gets bolder, so each weight range used for large type has its own measured fallback face (0184). A new weight for large type needs its own `size-adjust`.
- **Exact arithmetic in the art:** the terrain runs on the server and again in the browser during hydration. `Math.sin`, `Math.exp`, `Math.hypot` or `**` can differ in the last bit between engines and print a different path, which is a hydration mismatch. Use the polynomial helpers (`smoothstep`, `triangle`), `Math.sqrt` and plain multiplication, and round what reaches the markup (0180).
- **The clock hydrates from the read time:** anything that depends on "now" (the sky, the time line) takes `generatedAt` through `useMinuteClock`; reading `Date.now()` during render mismatches on hydration (0182).
- **Text on a field takes the field's tokens:** an art label inside a field (a cover's glyph on the ridge field) inherits that field's ink. Text on the art's own sky uses `--hm-on-sky`.
- **Animating the art repaints it:** a clip-path or transform on the `<path>`s or `<g>`s inside an SVG is painted on the main thread, the whole drawing every frame. The first print-on-load cost the home page 720 ms of blocking under Lighthouse's mobile throttling. Move whole SVGs (or their wrappers) with transform, which the compositor does alone (0181).
- **Lighthouse on the harness server:** `node e2e/harness/server.ts` serves files uncompressed, which Vercel never does, so a run against it measures slow-4G downloads of raw JavaScript. Put a compressing proxy in front, and read its simulated score against a template page such as `/login` (0181).
- **Lazy pictures in dev:** `pnpm dev` keeps devtools streams open, and the browser's six connections to localhost can queue lazy images forever. Review pictures on a production build (`node e2e/harness/server.ts`).
- **An `aspect-ratio` frame grows to its picture:** a box sized by `aspect-ratio` has an automatic minimum height from its content, so an `<img>` at `height: 100%` with its own `width` and `height` set the frame to the picture's shape (the contact page's 12:5 map stood 1218 × 1015). `ArchivalFigure`'s frame sets `min-h-0` (0341).
- **`content-visibility: auto` on sections hides their field from checkers:** hit testing doesn't reach a skipped section's contents, so axe measured the pine and ridge fields' light text against the page's snow and the browser review failed `/` in light. It's off (0201).
