# PWA completeness: gap list and implementation plan (portfolio-ak, December 2026)

Scope: what the repo already has for installable or offline web apps, what is missing for installability (Chrome/Edge/Safari iOS/Android, 2026) and for offline use, the tooling choices, offline data with TanStack DB, testing, and per-product vs one-app packaging. Repo sources are cited as repo paths (read-only review on 2026-12-09, commit 6193c10). Web sources are cited by URL.

## 1. What exists today (manifests, workers, scopes, icons, theme colours, install/update/push UI)

### Takeaway
The repo is already *installable* by the browser menu (one root manifest plus one manifest per product, both locales, served by Nitro routes) and has *push-only* service workers for Taskline and Kharcha. Nothing caches: no fetch handler, no offline page served by a worker, no install prompt UI, no update flow, and the `/apps` showcase has no manifest of its own.

### Cited Findings
- **Root manifest:** `/manifest.webmanifest` and `/ne/manifest.webmanifest`, built by `webManifest(locale)`: `name`/`short_name` = `VITE_APP_TITLE`, `description`, `lang`, `dir`, `start_url` = localized `/`, `scope: "/"`, `display: "standalone"`, `background_color: "#ffffff"`, `theme_color: "#18181b"`, icons 192, 512, maskable 512, `favicon.svg` (`sizes: "any"`). It has **no `id`**. — [src/server/seo/manifest.ts](src/server/seo/manifest.ts), [src/server/routes/manifest.ts](src/server/routes/manifest.ts)
- **Product manifests (Taskline, Marquee, Chaal, Kharcha), each in en and ne:** one helper `productManifest(locale, spec)` gives `id: spec.base` (e.g. `/app/kharcha`), `start_url` and `scope` both localized (`/ne/app/kharcha` on Nepali), `display: "standalone"`, `background_color`, `theme_color`, and icons from `public/<product>/` (icon-192, icon-512, icon-maskable-512, icon.svg). Start URLs: Taskline `/app/taskline/home`, Kharcha `/app/kharcha/home`; Marquee and Chaal start at their base. — [src/server/seo/manifest.ts](src/server/seo/manifest.ts), [src/server/kharcha/manifest.ts](src/server/kharcha/manifest.ts), [src/server/taskline/manifest.ts](src/server/taskline/manifest.ts), decisions 0208 and 0312 ([docs/decisions/05-taskline.md](docs/decisions/05-taskline.md), [docs/decisions/09-one-standard.md](docs/decisions/09-one-standard.md))
- Kharcha's theme colour is bookcloth red `#9e1f1a` on white. — [src/server/kharcha/manifest.ts](src/server/kharcha/manifest.ts)
- Manifests are Nitro routes, not Start routes, because browsers fetch them with `Sec-Fetch-Dest: manifest` and Nitro's dev server sent those to Vite's static files (404 in dev only). They are listed one per locale in `vite.config.ts` `nitro.routes`. Response header: `application/manifest+json`, `cache-control: public, max-age=0, s-maxage=3600, stale-while-revalidate=86400`. — [src/server/routes/manifest.ts](src/server/routes/manifest.ts), [vite.config.ts](vite.config.ts) lines 176–216, decision 0101 ([docs/decisions/01-core.md](docs/decisions/01-core.md))
- **Head links:** the root links `/favicon.ico`, `/favicon.svg`, `/apple-touch-icon.png` and the localized manifest; a route's `staticData.brand` (`src/lib/section-brand.ts`) swaps in a product's own icons and manifest. `<meta name="theme-color">` is rendered per theme (light `#fdfdfe`, dark `#0d0e11`, or both with `media` for "system"); products pass `themeColors` (Chaal `#f3f2ee` / `#121211`). — [src/routes/__root.tsx](src/routes/__root.tsx) lines 60–100, [docs/decisions/07-chaal.md](docs/decisions/07-chaal.md)
- **Icons in public/:** `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.svg`, `favicon.ico`; each product folder (`public/taskline`, `kharcha`, `chaal`, `marquee`) has `apple-touch-icon.png`, `favicon-32.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `icon.svg`. `public/portfolio/screens` exists (portfolio screenshots, `pnpm portfolio:screens`) but no manifest references screenshots. — repo `ls public/*`
- **No `screenshots`, `shortcuts`, `categories`, `display_override`, `launch_handler`, `share_target`, `orientation` in any manifest.** — [src/server/seo/manifest.ts](src/server/seo/manifest.ts)
- **Service workers (three, none caches):**
  - `/app/taskline/sw.js` and `/app/kharcha/sw.js`: one script (`PUSH_WORKER`) with `install` → `skipWaiting`, `activate` → `clients.claim`, `push` → `showNotification`, `notificationclick` → focus or open. "It has no fetch handler: it caches nothing and every page loads from the network as before." Served with `cache-control: public, max-age=0, must-revalidate` and its own `content-security-policy: default-src 'self'`; **404 unless VAPID keys are set**. — [src/server/push/worker.ts](src/server/push/worker.ts), [src/server/routes/push-worker.ts](src/server/routes/push-worker.ts)
  - `/sw.js`: Monetag's push-ads worker at the root, registered only on Marquee's ad pages after consent; unregisters itself when ads are switched off. — [src/server/routes/monetag-sw.ts](src/server/routes/monetag-sw.ts), decision 0301
- **Scope:** decision 0380 put product workers at `/app/<product>/sw.js` precisely so they never share or overlap Monetag's root scope; "The `/ne` pages are outside the scope, which push doesn't need". — [docs/decisions/10-after-the-plan.md](docs/decisions/10-after-the-plan.md) (## 0380)
- **Registration:** only from the kit's `PushSwitch` on a click (Taskline "My settings", Kharcha Settings → Notifications), through `src/lib/push/browser.ts` (`registrationOf` checks the worker's own scope, `activated` waits for an active worker; uses `trustedScriptUrl` for Trusted Types). No page registers a worker on load. — [src/lib/push/browser.ts](src/lib/push/browser.ts), [src/components/forms/push-switch.tsx](src/components/forms/push-switch.tsx)
- **Decision 0380 says installability was considered done:** "each product has had its own manifest in each language since 0208 … and Chromium installs a site without a service worker. So the task adds push, not an offline app." It also says Safari on iPhone/iPad offers push only to an installed web app, and the switch tells the user to add the app to the Home Screen. `pushsubscriptionchange` is not handled. — [docs/decisions/10-after-the-plan.md](docs/decisions/10-after-the-plan.md) (## 0380)
- **CSP:** `worker-src` is added only when a section needs it: Chaal's engine (`'self'`) and the push pages (`/app/taskline`, `/app/kharcha`, with `/ne`) while push is configured. — [src/lib/http/csp.ts](src/lib/http/csp.ts) lines 38–42 and 109, [src/middleware/security-headers.ts](src/middleware/security-headers.ts) lines 50–62
- **Install prompt UI:** none (no `beforeinstallprompt` anywhere in `src`). **Update flow ("new version available"):** none. — repo grep, 2026-12-09
- **Offline today:** the error page has an `offline` variant chosen when an error is not an `AppError` and Query's `onlineManager` says offline; `src/client.tsx` does not log errors while offline. This only helps client-side navigations; a reload while offline gets the browser's own error page because nothing is cached. — [src/components/errors/error-page.tsx](src/components/errors/error-page.tsx), [src/client.tsx](src/client.tsx), the `StatusPage` decision in [docs/decisions/09-one-standard.md](docs/decisions/09-one-standard.md) lines 419–427 ("Offline is the browser's")
- **The write engine already survives going offline in-memory:** optimistic writes keep the change on screen, `sendWithRetry` waits for the network ("time offline uses up nothing"), 4 tries; but "writes kept across a reload" is listed as not done. — [docs/decisions/09-one-standard.md](docs/decisions/09-one-standard.md) (## 0304)
- **Vercel:** `vercel.json` has crons only, no headers; all worker and manifest headers come from Nitro routes, so both hosts get the same headers. — [vercel.json](vercel.json)
- **Coolify:** Docker image runs Nitro's node-server output `.output/server/index.mjs`; static client files are in `.output/public`. — [Dockerfile](Dockerfile) lines 5–6, 67, 79

### Inferences
- Because the product worker's scope is `/app/kharcha/` (trailing slash, from the script's folder), it does **not** control `/ne/app/kharcha/...` pages, and it also does not control the bare URL `/app/kharcha` (no trailing slash). Any offline worker must handle both locales: either a second worker at `/ne/app/<product>/sw.js` or a different scope design.
- The `/ne` manifest's `scope` is `/ne/app/kharcha` while its `id` is `/app/kharcha` (same id for both locales). An installed app therefore leaves its scope when the user switches language (the window shows the out-of-scope bar), and the browser may treat the two manifests as one app whose scope flips with the last manifest fetched. This needs a decision before offline work.
- `/apps` (Notes, Links, Habits, Forms) and `/f/<slug>` are covered only by the root manifest (scope `/`, start `/` = the portfolio), so installing from `/apps` installs "the portfolio".
- The root manifest's `background_color #ffffff` / `theme_color #18181b` does not match the head's theme colours (`#fdfdfe` / `#0d0e11`); minor, but the splash screen and title bar will differ from the page.

### Gaps
- Not verified on real devices which manifest Chrome/Safari keeps when the same `id` is served with two scopes (en/ne). No source found on this exact case.

## 2. What is missing for installability (Chrome/Edge, Android, Safari iOS, 2026)

### Takeaway
Menu install works today in Chromium without a service worker, but Chrome's **automatic install prompt / `beforeinstallprompt` still needs a service worker with a `fetch` handler**, so the repo's pages cannot offer an in-page "Install" button. iOS 26 makes any Home Screen site a web app, so iOS needs only the manifest plus Apple touch icons, which exist.

### Cited Findings
- Chrome's current criteria: not already installed; user clicked/tapped at least once and spent at least 30 seconds; HTTPS; manifest with `short_name` or `name`, `icons` including 192px and 512px, `start_url`, `display` in `fullscreen`/`standalone`/`minimal-ui`/`window-controls-overlay`; `prefer_related_applications` absent or false. — [web.dev install criteria](https://web.dev/articles/install-criteria)
- Chrome removed the requirement of a service worker with a `fetch()` handler for installation from the menu "since version 108 on mobile and 112 on Desktop". — [Chrome: Revisiting installability criteria](https://developer.chrome.com/blog/update-install-criteria)
- "For now the algorithm that displays the install prompt still requires the presence of a `fetch()` handler"; developers "can still use `beforeInstallPrompt()` to control the prompt". Chrome also "strongly recommend[s]" an offline experience because it may later check for a valid offline page; those plans were "put on hold". — [Chrome: Revisiting installability criteria](https://developer.chrome.com/blog/update-install-criteria); related [Improving PWA offline support detection](https://developer.chrome.com/blog/improved-pwa-offline-detection)
- Safari 26 (iOS/iPadOS 26, shipped September 2025): every website added to the Home Screen opens as a web app by default; the user can untick "Open as Web App". Before iOS 26 only sites with a manifest or meta tag opened as an app. — [WebKit Features in Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/), [heise](https://heise.de/-10749652)
- WebKit: Safari deletes a site's stored data (service worker caches included) after seven days of Safari use without a visit; Home Screen web apps are treated differently; quota up to 60% of disk per site and 80% overall (2023 policy). — summarized from [WebKit Features in Safari 26.0](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/) and the search results above; the eviction rule's status in iOS 26 specifically was not confirmed.
- Push on iPhone/iPad only in an installed web app (the repo's own finding). — [docs/decisions/10-after-the-plan.md](docs/decisions/10-after-the-plan.md) (## 0380)

### Inferences
- Gap list for installability:
  1. **No `fetch` handler → no install prompt and no `beforeinstallprompt`** on Chrome/Edge (Android and desktop). An install button in the UI is impossible until a worker with a real fetch handler controls the page. (An empty no-op fetch handler is what Chrome explicitly calls out as gaming the criteria; the TAG review "Skip no-op service worker fetch handler" also shows browsers skip such handlers — do not ship one.)
  2. **No worker at all on Chaal, Marquee, the portfolio, `/apps`, and on any page without VAPID keys** (the push worker 404s without keys).
  3. Root manifest lacks `id` (products have one). Recommended: `id: "/"`.
  4. No `screenshots` (Chrome's richer install dialog on Android and desktop uses them: `form_factor: "wide"` / `"narrow"`), no `shortcuts` (e.g. Kharcha "Add expense", Taskline "New task"), no `categories`, no `display_override`, no `launch_handler` (`client_mode: "focus-existing"` helps a single-window product). These are not required for installability but are expected for a "complete" PWA. (Field semantics from MDN manifest reference; not fetched in this session.)
  5. Locale scope flip (section 1 inference).
  6. `/apps` has no manifest of its own.
- iOS needs no new work for "Add to Home Screen"; check `apple-touch-icon` per product (exists) and that the status-bar colour follows `theme-color` (exists).

### Gaps
- Edge/Samsung Internet prompt rules in 2026 were not researched separately; Edge follows Chromium in practice but no source was fetched.
- Whether Chrome has, by December 2026, resumed the "valid offline page" check was not found; the newest source found still says on hold.

## 3. What is missing for good offline UX (app shell, navigation fallback, runtime caching, versioning, CSP, headers)

### Takeaway
Every page is SSR with data dehydrated into the HTML, and 241 GET + 356 POST server functions go to `/_serverFn/...`. A worker therefore needs: a precache of hashed assets per deploy, a network-first navigation strategy with a per-locale offline page, an opt-in cache of selected GET server-function reads (user data: cleared on sign-out), and never caching POSTs. The CSP and headers are mostly in place because workers are served by Nitro routes.

### Cited Findings
- Server-function counts: 241 `createServerFn({ method: "GET"` and 356 `createServerFn({ method: "POST"` in `src/functions`. — repo grep, 2026-12-09
- Server-function requests go to `/_serverFn/...` without a locale prefix. — [src/middleware/locale.ts](src/middleware/locale.ts) line 6, `src/paraglide/runtime.js` line 60
- The first load must ask the server for nothing more (loaders `ensureQuery`, components `useSuspenseQuery`). — [CLAUDE.md](CLAUDE.md) MUST 1
- The worker script's own CSP is `default-src 'self'` and "A worker runs under its own response's CSP (decision 0257)". — [src/server/routes/push-worker.ts](src/server/routes/push-worker.ts), [src/lib/http/csp.ts](src/lib/http/csp.ts) line 40
- The push worker is served `cache-control: public, max-age=0, must-revalidate` so a changed worker does not wait a day. — [src/server/routes/push-worker.ts](src/server/routes/push-worker.ts)
- A TanStack Start user's `vercel.json` header (`Service-Worker-Allowed`) was ignored on Vercel; maintainers said deployment now goes through the Nitro Vite plugin and to file Nitro bugs if it persists (closed 2025-09-28). — [TanStack/router#4021](https://github.com/TanStack/router/issues/4021)
- A static `404.html`/`500.html` exist in `public/` with their own CSP; there is no offline HTML. — [vite.config.ts](vite.config.ts) lines 224–225, `ls public`
- Decision 0380 rejected a root worker shared with Monetag: the ads switch and consent would unregister the products' pushes. — [docs/decisions/10-after-the-plan.md](docs/decisions/10-after-the-plan.md) (## 0380)

### Inferences
Gap list for offline:
1. **App shell / precache:** TanStack Start emits hashed client assets (Nitro's `.output/public/assets/...`). The worker needs the list of this deploy's entry and per-route chunks, CSS and fonts. Best source: a small Vite plugin in the client environment's `generateBundle` that writes the asset list (plus a build id) into a virtual module the Nitro worker route imports. Do not read `.output/public` at runtime: on Vercel static files are on the CDN, not the function's file system.
2. **Navigation strategy:** network-first for documents (SSR HTML holds the user's data and a per-request CSP nonce; a cached HTML copy has a stale nonce, which is fine only because the cached page's own scripts carry the matching nonce in that same copy). On failure: the cached copy of that URL if the product opts in, else a precached **offline page per locale** (`/offline` and `/ne/offline`, rendered from the existing `StatusPage` `offline` variant, built at deploy as static HTML like `404.html`, or cached at install from a Start route).
3. **Runtime caching of server functions:** only GETs, only an allow-list per product (Kharcha: groups, balances, recent expenses; Taskline: my tasks, project board), network-first with a short timeout. POSTs never cached; they fail fast and the write engine already waits for the network. Cache name keyed to the session (or wiped on sign-out and on `session-ended`), because a shared computer must not show the previous person's ledger (the same reasoning decision 0380 used for push).
4. **Cross-origin requests** (Cloudinary images, PostHog, Sentry, Ably, Lichess, TMDB): leave them to the network (no `respondWith`), so the worker's own CSP stays `default-src 'self'` plus `img-src` if it ever caches Cloudinary images.
5. **Versioning:** worker body includes the build id (from the Vite plugin), cache names `<product>-<buildId>`; `activate` deletes older caches. Because the worker is generated per deploy, the byte change triggers the browser's update check (24h cap; `max-age=0` already set).
6. **Update flow:** replace unconditional `skipWaiting()` with "waiting → toast 'New version' → `postMessage({type:'SKIP_WAITING'})` → `controllerchange` → reload". With hashed assets, a tab running the old build may request chunks deleted from the server after a deploy; keeping the previous build's precache until the update is taken avoids "Failed to fetch dynamically imported module" offline (the repo already lists those error words in its offline-page flow, decision G40 note in [docs/decisions/10-after-the-plan.md](docs/decisions/10-after-the-plan.md) line 518).
7. **Scope per locale:** serve the same worker also at `/ne/app/<product>/sw.js` (two registrations per product) or keep one script with scope `/app/<product>/` and accept that Nepali pages are not offline. `Service-Worker-Allowed` cannot help: a scope is a path prefix and `/ne/app/kharcha/` is not under `/app/kharcha/`; a scope of `/` would collide with Monetag (decision 0380).
8. **Registration on load** (not only from `PushSwitch`), after idle so the e2e "no server call before idle" review still passes; only on products that opt in.
9. **CSP `worker-src 'self'`** on every page that registers (today only push pages, only with VAPID keys). Without `worker-src`, CSP falls back through `child-src` and `script-src` (CSP Level 3 fallback; not re-fetched here), so the nonce-based `script-src` would block `register('/app/kharcha/sw.js')` — the reason the repo adds `worker-src` explicitly.
10. **Worker route must not 404 without VAPID keys** once it also caches: split "push configured" from "worker served".
11. **Monetag's root worker vs product offline:** Marquee keeps no offline worker (its pages are streaming, ads, TMDB), so the conflict stays avoided.

### Gaps
- No fetched source on how TanStack Start serializes GET server-function payloads into the URL (needed to write cache keys/allow-lists safely). Check in `node_modules/@tanstack/start-client-core` before T7.
- Interaction of a cached SSR HTML with TanStack Router's hydration of `ensureQuery` data while offline was not tested; it should work because the data is in the HTML, but a stale `beforeLoad` session check (`assertRoutePermission`) would run on client navigations and fail offline.

## 4. Tooling: hand-written worker vs Workbox vs vite-plugin-pwa vs Serwist with TanStack Start + Vite 8 + Nitro

### Takeaway
Keep the hand-written worker served by a Nitro route (the repo's current pattern) and add a small Vite plugin for the asset list. vite-plugin-pwa has a known incompatibility with Start's production builds; Serwist has only community reports with TanStack Router (not Start). Optionally use individual Workbox runtime modules bundled into the worker, but no build plugin.

### Cited Findings
- Repo stack: `vite ^8.4.1`, `nitro 3.0.261103-rc`, `@tanstack/react-start ^1.170.0`, `@tanstack/react-db 1.0.0-rc.1.7`, `web-push ^4.0.0`, `@lhci/cli ^0.16.1`, `@playwright/test 1.65.2`; no workbox, vite-plugin-pwa or serwist dependency. — [package.json](package.json)
- A GitHub issue titled "vite-plugin-pwa incompatible with tanstack start production builds" reports the plugin's build steps do not run during `vite build` in Start; an Answer Overflow thread "vite-pwa plugin does not work in production builds" suggests checking `this.environment.config.consumer` instead of `build.ssr`. — search summary citing [Answer Overflow thread](https://www.answeroverflow.com/m/1360370134887174316) and [Answer Overflow thread 2](https://www.answeroverflow.com/m/1406715576633786368) (the issue itself was not fetched)
- A February 2026 guide uses vite-plugin-pwa only for manifest generation and `workbox-build` as a post-build step for SSR TanStack Start apps "working around vite-plugin-pwa's build hook limitations". — search summary; the guide's URL ([swoff.netlify.app TanStack Start guide](https://swoff.netlify.app/docs/guides/react-ecosystem/tanstack-start)) returned "not found" when fetched, so its content is unverified.
- Serwist's Vite plugin pattern: a worker importing `defaultCache` from `@serwist/vite/worker` with `self.__SW_MANIFEST` as `precacheEntries`; docs show React/Svelte examples, no TanStack Start guide; one developer reported offline support with Serwist on TanStack Router (not Start). — [Serwist Vite getting started](https://serwist.pages.dev/docs/vite/getting-started), search summary
- `tinloof/tanstack-wsr` renders TanStack Start routes inside a service worker and generates `/sw.js` from `getRouter` (experimental, not Serwist). — [tinloof/tanstack-wsr](https://github.com/tinloof/tanstack-wsr)
- A newer TanStack issue reports the Start dev server failing to register its SSR middleware on Vite 8 (may affect dev-mode worker testing). — search summary pointing at [TanStack/router issues](https://github.com/TanStack/router/issues/7614) (not fetched)
- The repo serves manifests and workers as Nitro routes because of Nitro dev-server routing of non-document fetches (decision 0101), and keeps workers as strings with unit tests against a stand-in `self` (`tests/unit/push-worker.test.ts`). — [docs/decisions/01-core.md](docs/decisions/01-core.md), [docs/decisions/10-after-the-plan.md](docs/decisions/10-after-the-plan.md) (## 0380)

### Inferences
- Options compared:
  - **Hand-written worker (string or bundled TS) via Nitro route + Vite plugin for the asset list** — fits the standard (one route per worker, own CSP header, works in dev and on both hosts, no plugin fighting Start's multi-environment build). Effort is in writing ~200 lines of caching code and tests. Recommended.
  - **Workbox runtime modules** (`workbox-routing`, `workbox-strategies`, `workbox-expiration`) bundled into that worker with a second Vite/Rolldown build: less code to own, +~10–15 kB to the worker (not to pages). Optional.
  - **vite-plugin-pwa / Serwist Vite plugin:** generate `sw.js` into `public/` at build; collide with the repo's Nitro-route design (per-locale paths, per-request CSP header, VAPID gating) and have unresolved Start build-hook issues. Not recommended.
  - **`workbox-build injectManifest` post-build** over `.output/public`: works on Coolify; on Vercel the output layout differs (`.vercel/output/static`) — two code paths. Not recommended over the Vite plugin.
- Worker size is not in the pages' bundle budget (`node scripts/check-bundle.ts`), but the registration helper is; keep it lazy (dynamic import after idle).

### Gaps
- Could not fetch the vite-plugin-pwa ↔ Start issue to confirm whether it was fixed by December 2026.
- Serwist version with Vite 8 peer support not confirmed.

## 5. Offline data: TanStack DB offline transactions, conflict handling, IndexedDB persistence

### Takeaway
`@tanstack/offline-transactions` (1.0.x) is a persisted outbox (IndexedDB → localStorage, Web Locks leader election, named `mutationFns`, `Idempotency-Key`, `NonRetriableError`). The repo deliberately did not adopt it (decision 0304) and built its own engine with the same refused/unknown split. Reloading-safe writes are feasible for **creates** (client UUIDv7 + `insertOnce`), risky for **edits** (version chain is in memory). Start with Kharcha expense/payment *creates* only.

### Cited Findings
- Offline transactions API: `startOfflineExecutor({ collections, mutationFns, storage?, shouldRetry?, mutationCodec?, onlineDetector?, onStorageFailure?, onLeadershipChange? })`, `waitForInit()`, `createOfflineAction` (synchronous `onMutate`), `createOfflineTransaction` (`mutate()`/`commit()`), `peekOutbox`, `getPendingCount`, `removeFromOutbox`, `clearOutbox`, `dispose`; `NonRetriableError` rolls back the optimistic change; FIFO retries; storage IndexedDB first then localStorage; leader election by Web Locks then BroadcastChannel (only the leader drains the outbox, followers send online without an outbox entry). — [TanStack DB offline transactions guide](https://tanstack.com/db/latest/docs/guides/offline-transactions)
- Requirements: "A server must honor the supplied idempotency key because a crash before" the executor records completion can replay the request; stable collection registry keys, collection ids, mutation function names and outbox prefixes across restarts; a configured `mutationCodec` (wire version 4) must be present on restart. The guide describes no general conflict-resolution model. — [TanStack DB offline transactions guide](https://tanstack.com/db/latest/docs/guides/offline-transactions)
- Versions: unpkg shows README for 1.0.52 and 1.0.53; a 1.0.7 patch fixed transactions replaying twice on page load; the initial release was 0.1.0. Latest version on 2026-12-09 not confirmed. — [unpkg 1.0.53](https://app.unpkg.com/@tanstack/offline-transactions@1.0.53/files/README.md), [1.0.7 release](https://newreleases.io/project/github/TanStack/db/release/@tanstack%2Foffline-transactions@1.0.7)
- Repo rejected it in Task 105: "They keep writes across reloads, which 15.6 leaves out of scope, and bring their own registry of mutation functions; the refused/unknown split is the same idea." Not done: "writes kept across a reload". — [docs/decisions/09-one-standard.md](docs/decisions/09-one-standard.md) (## 0304)
- Repo engine facts: optimistic writes over TanStack DB collections in a pending transaction; `failureKind` refused vs unknown; a lock per row (`inOrder`); `chainVersion` sends the version the previous queued write returned (only while it is still queued); `newId()` UUIDv7; server `insertOnce` (`on conflict (id) do nothing`, returns `repeat: true`), `updateVersioned`/`saveVersioned` with `repeat`; idempotency keys stay the recipe for actions without a row (`/dev/examples/idempotency`). — [docs/decisions/09-one-standard.md](docs/decisions/09-one-standard.md) (## 0304)
- Decision 0388: one task is a row in three collections; `chainVersion` now chains one id across collections (`OpenChange.ids`, `carried`). — [docs/decisions/10-after-the-plan.md](docs/decisions/10-after-the-plan.md) (## 0388)
- Kharcha's money is integer minor units; every expense or payment write calls `writeLedger` and `bumpRevs` in its transaction; Kharcha's expense is predicted by the money core on the client (decision 0305). — [CLAUDE.md](CLAUDE.md), [docs/decisions/09-one-standard.md](docs/decisions/09-one-standard.md) (## 0305 title)
- Kharcha's e2e already toggles `context.setOffline(true/false)` (around line 627), as does the optimistic-write flow. — [e2e/flows/kharcha.spec.ts](e2e/flows/kharcha.spec.ts), [e2e/flows/optimistic.spec.ts](e2e/flows/optimistic.spec.ts)

### Inferences
- **Fit per product:**
  - *Kharcha expense/payment entry* (the best offline case: entering a bill at a shop with no signal): creates carry a client id, `insertOnce` already makes replays safe, so a persisted outbox of creates is safe. Balances shown offline are predictions (money core) and must be marked "not synced". Edits/deletes of shared expenses offline → likely stale `CONFLICT` on replay → the outbox must map CONFLICT (non-retry) to `NonRetriableError` and show the existing "Not saved / Retry / Discard" mark.
  - *Taskline:* edits dominate (status, title, assignee) on versioned rows with chaining; replay after reload loses the in-memory chain, so the second of two offline edits would send a stale version. Needs the chained version persisted with the outbox entry, or server-side field-level merge. Defer.
  - *Notes (apps):* single-user, low conflict; a good demo of offline edits if the version chain is persisted.
  - *Chaal:* local games already live on the page and are sent "at once even offline" (decision area in [docs/guides/chaal.md](docs/guides/chaal.md) line 46); Lichess play is inherently online.
  - *Marquee:* streaming; no offline (and no downloads by policy).
- **Adopt the library or extend the engine?** Adopting `@tanstack/offline-transactions` means a second write path beside `useCrudMutation` (forbidden by the standard: "one way") unless the engine is rebuilt on it. Extending the engine with an IndexedDB outbox for create-only, opt-in mutations (persist `{mutationKey, input, clientId, version}`; drain on `online` and on load through the same `sendWithRetry`) keeps one path. Either needs a decision; the library's Web Locks leader election is the part worth copying.
- **Reads offline:** persisting the Query cache (e.g. `@tanstack/query-persist-client` with an IndexedDB persister) for allow-listed keys gives offline reads without caching `/_serverFn/` responses in the worker; keyed per user and cleared on sign-out. Choose one of worker-cache vs Query-persist for reads, not both.
- **Privacy:** financial data at rest in IndexedDB on shared devices; clear on sign-out and on session expiry; document in security.md.

### Gaps
- Not verified whether `@tanstack/offline-transactions` 1.0.x supports React 19 + `@tanstack/react-db 1.0.0-rc.1.7` peer ranges.
- Query cache persistence API in TanStack Query 5.108 not fetched.

## 6. Testing: Playwright offline tests, Lighthouse PWA checks, a new gate

### Takeaway
Lighthouse no longer has a PWA category (removed to match Chrome's new criteria), and the repo's Lighthouse gate already checks only accessibility, SEO, best practices and performance. PWA checks must be e2e and unit tests: manifest schema tests, worker unit tests (existing pattern), Playwright offline reload per locale, and a Chromium installability check.

### Cited Findings
- Lighthouse removed the PWA category "As per Chrome's updated Installability Criteria"; Chrome's PWA Lighthouse docs are marked deprecated; Lighthouse 11 had already dropped the service-worker check. — [Lighthouse releases](https://www.github.com/GoogleChrome/lighthouse/releases), [Chrome blog](https://developer.chrome.com/blog/update-install-criteria), [installable-manifest audit (deprecated)](https://developer.chrome.com/docs/lighthouse/pwa/installable-manifest), [Lighthouse 11](https://developer.chrome.com/blog/lighthouse-11-0). The exact version (12.0, 2024) was not confirmed by a fetched source.
- Chrome points to DevTools (Application panel) for installability checks. — [Chrome blog](https://developer.chrome.com/blog/update-install-criteria)
- Repo Lighthouse gate asserts `categories:accessibility` (min 1), `categories:seo` (min 1), `categories:best-practices` (min 0.95), `categories:performance`. — [scripts/gates/lighthouse.ts](scripts/gates/lighthouse.ts) lines 163–166
- Repo e2e already uses `page.context().setOffline(true)` for the offline status page and Kharcha's offline write. — [e2e/flows/errors.spec.ts](e2e/flows/errors.spec.ts) lines 30–35, [e2e/flows/kharcha.spec.ts](e2e/flows/kharcha.spec.ts) lines 627–644
- Existing tests for the push worker: `tests/unit/push-worker.test.ts` (script against a stand-in `self`), worker routes in `tests/server/routes.test.ts`, `worker-src` in `tests/server/middleware.test.ts`. — [docs/decisions/10-after-the-plan.md](docs/decisions/10-after-the-plan.md) (## 0380)
- Gates are 44, run by `pnpm gates`, registered in `scripts/gates/registry.ts`. — [CLAUDE.md](CLAUDE.md), memory note "Gates = all 44"

### Inferences
- New tests (no new gate needed; they ride `test` and `test:e2e`):
  1. Unit: every manifest (root + 4 products × 2 locales) has name, 192/512/maskable icons that exist in `public/`, `id`, `start_url` inside `scope`, `display`, screenshots that exist.
  2. Unit: the caching worker against a stand-in `self`/`caches` (install precaches the list, activate deletes old caches, navigation falls back to the locale's offline page, POST and cross-origin pass through, sign-out message clears user caches).
  3. e2e (Chromium): visit a product page, wait for `navigator.serviceWorker.controller`, `setOffline(true)`, reload → cached page or offline page in en and ne; deploy-update flow by serving a changed build id (harness hook) → "New version" toast.
  4. e2e (Chromium): installability via the DevTools Protocol `Page.getInstallabilityErrors` through `page.context().newCDPSession(page)` → empty list on each product's start page (CDP method from memory; verify in Playwright 1.65 before relying on it).
  5. Storybook: install banner and update toast stories (en/ne, light/dark) for the visual and a11y review.
- If a dedicated gate is wanted, add `pwa` to `scripts/gates/registry.ts` running the e2e files tagged `@pwa` against the production build only (workers in `vite dev` behave differently and Vite 8 dev has an open Start issue).
- Playwright note: workers are allowed by default in Playwright contexts; tests that stub network with `page.route` may not see requests made by a worker (Playwright documents a `serviceWorkers: 'block'` option for that). Not re-verified for 1.65.

### Gaps
- No fetched source for the Lighthouse version number of the PWA removal, nor for Playwright 1.65's service-worker network interception behaviour.

## 7. Separate installable PWAs per product, or one?

### Takeaway
Keep separate installable apps per product (already the design since decision 0208) and add a fifth for `/apps`; make only Kharcha and Taskline offline-capable first. One root app would collide with Monetag's root worker and erase the per-product brands, icons and start pages.

### Cited Findings
- Each product is "a standalone section: its own frame, brand, auth pages and manifest, in the same app". — [docs/decisions/05-taskline.md](docs/decisions/05-taskline.md) (## 0208)
- Root scope is taken by Monetag's push worker on Marquee ad pages; a root or `/app/` worker "would share or overlap that scope". — [docs/decisions/10-after-the-plan.md](docs/decisions/10-after-the-plan.md) (## 0380)
- Owner preferences: Marquee player stays a placeholder, no downloads; ads only on Marquee. — memory notes (marquee-placeholder-player, ads-paused)

### Inferences
- Recommended matrix:

  | App | Manifest | Worker | Offline level |
  | --- | --- | --- | --- |
  | Portfolio `/` | root (add `id`, screenshots) | none: a root-scoped worker collides with Monetag's; leave it menu-installable only | none (static content is fast; optional later) |
  | Apps `/apps` | new `/apps/manifest.webmanifest` (+ `/ne`) | `/apps/sw.js` | offline page + cached Notes reads (later) |
  | Taskline | exists | extend `/app/taskline/sw.js` (+ `/ne/app/taskline/sw.js`) | shell, offline page, cached reads; writes later |
  | Kharcha | exists | extend `/app/kharcha/sw.js` (+ `/ne`) | shell, offline page, cached reads, offline expense creates |
  | Chaal | exists | new `/app/chaal/sw.js` (+ `/ne`) | shell + engine files + pieces/sounds precached; local play and analysis offline |
  | Marquee | exists | none (Monetag's root worker) | none |

- Chaal is a natural offline candidate because its engine, pieces and sounds are static in `public/chaal/` and local games need no server; but the engine files' size must be checked against storage on iOS.

### Gaps
- Owner's priority among products for offline is unknown; the matrix is a recommendation.

## 8. Implementation plan with effort estimates

### Takeaway
About 12–17 working days for an installable, offline-capable PWA for Kharcha, Taskline, Chaal and `/apps` with an update flow and install UI; another 5–8 days for reload-safe offline writes. Tasks are ordered so each ends shippable.

### Cited Findings
- Repo rules that shape the plan: every user-visible string in both message files; a decision for every non-obvious choice; `pnpm standard` and `pnpm gates`; knip `entry` for files reached only by a string path (Nitro routes); first load asks the server for nothing more; bundle budget per page. — [CLAUDE.md](CLAUDE.md)
- Entry chunk is close to its 300 kB budget (297.1 kB in decision 0381). — [docs/decisions/10-after-the-plan.md](docs/decisions/10-after-the-plan.md) (## 0381)

### Inferences
| # | Task | Main files | Effort |
| --- | --- | --- | --- |
| P1 | Decision on PWA shape: per-product apps, locale scope (two workers per product vs Nepali not offline), what is cached, privacy on shared devices | `docs/decisions/10-after-the-plan.md` | 0.5 d |
| P2 | Manifest completeness: root `id`, `/apps` manifest (+ Nitro routes, knip), `screenshots` (narrow + wide, from `pnpm portfolio:screens`-style Playwright script per product), `shortcuts` per product with localized names, `categories`, `display_override`, `launch_handler`; align root colours with the head; manifest unit tests | `src/server/seo/manifest.ts`, `src/server/*/manifest.ts`, `vite.config.ts`, `public/<product>/screens`, `tests/unit/` | 1.5–2 d |
| P3 | Build asset list: Vite plugin (client environment `generateBundle`) → virtual module `{ buildId, assets }` imported by the worker route; works on Coolify and Vercel | new `scripts/vite/` or `src/server/pwa/` plugin, `vite.config.ts` | 1 d |
| P4 | Caching worker: one script per product config (precache shell + offline page per locale; network-first documents; GET `/_serverFn/` allow-list; POST pass-through; cross-origin pass-through; versioned caches; `SKIP_WAITING` and `CLEAR_USER_CACHES` messages); keep push handlers; serve without VAPID; routes at `/app/<p>/sw.js` and `/ne/app/<p>/sw.js`; worker unit tests | `src/server/push/worker.ts` → `src/server/pwa/worker.ts`, `src/server/routes/push-worker.ts`, `vite.config.ts` | 3–4 d |
| P5 | Offline page per locale (StatusPage `offline` variant as a static or prerendered route, private/noindex, in both message files) | `src/routes`, `src/components/errors`, `messages/*.json` | 0.5–1 d |
| P6 | Registration on load after idle for opted-in sections (lazy import, Trusted Types URL), `worker-src 'self'` for those sections regardless of VAPID; clear user caches on sign-out/session-ended | `src/lib/push/browser.ts` → `src/lib/pwa/`, `src/lib/http/csp.ts`, `src/middleware/security-headers.ts`, auth sign-out | 1 d |
| P7 | Update flow: "New version available — Reload" toast (sonner, already lazy), waiting worker, `controllerchange` reload; Storybook story | `src/components/pwa/` (kit), messages | 1 d |
| P8 | Install UI: capture `beforeinstallprompt` (Chromium), an "Install app" action in each product's menu/settings; iOS instructions (Share → Add to Home Screen) where `navigator.standalone` is false; hide when `display-mode: standalone`; stories | kit component, product settings pages, messages | 1–1.5 d |
| P9 | Chaal offline: precache engine, pieces, sounds; local play and analysis without network | `src/server/chaal/`, worker config | 1–1.5 d |
| P10 | Offline reads: Query cache persistence (IndexedDB) for allow-listed keys of Kharcha and Taskline, per user, cleared on sign-out; or the worker's GET cache only (choose one in P1) | `src/lib/query.ts`, product `queries.ts` | 2–3 d |
| P11 | Tests: e2e offline reload en/ne per product, update flow, CDP installability; docs (guides: security, deployment, design-system, the product guides, /dev/learn) | `e2e/flows/pwa.spec.ts`, `docs/guides/*` | 1.5–2 d |
| P12 (later) | Reload-safe writes: persisted outbox in the write engine for Kharcha expense/payment creates (IndexedDB, Web Locks leader), CONFLICT → "Not saved" mark; or adopt `@tanstack/offline-transactions` with a decision superseding 0304's alternative; server `Idempotency-Key` where no client id exists | `src/lib/crud/write.ts`, Kharcha features/server | 5–8 d |

- Totals: P1–P11 ≈ 14–19 d; P12 ≈ +5–8 d. Lowest-cost slice that unlocks the Chrome install prompt honestly: P1, P3, P4 (shell + offline page only), P5, P6, P7 ≈ 7–9 d.
- Risks: SSR HTML caching vs per-request nonce and auth (`beforeLoad` permission checks fail offline on client navigation → show offline page, not "forbidden"); deploy skew (old tab, deleted chunks); iOS storage eviction for non-installed visitors; entry bundle near budget (keep all PWA client code lazy).

### Gaps
- Effort figures are estimates from the repo's size and patterns, not measured; P10 and P12 depend on choices in P1.
