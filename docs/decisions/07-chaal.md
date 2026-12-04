# Decisions 0254–0276: Part 7: Chaal (Tasks 71–85)

Part of the record of decisions; the index of every file is [README.md](README.md).

## 0254: Chaal is a layer that connects Lichess to a session

**What:** Chaal (Part 7, PLAN 13) is a removable layer like Taskline and Parda (`"chaal"` in `LAYERS`, `SPECS.chaal`, `// @chaal` markers, a row in CI's strip matrix) at `/app/chaal`, run from `/admin/chaal`. Its permissions are `chaal:read`, `chaal:configure`, `chaal:moderate` and `chaal:curate`. Task 71 builds the foundation and one admin page, the lab (`/admin/chaal/lab`, `chaal:configure`); Chaal's own pages start with Task 73.

- **Identity:** public features need nothing. Connecting attaches one Lichess account to the session's user, a guest or a member (`ch_connection`, keyed by the user). A Lichess account belongs to one site user: connecting it from another is refused ("taken") and the new token is revoked.
- **Guests:** `CHAAL_GUEST_DATA` (section `chaal`) seeds nothing. Its claim moves the guest's connection to the account, unless the account already has one: then the account's stays, and the guest's token is revoked outside the claim's transaction (not awaited, so a network call never holds it open).
- **Feature switches:** `ch_settings.features` is a JSON object of `false` entries; a feature missing from it is on (`featureOn`). A feature added later needs no migration, and the admin's UI for them arrives with Task 79. The scopes connecting asks for are the enabled features' (`FEATURE_SCOPES`) plus `extra_scopes`.
- **Gates:** public functions start with `withChaalPublic` (an optional session, a per-IP limit for anonymous calls as Parda's); personal ones with `requireChaalUser` (a session, guests included; a blocked user is refused) then `withChaalServices`. The guard test holds `CHAAL_PUBLIC_FUNCTIONS` and `CHAAL_FUNCTIONS`, and `tests/server/chaal-access.test.ts` the matrix.
- **Errors:** two reasons join `APP_ERROR_REASONS`: `lichess-wait` (a RATE_LIMITED while Lichess's cooldown runs) and `lichess-reconnect` (a FORBIDDEN when the token is missing, revoked, expired or lacks a scope), each with its own message in `errorMessage`.

**Why:** the owner's choices (PLAN 13.2). Keying the connection by the user makes "one per user" a primary key and gives the client a lane and cooldown key before a connection row exists (the token exchange runs on `user:<id>`). The switches default to on so a fresh install works with an empty settings table, as Parda's settings do.

**Alternatives considered:**
- A surrogate id on `ch_connection`: a second unique key for the same thing, and the connect flow would have no lane key until the row exists.
- A boolean column per feature: a migration for every feature Part 7's tasks add.
- Better Auth's `genericOAuth` plugin: Lichess would become a way to sign in, which the owner didn't ask for, and its tokens would live in Better Auth's `account` table in plain text.

## 0255: One Lichess client with lanes, cooldowns and a shared cache

**What:** `createLichess(config, fetcher, deps)` (`src/server/chaal/lichess/client.ts`) is the only way to Lichess.

- **Lanes:** JSON calls run one at a time per lane and instance: `public`, and per connection `user:<id>` and `play:<id>` (moves never wait behind reads). Streams take no lane.
- **Calls:** an 8 s timeout (on a stream, for its headers only), one retry of a GET after a 5xx, `redirect: "manual"`, and every answer through a Zod schema to a lean shape (`schemas.ts`). A changed shape is `UPSTREAM_UNAVAILABLE`, logged, never passed on.
- **429:** a cooldown for the lane's key (a connection's two lanes share one): 60 s, doubled when a 429 comes within ten minutes of the last cooldown ending, at most an hour. It's stored in `ch_settings.public_cooldown_until`/`_ms` or the connection's `cooldown_until`/`_ms`, read with a 5 s TTL (`cooldown.ts`), so every instance sees it. Until it ends, calls on that key fail fast with `lichess-wait`.
- **401:** with a user's token, `LichessAuthError`; `withToken` marks the connection revoked and the UI says "Reconnect". Without a token, a plain FORBIDDEN (the explorer saying it needs one).
- **Logging and counters:** `log()` on every call with the endpoint class, status, time and lane kind, never the token; per-endpoint counters (`counters.ts`) for the lab now and `ch_api_stat` in Task 79.
- **Cache:** Parda's LRU was generic but for its key, so its core moved to `src/server/cache/lru.ts` (core, in strip-demo's `SHARED` for `parda` and `chaal`), with a `peek` for whatever it still holds. Parda's `createTmdbCache` keeps its API on top. Chaal's `createChaalCache` keys reads by endpoint, path, parameters, `cache_epoch` and, for a personal read, the user; during a cooldown or an outage a read serves the stale entry before failing. Each TTL arrives with its feature; the daily puzzle's runs to midnight UTC.
- **Fixtures:** `pnpm lichess:record` writes `tests/fixtures/lichess/` (one line per file, excluded from Biome like TMDB's), named by `lichessFixtureName` (a short hash of the parameters: a FEN is long and Windows paths aren't). `events.ndjson` is written by hand from the API's examples, with one unknown event type to prove it's dropped. `e2e/harness/lichess.ts` is a fake Lichess: the approval page, PKCE-checked token exchange, revocation, the account, the event stream, recorded reads, and test controls. Later tasks add the game stream, seeks and the rest to it.

**Why:** Lichess asks for one request at a time and a minute's pause after a 429 (PLAN 13.4). A per-instance lane is the most a serverless app can promise without a lock service; the cooldown is shared because it's the part that matters to Lichess. Keeping the token out of the client's own state (it's a request field, opened by the service) keeps "tokens exist only inside services" checkable.

**Alternatives considered:**
- A global queue in Postgres for every call: a database write per Lichess call, for a rule Lichess states per client, not per IP across instances.
- Retrying a 429 after a wait: a page would hang for a minute; failing fast and serving stale is better.
- Chaal's own cache beside Parda's: the same 60 lines twice (0215 says a pattern used twice becomes shared).

## 0256: Lichess tokens are sealed and never leave the server

**What:**
- **The vault** (`connect/vault.ts`): AES-256-GCM through WebCrypto. A sealed value is `v1.<key id>.<iv>.<ciphertext>`, the key id the first 8 characters of the key's SHA-256. `CHAAL_TOKEN_KEY` holds one key, or several separated by commas: the first seals, every one opens, so a new key goes first and the old one stays until its tokens are replaced. Each value is bound to its purpose with GCM's additional data (`chaal:token`, `chaal:oauth-state`). A token that no configured key opens marks its connection revoked.
- **OAuth** (`connect/oauth.ts`, the Nitro route `chaal-oauth.ts`): PKCE `S256` with a 43-character verifier. `GET /api/chaal/oauth/start?return=` needs a session; the state, verifier, user, return path and scopes go in a sealed `ch_oauth` cookie (HttpOnly, SameSite=Lax, `Secure` on https, `Path=/api/chaal/oauth`, 10 minutes). The callback checks the state and the user against the cookie, exchanges the code, reads `/api/account`, and saves the connection. Both routes end in a redirect to the return path with `?lichess=<result>` (`connected`, `denied`, `taken`, `blocked`, `off`, `expired`, `failed`, `no-session`). The return path must be under `/app/chaal` or `/admin/chaal` (the lab), optionally `/ne`, with no `//`, scheme, backslash or `..` (`safeReturnPath`).
- **Scopes** are stored as asked: Lichess grants all of a request or none, so `/api/token/test` isn't called.
- **Disconnect** revokes the token (`DELETE /api/token`, best effort), then deletes the row. A new connection (the same account reconnected, or another) revokes the user's earlier token.
- **The event stream** (`stream.ts`, the Nitro route `chaal-stream.ts`): our server opens `/api/stream/event` with the user's token and passes each line on as Chaal's lean event (unknown types dropped, keepalives kept, a first keepalive at once). It closes itself after `STREAM_WINDOW_MS` (270 s) with `{"type":"reconnect","afterMs":0}`, and with `afterMs: 1000` when Lichess ends it. A refusal is JSON with the status and reason.

**Why:** Lichess says tokens must never be shipped to users (PLAN 13.4), so every call with one, streams included, runs on the server. Vercel's Fluid compute stops a function after 300 s on Hobby (the default on every plan; Pro may set up to 800 s), and streamed time counts, so the route leaves 30 s spare; Lichess restates every current challenge and game when a stream opens, so a reconnect loses nothing. A sealed cookie keeps the verifier out of the URL and the database, and needs no table for half-finished flows.

**Alternatives considered:**
- Tokens in the browser (Lichess's CORS allows `Authorization`): against Lichess's rule, and any XSS would take every token.
- A table for pending OAuth flows: rows to clean up for something a cookie holds for 10 minutes.
- Server-sent events instead of ndjson: the same bytes with a different framing, and the client reads Lichess's ndjson anyway.

## 0257: What Task 71's spikes found

**What** (measured 2026-11-07 from Kathmandu; PLAN 13.4 is updated):
1. **Streams through Nitro:** in the e2e production build, the event stream's first byte arrives at once and an event pushed by the fake Lichess reaches the page while the stream stays open, so Nitro passes lines on unbuffered. On Vercel the limit is 300 s on Hobby (above); the lab's "Open the stream" times it on the deployment, which the owner runs once deployed.
2. **The engine:** `stockfish` 19.0.1 (GPL-3.0). The lite single-threaded build is `stockfish-19-lite-single.js` (28 KB) plus its `.wasm` (1.85 MB), not the 7 MB the plan guessed; the package unpacks to 205 MB, mostly the full builds, which `engine:copy` must not copy. In Chrome, a page whose CSP is ours (a nonce, `'strict-dynamic'`, `worker-src 'self'`, no `'wasm-unsafe-eval'`) ran the worker in all three set-ups: the worker's files with their own `script-src 'self' 'wasm-unsafe-eval'`, with no header at all, and with the page allowing wasm. A dedicated worker follows its own response's CSP, so **the page never needs `'wasm-unsafe-eval'`**; the worker's header is defence in depth. Depth 18 from the Ruy Lopez took about 1 s on this desktop. CDP's CPU throttling doesn't slow workers, so a mid-range phone's speed is left for Task 75 on a real phone.
3. **The explorer needs a token:** `explorer.lichess.org/masters`, `/lichess` and `/player` answer 401 without one; the spec says `OAuth2: []`, any token with no scope. Hence `LICHESS_APP_TOKEN` (a personal token with no scopes, server only) for visitors who haven't connected. The tablebase, cloud eval, the daily puzzle and the TV channels need none.
4. **Board API seeks, chat and endings:** not run. They need a real account and live opponents; Task 77 checks them through the lab against the owner's account.
5. **Public payloads:** `/api/tv/feed` and `/api/tv/{channel}/feed` send `{"t":"featured","d":{id, orientation, players[{color, user, rating, seconds}], fen}}` then `{"t":"fen","d":{fen, lm, wc, bc}}` per move. `/api/stream/game/{id}` sends the game (`id`, `variant`, `speed`, `players`…), then **every position so far** as `{fen, lm, wc, bc}` lines before the live ones. A broadcast round's stream is plain PGN (`application/x-chess-pgn`) with `[%eval]` and `[%clk]` comments. `/api/broadcast/top` has `active`, `upcoming` and `past`.
6. **CORS on public streams:** every one answers `access-control-allow-origin: *` (with `Vary: Origin`), and a preflight allows `GET` and the `Authorization` header. The browser can read TV, spectated games and broadcasts from lichess.org directly (Tasks 77 and 82 add `connect-src https://lichess.org` on Chaal's pages).

**Why recorded:** the plan left these for Task 71 to check (PLAN 13.4, "Not checked yet").

**Alternatives considered:** none; these are measurements.

## 0258: Chaal's look is "Diagram": a printed chess diagram, paper and ink, one vermilion

**What** (Task 72, 2026-11-08):
- **The direction:** the board is a printed chess diagram, with hatched dark squares in a heavy double frame and coordinates outside it. Everything around it uses the annotator's symbols (!, ?, !?, ±) in one spot colour, vermilion. Paper and ink: a warm paper ground with white plates in light; in dark, the same print reversed (an ink-black ground, not a tinted slate). **The board stays paper in both themes**, dimmed a step in dark. Rules are heavy (2px) at section heads and hairline between rows; corners are square; no cards, shadows or gradients. The contract is `.impeccable/surfaces/src-routes-chaal-route-tsx.md`; the approved comps are in `.impeccable/mocks/chaal/` (gitignored).
- **How it was chosen:** impeccable's direction round (seed `7b6902aa010a546e`) assigned "Airmail" (correspondence postcards). It dealt Bitmap specimen and Score staff as competitive challengers, plus four declined ones; our own top candidate, "Diagram", was the pick card. The owner chose Diagram from sketches of the live game screen, then approved full comps of Home, a live game, Analysis and a puzzle at 390 and 1280, in light and dark. Interview answers (owner, 2026-11-08): follow the device for light and dark, Nepal stays quiet (the name चाल and real Devanagari type only), phone and laptop weigh equally.
- **Vermilion has five jobs only:** the last move's ring, annotation symbols, the current move's underline, check, and engine arrows. The primary action is ink: ink fill with paper text in light, paper fill with ink text in dark.
- **Tokens:** `src/styles/chaal.css`, under `html[data-section="chaal"]` (`.dark` for the dark values). It redefines Graphite's tokens so the shared kit follows, squares the radius, and adds the `ch-*` utilities (`ch-display`, `ch-figures`, `ch-rule`, `ch-hairline`, `ch-sq-light`, `ch-sq-dark`, `ch-frame`) and the motion rules.
- **Board themes:** "diagram" (the default, hatched), "print" (flat greys) and "stone" (warm taupe), chosen by `data-ch-board` on the board's container (`src/features/chaal/look/board-themes.ts`). Vermilion falls under 3:1 on stone's dark square, so stone's marks are ink. A legal-move dot is ink with a paper halo, so it reads on hatching.
- **Pieces:** cburnett, the 12 original SVGs from Wikimedia Commons in `public/chaal/pieces/cburnett/`. The author offers them under GFDL 1.2+, CC BY-SA 3.0, GPL v2+ or the 3-clause BSD licence, "the license of your choice". **We use BSD 3-clause:** it is permissive and has no share-alike to carry into the app. Attribution and the licence text are in `LICENSE.txt` beside them, and the about page credits them (Task 73).
- **Sounds:** our own, synthesized by `scripts/chaal-sounds.ts` (`pnpm chaal:sounds`, deterministic): move, capture, check, start, end, low time, notify, correct, wrong. They are 22.05 kHz mono WAV, 3 to 22 kB each, in `public/chaal/sounds/`. They play only after the first interaction (Task 74).
- **Type:** Mukta 800 (Ek Type, OFL, `@fontsource/mukta`) for clocks, headings and the wordmark, in both scripts, as "Chaal Display". The Latin cut is 21 kB and the Devanagari cut 101 kB. Vertical metrics are overridden (92/28% Latin, 100/40% Devanagari; Mukta ships 1.13/0.53 em). Metric-matched fallbacks were measured in Chrome: size-adjust 91.09% on Arial Bold and 86.06% on Nirmala UI Bold. Text stays Inter and Noto Sans Devanagari. `chaalFontPreloads` preloads two files per locale in production.
- **Motion:** one ease, `cubic-bezier(0.2, 0, 0, 1)`. A piece slides in 150 ms and the interface answers in 120 ms. Only transform and opacity move, and nothing moves under reduced motion.

**Why:**
- Every chess player has learned from printed diagrams, so the board reads at once. The world lends type, palette, density and one signature move (the hatched plate and the symbols) without dressing the working screens as a book.
- Paper and ink keep the chrome quiet, so the board is the loudest thing on screen, which is the brief's "board first, quiet chrome".
- It shares nothing with Lichess's or chess.com's looks (their two-tone wood, green or blue boards on slate), as PLAN 13.6 requires.

**Alternatives considered:**
- **Airmail** (the roll): its chevron turn band was the strongest signature, but postal nostalgia reads slow on a blitz screen.
- **Score staff:** think time shown as block height is genuinely new, but its reading order is unfamiliar. It can come back as an analysis view.
- **Bitmap specimen:** no bitmap face covers Devanagari.
- **The category standard:** a dark slate app, indistinguishable from other chess sites by design.
- **Pieces under CC BY-SA 3.0,** as the plan assumed: possible, but its share-alike terms are a worse fit than BSD for files shipped inside the app.

## 0259: Chaal's shell: a frame of its own, preferences on the account or in the browser, connecting from any page

**What** (Task 73, 2026-11-08):
- **The layout:** `src/routes/_chaal/route.tsx` is a pathless layout with `CHAAL_BRAND` (`id: "chaal"`, which scopes `chaal.css`; no `defaultScheme`, so "system" follows the device; `themeColors` `#f3f2ee` and `#121211`; its own icons and manifest), `chaalFontPreloads`, noindex by default, and its own 404 (`$.tsx`). Its loader reads the status (switches, whether this visitor may connect, the admin's notice) and, for a session, the Lichess connection and the preferences, so the first paint is whole; none can fail the page.
- **The frame** (`src/features/chaal/shell/`): a 58 px top bar ruled off with a 2 px ink line (the wordmark Chaal चाल, the sections, search, language from `lg`, theme, the account), the admin's notice (`ch_settings.banner`, new; its form is Task 79's), the footer ("Powered by Lichess, not affiliated", the about page, the credits, Stockfish's source), and on phones a tab bar with "More" (a sheet: settings, about, search, language). The palette (⌘K) and the shortcuts dialog (`?`) are copied from Taskline's; layers don't import each other (0215).
- **Sections arrive with their routes** (PLAN 13.3): Home only in Task 73. Play, Analysis, Puzzles and Watch join the top bar and the tab bar with Tasks 75, 76, 80 and 82, and the home's entries grow the same way. Until then the tab bar is Home and More.
- **The account button** is a menu with a dot for the connection (PLAN 13.6, "Instant"): ink when connected, an open ring when not, a ring in the danger colour when Lichess needs a reconnect. Its label is the Lichess username, else the member's name, else "Account". The menu connects or disconnects Lichess, opens the settings, switches theme and language, and signs in or out.
- **Connecting from any page:** `useConnectLichess` starts a guest scoped to Chaal (`guest_scope=chaal`, which seeds nothing) when there is no session, then goes through `/api/chaal/oauth/start` back to the same page without its earlier `?lichess=` result. The settings page shows the result.
- **Preferences** (`ch_preference`, migration `0040_chaal_shell`): one row per user, guests included, written on the first change; no row means the defaults (`DEFAULT_CHAAL_PREFERENCES`). Board theme, pieces, sounds, volume, auto-queen, premove, confirm moves, coordinates, notation, zen. Without a session they live in `localStorage` under `chaal:preferences` (every Chaal key starts with `chaal:`, which "Delete this device's data" removes). When a session appears, the frame imports the browser's copy once (`importChaalPreferences`: a row already there wins) and forgets it. Stored values are read field by field (`readPreferences`), so a removed board theme falls back to the default without losing the rest. The guest claim moves a guest's row unless the account has its own.
- **The settings page** saves each change at once, to the account or the browser, with no Save button (one primary action per screen): board theme (three swatches drawn by `MiniBoard`), notation, coordinates, moves (auto-queen, premoves, confirm, zen), sound (on/off, volume, "Try it"), the Lichess connection (account, state, permissions, date; Connect, Reconnect, Disconnect; the result of a connect), and this device's data.
- **`MiniBoard`** (`src/features/chaal/board/`, the kit's first piece) draws a FEN's placement on the server: HTML squares rather than SVG, so the board theme's tokens (a CSS pattern for the hatching) apply as they will on the real board, the double frame, coordinates outside it, and vermilion rings on marked squares. The home's hero shows the Ruy Lopez after 3.♗b5 in the player's board theme.
- **The home, first version:** the heading, one primary action (Connect Lichess, else "Set up your board"), the diagram, and three entries (the connection, the board, about).

**Why:**
- A frame of its own, as Taskline's and Parda's, keeps Chaal removable and lets "Diagram" own the whole page.
- Preferences must work for visitors (everything public works without an account, PLAN 13.2) but follow members across devices; importing once, with the server's row winning, never overwrites another device's choices.
- Starting a guest only when someone connects keeps the guests table free of visitors who only look.

**Alternatives considered:**
- **A cookie for a visitor's board theme,** so the server draws it on the first paint: more machinery for one colour change after hydration, on a page whose layout doesn't move.
- **The four product tabs now, linking to "coming soon" pages:** dead ends; PLAN 13.3 says links arrive with their routes.
- **`MiniBoard` as SVG** (as PLAN 13.5 sketched): SVG can't take the CSS hatching pattern, so each theme would need a second drawing.

## 0260: The entry budget rises to 290 kB for Part 7's routes

**What** (Task 73): `ENTRY_BUDGET_KB` in `scripts/check-bundle.ts` goes from 285 to 290 kB. Chaal's layout and its six first routes add about 1.8 kB to every page's JavaScript (route definitions are in the entry, about 0.3 kB each, decision 0151), taking the entry built as CI builds it from 284.4 to 286.3 kB.

**Why:** PLAN 13.4 foresaw it: Part 7 adds about twenty routes. Their definitions (path, search schema, loader and head) are what's in the entry; the pages themselves are split out. The headroom covers Tasks 74–84, and Task 85 measures and trims, as Task 70 did for Part 6.

**Alternatives considered:**
- **Moving weight out of the entry now:** the only candidates are the route definitions themselves. Merging Chaal's pages into fewer routes with parameters would save a few hundred bytes and make the URLs worse.

## 0261: Chaal's game model: chess.js behind FEN functions, a flat tree, our own PGN

**What** (Task 74, 2026-11-08; `src/features/chaal/chess/`):
- **Rules** (`rules.ts`): chess.js 1.4.0 (BSD-2) for legality, SAN, FEN and the draw rules, behind functions that take and return FEN strings (`play`, `legalDests`, `isPromotion`, `checkSquare`, `gameState`, `materialBalance`, `premoveDests`, `checkFen`). Nothing outside this file holds a chess.js instance, so the tree, the board, the server and stored rows deal in plain strings.
- **A game's state** (`gameState(fen, history)`): checkmate first, then stalemate and dead material (chess.js's insufficient-material test), then FIDE 9.6's automatic draws (a position five times, 75 moves without a capture or pawn move), then the claims of 9.2 and 9.3 (three times, 50 moves) as `claim`, which the game goes on through until someone claims. Repetitions are counted over the FENs of the game's path (placement, turn, castling and en passant; chess.js names an en passant square only when a capture is legal), so a tree, not a chess.js history, is the record.
- **FEN checks** name why a FEN is refused: `kings` (not one a side), `check` (the side not to move is in check, which chess.js doesn't test), or `format`. A FEN of four fields gets "0 1".
- **The tree** (`tree.ts`): flat, nodes by id with `parent` and ordered `children` (the first is the main line), each with ply, UCI, SAN, FEN, comments, NAGs, an eval and a clock. Immutable functions: `addMove` (a move already there is reused), `playOn`, `pathTo`, `fensTo`, `lineFrom`, `mainline`, `stepFrom` (←, →, Home, End), `isMainline`, `promoteLine`, `deleteFrom`, `sizeOf`. Ids are counters, not paths.
- **PGN** (`pgn.ts`): our own reader and writer. It reads tags, the movetext with nested variations, `{}` and `;` comments, NAGs and the suffixes (`!?` → `$5`), move numbers in any spacing, `0-0`, figurines, and Lichess's `[%clk]` and `[%eval]` into the node; other commands (`[%cal]`, `[%csl]`) stay in the comment's text. It reads the first game only, refuses variants, a bad FEN, null moves and illegal moves (naming the move), and caps input at 500 KB and 2,000 moves including variations. Sticky regexes keep it linear in the text's size. The writer puts the seven tags first ("?" where unknown), numbers moves after a variation or a comment (`3... exd4`), writes NAGs as `$n`, and wraps at 80 characters; a read-write-read round trip gives the same tree and the same text.
- **Notation** (`notation.ts`): figurine SAN on screen, letters in PGN, the annotator's symbols for the NAGs Chaal shows, and the move input's reader: exact SAN first ("bxc5" is the pawn), then any case, then SAN with less in it ("ne5" for Nxe5, "nd2" when one knight can go), "ambiguous" when the text fits two moves.
- **Spoken moves** (`speech.ts`) are read from SAN alone, so a list, a stream or a PGN can be spoken without replaying: "Knight to f3, check", "घोडा f3 मा, चेक".
- **Clocks** (`clock.ts`): display (tenths under ten seconds), Lichess's speed names (start + 40 × increment), fractional controls ("½+0"), and two clocks on a monotonic time (`remaining`, `pressClock`, `flagged`).
- **Evals** (`eval.ts`): Lichess's published win-chance curve for bars and graphs, and "+0.35", "#−2".

**Why:**
- **chess.js** is the rules library PLAN 13.2 picked (BSD-2; chessops is GPL). Hiding it behind FEN functions keeps a later swap to one file and keeps class instances out of React state and query caches.
- **A flat tree** copies one or two nodes per change (React state stays cheap), is jsonb as it is (Task 75 stores analyses), and looks a node up by id without walking.
- **Our own PGN over `@mliebelt/pgn-parser`** (Apache-2.0, which PLAN 13.5 asked this task to check): its generated parser is about 600 KB unpacked and returns its own tree, which we would walk again to build ours and replay through chess.js anyway; writing PGN isn't part of it. chess.js's `loadPgn` drops variations. Ours is about 6 kB gzipped with the rest of the model, reads straight into our tree, and writes back what it reads.
- **Draws as FIDE has them:** the play tasks decide what to do with a claim (Lichess's own games are judged by Lichess); the model only says which rule applies.

**Alternatives considered:**
- **Keeping a chess.js instance per game:** its history is one line, so variations would need one instance per line, and repetition would be counted per instance.
- **Path ids** (each id the moves from the root, as Lichess's analysis has): stable without a counter, but a 2,000-move import would carry ids thousands of characters long.

## 0262: Chaal's board: our own pointer handling, a keyboard grid, HTML squares

**What** (Task 74; `src/features/chaal/board/`):
- **The board** (`board.tsx`) is controlled: it shows `fen`, and `onMove` gets a legal move already played (SAN, UCI, the FEN after). Squares are HTML on the diagram plate (`plate.tsx`, which `MiniBoard` now shares), pieces are the cburnett images positioned with transforms, and marks are layers: under the pieces the last move's ring, the selection, a dashed premove and a ring round a checked king; over them the targets (ink dots, rings on captures, each with a paper halo so it reads on hatching); then arrows and circles (SVG, vermilion for the engine and the annotator, ink for the player's own).
- **Pointer:** Pointer Events with pointer capture. A press on a movable piece selects it and shows its targets; moving 4 px starts a drag, and the piece follows the pointer; the square under the release is the target. A press elsewhere is a click: a target plays, another own piece is selected, anything else clears. The square comes from the cell pressed, or from the board's box while a drag holds the pointer. Right-drag draws an arrow and a right-click a circle when the page lets the player draw.
- **Keyboard and screen readers:** the board is one tab stop, an ARIA grid of rows and cells with `aria-activedescendant` on the cursor's square. Arrows move the cursor as the board is drawn, Enter or Space picks up and puts down, Escape puts back. Each cell names itself ("e2, White Pawn, picked up", "f3, can move here", "e8, Black King, in check"). One polite live region says what happened: a move as it arrives ("Black: Knight to f6"), a pick-up, a put-back, "Not a legal move". `MoveInput` takes typed moves, with `/` to focus it.
- **Promotion** opens a picker of four squares stacked from the promotion square, over a veil that cancels; focus starts on the queen. `autoQueen` skips it.
- **Premoves:** when only the other side may move now and the page passes `onPremove`, the player's pieces get targets by geometry (`premoveDests`); the premove shows dashed.
- **Motion:** a moved piece keeps its React key (`keyPieces` matches it to the nearest piece of its kind that left), so it slides on `ch-move`; both halves of castling slide; flipping remounts the layer so nothing slides across. Nothing moves under reduced motion.
- **Sound:** `sounds.ts` plays the move's sound when `lastMove` changes, at the page's volume, only after the visitor has interacted (`navigator.userActivation`). The settings page's "Try it" uses it too.
- **The rest of the kit:** `MoveList` (`table` for play, `strip` for a phone's live game, `tree` for analysis with comments and variations breaking into the main line's rows), `Clock` (counts down from a time taken at a monotonic moment; the side to move in ink, low time an ink block), `PlayerStrip`, `Material`, `EvalBar` (a meter; paper and ink, upright or a band), `EvalGraph` (a slider), `GameControls` with `useBoardKeys` (←/→, Home, End, `f`), `ResultBanner`, `PromotionPicker`. The shortcuts dialog lists the board's keys.

**Why:**
- **Our own pointer handling, not `@dnd-kit/react`** (PLAN 13.5 named it, copying Taskline's calendar): a board's target is pure geometry (which eighth of the box), so dnd-kit's collision detection and overlays add nothing; its keyboard sensor would duplicate the grid, and its accessibility announcements would compete with the board's live region. Pointer Events cover mouse, touch and pen in about 60 lines.
- **HTML squares, not one SVG** (PLAN 13.5 said SVG): the board themes are CSS (a pattern for the hatching, decision 0258), which SVG fills can't take; `MiniBoard` made the same choice (0259). Arrows and circles are SVG over the squares.
- **A grid with `aria-activedescendant`:** one tab stop for 64 squares; the grid keeps focus while the cursor moves, so the screen reader reads each square as it's reached.
- **`EvalGraph` is our own SVG, not Recharts** (PLAN 13.5 said Recharts, lazy): the comps draw one ink line, an even line and a vermilion mark; a chart library for that is weight with nothing to do.
- **Move buttons are named by what they show** (♘f3!), not in words: axe's label-in-name rule (WCAG 2.5.3) fails a name that doesn't contain the visible text, and speech-input users say what they see. The board speaks the move in words when it's shown.

**Alternatives considered:**
- **Roving tabindex over 64 focusable cells:** the same keyboard behaviour with 64 elements in the focus order's bookkeeping, and a focus ring that must follow drags.
- **A text input as the only keyboard path:** typing SAN is fast for players who know it, not for everyone; both are offered.
- **`OpeningName`** (PLAN 13.5's kit) waits for the explorer's names in Task 75; a skeleton for the board isn't needed, because the board renders on the server at its final size.

**Numbers** (esbuild, minified / gzipped): chess.js 36.2 / 12.8 kB; the game model 14.1 / 6.3 kB; the board kit 26.6 / 9.7 kB; the board with the model and chess.js 50.6 / 18.4 kB; everything 75.6 / 27.3 kB. None of it is in the entry or any page yet: the pages that show a board (Task 75 on) load it.

## 0263: Chaal's engine: a hashed copy of the lite build, a worker client with one search at a time, started on demand

**What** (Task 75, 2026-11-08; `src/features/chaal/engine/`, `scripts/engine-copy.ts`):
- **The files:** `stockfish` 19.0.1 (GPL-3.0) is a devDependency; `pnpm engine:copy` copies only `stockfish-19-lite-single.js` and `.wasm`, unmodified, plus `Copying.txt` as `COPYING.txt`, into `public/chaal/engine/` (gitignored). The copies are named with the first 12 hex characters of a SHA-256 over both files (`stockfish-19-lite-single.38f7c90e0576.js`), and `ENGINE_HASH` in `files.ts` must match: a different package version is refused until the constant changes. The worker finds its `.wasm` from its own name, so both share the hash.
- **When it runs:** a Vite plugin (`chaalEngine()`, `// @chaal` in `vite.config.ts`) runs the copy in its `config` hook, before `vite dev` and `vite build`, so a checkout, CI, e2e and Vercel need no extra step. It does nothing when the files are there.
- **Headers:** `/chaal/engine/**` is served `public, max-age=31536000, immutable`, with its own CSP `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'` (routeRules). Chaal's pages add `worker-src 'self'` (`buildCsp`'s new `workerOrigins`, set in the security-headers middleware for `/app/chaal`); no page gets `'wasm-unsafe-eval'` (decision 0257).
- **The client** (`engine.ts`): `createEngine({ createWorker, onProgress, hashMb })` speaks UCI over postMessage: the handshake (`uci`, `Hash`, `isready`, 30 s to answer), `analyse(fen, { multiPv, depth | movetime }, onInfo)` streaming each line's depth, multi-PV rank, score and line, `bestMove(fen, { level })` (levels 1–8 as Skill Level, a depth and a time per move, for Task 76), `stop` and `quit`. One search at a time: a new search stops the running one, waits for its `bestmove`, and replaces any waiting one, which ends `stopped`. Options are sent only when they change. Scores are turned to White's side (`uci.ts`), like every score in Chaal. The download's progress comes from stockfish.js's own `progressPort` (a `MessageChannel`).
- **On a page** (`use-engine.ts`): one engine per page, created on the first "on" (a lazy `import()`, so a page that never starts it never loads it), analysing the position shown to `ch_settings.engine.maxDepth` with its `multiPv`, flushing lines to React at most every 120 ms, paused while the tab is hidden, held back by `skip` (a cloud answer, fair play), and quit when the page goes.
- **Limits** (`limits.ts`): `ch_settings.engine` (`{ maxDepth: 22, multiPv: 3, hashMb: 16 }`, migration `0041_chaal_analysis`), sent with the status and clamped by `readEngineLimits` (depth 8–30, lines 1–5, hash 1–64 MB). Its admin form is Task 79's.

**Why:**
- **Hashed names, not the package's:** the files are served for a year without a version in the path; a name that changes with the bytes is the only safe immutable URL. Checking the hash also means an unexpected package (a compromised or bumped release) never ships silently.
- **A Vite plugin over a `prebuild` script:** `pnpm build`, `vite build` (the e2e harness), `pnpm dev` and Vercel all go through Vite's config, and `strip-demo` removes a marked line and the script without editing `package.json`'s `build`.
- **One search at a time in the client:** UCI engines answer one `go` at a time and the analysis board changes position faster than a search ends; queuing in the client keeps the page's code to "analyse this", and a replaced search can't paint its lines over the new position.
- **Download progress from the worker:** the worker fetches its own `.wasm`; prefetching it from the page to measure would download it twice when the HTTP cache misses.

**Alternatives considered:**
- **Committing the two files:** simplest, but 1.9 MB of a GPL binary in the history for every update, against PLAN 13.5's "copied, gitignored".
- **The multi-threaded build:** needs `SharedArrayBuffer`, so COOP and COEP on Chaal's pages, which would block Lichess's images and any embed. The lite single-threaded build reaches depth 18 in about a second on a desktop (0257).

**Numbers:** the client (`engine.ts` with `uci.ts` and `files.ts`, esbuild) is 3.6 kB minified, 1.7 kB gzipped, loaded only when the engine is first turned on; the worker's files are outside the bundle (28 KB and 1.85 MB, downloaded once, then cached for a year). The phone measurement PLAN 13.4 left for this task needs a real phone; it's left for the owner (PLAN Task 75, "Left for the owner").

## 0264: Chaal's analysis board: the URL is the line, Lichess's data through our server, a checked tree saved as jsonb

**What** (Task 75; `src/features/chaal/analysis/`, `src/server/chaal/analysis/`, `/app/chaal/analysis`):
- **The URL** (`url.ts`, `analysisSearch`): `fen` (only when not the usual start), `moves` (one line in UCI joined by `_`, no escaping needed), `ply` (only when not at the line's end), `orientation` (only when Black is at the bottom), or `id` (a saved analysis). The board follows into the URL with `replace` after 250 ms; a link opens the same board drawn on the server. Variations aren't in the URL: the PGN and saving keep them. A saved analysis's URL is its `id`; the share link is always the position form.
- **Lichess's data** (`server/chaal/analysis/lichess.ts`, public functions in `functions/chaal/analysis.ts`): cloud eval (`engine` switch; asked only while the engine is on and the position is 40 plies deep at most), the explorer (masters, Lichess with speeds and ratings, a player) and the tablebase (`explorer` switch), and importing a finished standard game (`analysis` switch). All go through the client's lanes and the cache with PLAN 13.5's TTLs; a position the cloud hasn't evaluated is kept an hour, a player still being indexed a minute (the shared LRU's TTL may now depend on the answer, `Ttl<T>`). The explorer needs a token: a connected user's own on their lane, else `LICHESS_APP_TOKEN` on the public lane; a token Lichess refuses falls back to the app's; with neither the answer is `{ ok: false, reason: "token" }`, never cached. A player's explorer is an ndjson stream read for at most 5 s inside the lane; its last line is the answer, marked `indexing` when it hadn't ended. Explorer games keep a valid game id only (each becomes a lichess.org link).
- **The opening's name** (`OpeningName`, the kit's last piece) is the explorer's: it's read for the position shown while the explorer's tab is open or for the first 30 plies, and the nearest named position on the path is shown.
- **The tablebase's results** are turned to the side that plays each move, with Syzygy's own kinds folded in (`syzygy-win` is a win), and DTZ and DTM shown as half-moves ("DTM 17").
- **Tree editing** (`tree.ts`): `annotate`, `toggleNag` (one move symbol of 1–6 and one position symbol of 10–19 at a time), `setComment`, `setShapes`, `promoteVariation` (one branch up; `promoteLine` makes it the main line), `deleteFrom` with an Undo toast. Arrows and circles are a node's `shapes`, read from and written to PGN's `[%cal]` and `[%csl]` (red is the vermilion "mark", the other colours ink; written back as R and G).
- **"My analyses"** (`ch_analysis`: owner, title, the tree as jsonb, start FEN, PGN tags, orientation, move count): a session is needed (saving starts a Chaal guest first, `useEnsureChaalSession`); each call acts on the caller's own rows, another's id is NOT_FOUND; 200 per player (CONFLICT beyond); the tree is checked by its Zod shape (`gameTreeSchema`: sizes, squares, NAGs) and then move by move (`verifyTree`: links, ids, each move legal with the FEN and SAN it claims, at most 2,000 moves) before it's written. The guest claim moves a guest's analyses to the account.
- **Fair play** (`live/fair-play.ts`): a store of the player's real-time games in progress (`setLiveGames`, fed by Task 77's event stream) and `useFairPlay()`. While locked, the engine is held (it resumes after), cloud eval, the explorer and the tablebase aren't asked, and `FairPlayBanner` in the frame says why on every page. Importing refuses a game still being played.

**Why:**
- **The line in the URL, not the tree:** a shared link must open the same position on the server (SEO and no-JS), and a line is short and readable; a tree with variations would need an encoding nobody reads, and saving already keeps it.
- **Lichess's data through our server, not from the browser:** the explorer needs a token (0257) that must never reach the browser, and the cache shares one answer between every visitor (masters for a week). Cloud eval and the tablebase follow for one path and one cache.
- **The user's own token for the explorer when connected:** their calls count against their own limits on their own lane, not the shared public one.
- **Checking the tree on the server:** a saved analysis must always open; a forged tree would crash the board on load, and replaying 2,000 moves costs a few milliseconds on a write.
- **The fair-play lock in the browser for now:** the event stream that knows a game is running arrives with Task 77; the store and the banner are its interface, so Task 77 only calls `setLiveGames`.

**Alternatives considered:**
- **Lichess's own opening names (lichess-org/chess-openings, CC0) bundled:** about 3,500 lines; in the page it's weight, on the server another lookup. The explorer already names the position it's asked about.
- **Path ids in the URL** (as Lichess's analysis has): see 0261; the URL carries UCI moves instead.
- **Autosaving:** quieter, but a guest session would be started by just looking at a position; saving stays an action, with "changes not saved yet" beside the board.

## 0265: Chaal's local games: played in the browser, kept where the player is, PGN checked on the server

**What** (Task 76, 2026-11-09; `src/features/chaal/local/`, `src/server/chaal/local/`, `/app/chaal/play` and `/app/chaal/local/$id`):
- **The model** (`game.ts`, pure): a `LocalGame` holds its settings (mode `engine` or `board`, the computer's level 1–8 and the player's side, or the board's layout `flip` or `tablet`; a time control or none), the moves as `{ uci, san, fen, clock }` and each side's time left. Positions and the game's state are computed (`stateOf`, the repetition rules over the whole history). Endings: the board's own (mate, stalemate, dead material, fivefold, 75 moves) end it as the move is added; resigning, a draw agreed (over the board only) or claimed (threefold, fifty moves, on the claimant's turn), and a flag. A flag is a win unless the other side can't mate (FIDE 6.9), read as most servers do: a lone king never mates, and a king with one minor piece mates only when the flagged side has more than its king. `GameEndReason` in `chess/rules.ts` names them all, and `ResultBanner` says each.
- **Takebacks:** over the board one move; against the computer back to the player's turn (the computer's first move as White can't be taken back). Each side's clock goes back to what it had after its last move left, from the moves' own clocks.
- **Clocks:** two clocks on `performance.now()` (Task 74's `ClockState`), from the first move (a side's increment is added after each of its moves, the first included), stopped by the end or "Pause". A game opened again with a clock starts paused, and "Continue" starts the side to move: offline, nobody loses time to a closed tab.
- **The computer:** Stockfish through Task 75's client, loaded when an engine game's page opens and quit when it goes, asked for `bestMove` at the game's level whenever it's its turn, with at least 350 ms before its move shows. It never shows a score or an arrow during the game; "Analyse" opens the finished game on the analysis board (`?moves=`). Fair play's lock holds it like the analysis engine.
- **Storage:** a `LocalGameRecord` is the game with its moves as PGN (seven tags, `TimeControl`, `Termination`, `[%clk]` per move) and the clocks left as a field. With a session, `ch_local_game` (migration `0042_chaal_local_game`), written 700 ms after the moves settle and at once when the game ends or the page is hidden; without one, this browser (`chaal:game:<id>`, one key per game, inside "Delete this device's data"). A failed account write falls back to the browser. The id is made in the browser (`crypto.randomUUID()`), so a game keeps it when it moves.
- **Moving to a session:** the frame imports this browser's games when a session appears (`useImportLocalGames`), and forgets the ones the server took; the guest claim moves a guest's games to the account. A player keeps the 100 most recently played games, in both places (`LOCAL_GAMES_MAX`); older ones go when a new one is written.
- **The server's checks:** every write's PGN is read move by move (`fromRecord`: one line, no variations, legal, not an unfinished game on a finished board) after its Zod shape (`localGameRecordSchema`, with the mode's fields, the result, reason and status, and the clocks agreeing). The upsert updates only the caller's own row that's still being played: another player's id is NOT_FOUND and never written over, and a finished game stays as it ended (a late write is ignored). Imports skip what doesn't read instead of failing the rest.
- **The switch:** a new feature, `local` ("games against the computer and over the board"), needs no scope; off, the hub says so and saving and importing are FORBIDDEN. It's separate from `play`, which is online play's (Lichess scopes).
- **Pages:** `/play` is indexable (the hub: the two setups and "Your games"); `/local/$id` is noindex. With a session its loader reads the game, so it renders on the server; without one the page holds a board-sized place until the browser's copy is read, and a missing game is said in that same place (the review's layout-shift check).

**Why:**
- **The browser first:** PLAN 13.2 has local games open to visitors, and starting a guest session to play the computer would create accounts for nothing. Saving moves without asking matches how a game is played (nobody presses Save between moves), unlike an analysis (0264).
- **PGN as the stored form:** it's the format every export and import already speaks, the clocks fit in `[%clk]`, and `readPgn` already checks every move; a list of UCI moves would need a second checker and a second writer.
- **The upsert's owner and status guard:** browser-made ids could collide with another player's on purpose; the guard turns that into NOT_FOUND without a read first. A finished game is history: a stale tab's write mustn't reopen it.
- **Paused on reopening:** a clock that ran while the page was closed would flag a player who only switched apps; offline there's nobody to be unfair to.
- **A switch of its own:** turning online play off (Lichess trouble, abuse) shouldn't take away the computer, which costs the server nothing.

**Alternatives considered:**
- **Keeping the game in the URL** like the analysis board: a clock and a result don't belong in a link, and a resumed game needs its clocks.
- **Saving every move at once:** a request per move on a fast game; 700 ms debounce plus a flush on hide and at the end loses nothing a player would notice.
- **Lichess's own `insufficientMaterial`-for-a-side rules in full** (bishops of one colour and the like): more code for positions that almost never meet a flag; the simple reading never calls a possible mate a draw.

**Numbers:** the hub's chunk is 18.5 kB (7.0 gzipped), the game page's 32.3 kB (12.0 gzipped) beside the board kit and chess.js it shares with the analysis board; the entry rose 0.8 kB to 287.7 kB (two route definitions and the frame's import hook, which needs neither chess.js nor the functions until a session has games to import).

## 0266: Chaal's online play: Lichess's streams through our server, one tab holding the event stream, challenges kept open by a stream

**What** (Task 77, 2026-11-09; `src/features/chaal/{live,play,game}/`, `src/server/chaal/{play,stream.ts,activity.ts}`, `/app/chaal/play` and `/app/chaal/game/$id`):
- **Three streams, one relay** (`server/chaal/stream.ts`): the event stream (Task 71), `GET /api/chaal/stream/game/{id}` (a Board API game) and `POST /api/chaal/stream/challenge` (a real-time challenge). Each maps Lichess's lines to Chaal's (`mapGameLine`, `mapChallengeLine`; unknown types and changed shapes are dropped), passes keepalives on, sends one at once, and closes before 270 s: the event and game streams with `reconnect` (at once after the window, 1 s when Lichess ended it, 2 s after a break), the challenge stream with `expired` after cancelling the challenge at Lichess, as it does when the page goes away. With the chat switch off, a game's chat lines never leave the server. The challenge route is a POST of JSON checked to come from our own pages (`Sec-Fetch-Site`, else `Origin`): Nitro routes don't run the server functions' CSRF check.
- **Reading them in the browser** (`live/reader.ts`): `keepStreaming` reconnects at once after a window, backs off from 1 s to 30 s while a stream keeps ending soon after it opened, waits a minute after a 429, stops on a refusal it can't fix (400, 401, 403, 404), and counts 20 s without a keepalive as a drop.
- **One tab holds the event stream** (`live/events-client.ts`): the tab holding the Web Lock `chaal-events` opens it and passes each event over the `chaal-events` BroadcastChannel; a later tab says hello and gets the state; when the leader closes, a waiting tab gets the lock and opens it (Lichess restates everything). Each tab's store (`live/store.ts`) marks what it holds stale on each open and drops what isn't restated by Lichess's first keepalive (or 8 s). The frame loads it with `await import()` only for a session connected for play while play is on. The store's real-time games (not correspondence) feed fair play's lock in every tab.
- **A game's first paint** (`getChaalLiveGame`): the Board API stream's first line (`gameFull`) read with the player's token, then the stream is closed. The player's side comes from the connection's Lichess id; a game they aren't in is NOT_FOUND.
- **The live game** (`game/live-game.ts`, pure): Lichess's UCI list replayed (Chess960-style castling read as standard); the player's move shown at once and kept pending until a `gameState` has it (also across an offer arriving meanwhile), rolled back when Lichess refuses it; clocks from `wtime`/`btime` at receipt, running from the second move, a pending move pressing the clock at once; one premove played when the turn comes if it's legal then; the stream stopped once the game is over. Lichess's statuses map to `GameEndReason`, which gains `left`, `cheat` and `no-start` (local games' `LocalEndReason` excludes them).
- **Challenges:** a real-time one to a player goes through the challenge stream (Lichess drops one nobody answers in 20 s unless `keepAliveStream` holds the request); a correspondence one through a function. An open link is created with the player's token and accepted at once with `?color=` as the player's side, so the link shown is the other side's. The AI's level is capped by the admin (`ch_settings.play.aiMaxLevel`), and a rated challenge is refused while rated play is off (`ch_settings.play.rated`). Only Board-legal paces: blitz or slower on Lichess's clock values, or 1/2/3/5/7/10/14 days. "Play again" starts the same AI game, or opens the hub's challenge form filled in through its URL: the Board API has no rematch.
- **Switches:** `play` refuses every function and stream route (`withToken`) and the pages say so calmly; a new feature, `chat` (no scope); `ch_settings.play` (`{ aiMaxLevel, rated }`). Their forms are Task 79's.
- **`ch_activity`** (migration `0043_chaal_play`, with `ch_settings.play`): user (`set null`), kind (`connect`, `game`, `analysis`, `puzzle`), mode (`ai`, `challenge`, `seek`, `lichess`, `local-engine`, `local-board`), `ref` (the game's or the analysis's id) and time, unique per player, kind and `ref`. Written for a connection, an AI game and an accepted challenge (by their functions), a challenge accepted on its stream, any game the event stream sees start fresh, a local game's first save and a new analysis; a failed write is logged and dropped. `/api/cron/chaal` (02:45 UTC) deletes rows older than 90 days.

**Why:**
- **Through our server:** Lichess's rule that tokens never reach users (0256) covers the game and challenge streams as much as the event stream.
- **A leader tab:** Lichess closes the previous event stream when another opens with the same token, so every tab opening its own would knock the others off every second. Web Locks and BroadcastChannel work in every current browser; a SharedWorker doesn't (Chrome on Android has none).
- **The challenge stream:** Lichess's spec says real-time challenges expire after 20 s unless `keepAliveStream` holds them, too short for a person to notice one. Re-creating it every window instead would show the opponent a new challenge every 4.5 minutes, so one that waits longer than a window ends as `expired`.
- **The first paint from the stream:** Lichess delays ongoing games' exports by 3–60 s against cheating, so the export can't give the position; the stream's first line is the game as it stands.
- **No fair-play check on the server:** Task 75 left one for this task, but cloud eval and the tablebase are public at Lichess, and the explorer takes any token, so refusing them on our proxy would protect nothing; the lock stays in the browser, fed by the event stream.
- **Activity by `ref`:** the event stream restates every game on each reconnect; a unique `ref` per player counts each once without reading first.

**Alternatives considered:**
- **Server-sent events or WebSockets:** as 0256, the same bytes framed differently; Vercel functions hold no sockets.
- **Polling `/api/account/playing` for fair play:** a call on the player's lane for each analysis request, for data that's public anyway.
- **Recording games only from the functions:** an open link's game and a correspondence challenge accepted later start without a call of ours; the event stream sees them all.
- **A Board API rematch:** there's none (the spike's question, 0257).

**Not checked against Lichess itself** (they need a real account and opponent; left for the owner): the kept-open challenge's first line (both a plain and a wrapped challenge are read), accepting one's own open challenge with `color`, and claiming a win or a draw after the opponent leaves. The fake Lichess (`e2e/harness/lichess-play.ts`) follows the spec.

**Numbers:** the entry rose 0.8 kB to 288.5 kB (a route definition and the frame's hook, which loads the tab leader, 2.0 kB, only for a player connected for play); the play hub's chunk grew to 47.9 kB (14.9 gzipped) with the online part; the game page's is 34.9 kB (12.8 gzipped) beside the board kit and chess.js.

## 0267: Chaal's quick pairing and notifications: seeks kept open by a stream, "your move" read from the games in progress, notices drawn from the event store

**What** (Task 78, 2026-11-09; `src/features/chaal/{play,live,shell}/`, `src/server/chaal/{play/service.ts,stream.ts}`, `/app/chaal/play`, the frame, `/app/chaal/game/$id` and `/app/chaal/local/$id`):
- **Quick pairing** (`play/quick-pair.tsx`, `play/use-seek.ts`): tiles for the paces the Board API may seek on (Rapid 10+0, 10+5, 15+10; Classical 30+0, 30+20; 1, 3, 7 and 14 days) and a custom clock (whole minutes 0–180, increment 0–180 s, rapid or slower: `seekLegal`), rated or casual (the admin's switch), and a rating range (any, ±100, ±200, ±400) read around the player's rating at the seek's speed from `/api/account` (`seekForm`). A seek on a clock goes through `POST /api/chaal/stream/seek`: Lichess keeps it while the request is open and closes it when someone accepts (the relay says `ended`); our window running out says `reconnect` and the page seeks again at once; Cancel or leaving closes it, which cancels it at Lichess. The game arrives on the event stream: the hook opens the first new game that hasn't moved. A correspondence seek is a function (`seekChaalCorrespondence`) that returns Lichess's id; it waits in the lobby. The tiles wait for the event stream (Lichess: open it first).
- **The games in progress** (`getChaalPlaying`, `GET /api/account/playing`, mapped like the event stream's games): the tab leader reads it once the stream settles, 1.5 s after a game starts or ends, and every minute while a correspondence game is going on, and shares it over the channel (`applyPlaying`; `readAt` per game, so time left counts down from when it was read). "My games" on the hub: the player's move first, then the least time left, with a small diagram.
- **Notices** (`live/notices.ts`, `shell/live-notices.tsx`): a bell in the top bar (challenges to answer and games on the player's move), a count on Play (top bar and tab bar), and a toast with the notify sound for a new challenge, the player's move in a correspondence game, or a correspondence game that started. They're computed from the event store before and after each change (`newNotices`): nothing while the stream restates, nor in the first state after it (a `settled` flag), and only in a visible tab.
- **Berserk** (`canBerserk`, the `berserk` action): an arena game with a clock, before the player's first move; the button goes once it's done.
- **Zen** (`shell/zen.ts`): the `zen` preference applies on a game's page (`PLAY_PAGE`, from the router's path, so it's on the first paint); `z` and a "Leave zen" button turn it on and off; the frame drops the bars, the notice and the footer, the page its controls, move lists and side column. A finished game gives the page back.
- **A phone on its side** (`land:` in `chaal.css`: landscape and at most 32rem tall; `shell/play-layout.tsx`): the board's column becomes two, the board sized by the height left under the top bar beside the strips and the controls; the tab bar hides, the top bar shows the sections, and on a game's page the notice and the fair-play banner give their height back.

**Why:**
- **A seek through a stream:** Lichess's spec keeps a real-time seek only while its request is open, and the token can't reach the browser (0256). Re-seeking after each window keeps the player in the lobby with a gap of a moment, which a seek (unlike a challenge, 0266) can afford: nobody sees it as a new invitation.
- **Reading the games in progress:** the event stream has only `gameStart`, `gameFinish` and the challenge events (spec checked 2026-11-09), so nothing says a correspondence opponent moved. One read a minute per player, only while a correspondence game is on and only from the leader, is gentle on Lichess; real-time games have their own page and stream.
- **Notices without storage:** what waits for the player is the event store's state; a bell with read and unread marks would need a table for something Lichess already holds.
- **Zen from the path, not a store set by the page:** a page's effect runs after hydration, so the bars would vanish after the first paint (layout shift); the path and a session's preference are known on the server.

**Alternatives considered:**
- **Lichess's pools or bulk pairing:** pools aren't open to the Board API; bulk pairing is for organisers.
- **A rating range in absolute numbers:** the player would need to know their rating per speed; reading it from the account takes one call per seek.
- **Polling the games list from every tab, or through React Query:** each tab would ask Lichess; the leader already shares the events.
- **A media query on width for the phone on its side:** a wide phone held sideways is 844 or 932 px wide, a tablet's width; height is what runs out.

**Not checked against Lichess itself** (left for the owner, as 0266): a seek accepted by a real opponent, the rating range's effect, `/api/account/playing` on a live account, and berserk in a real arena.

**Numbers:** the entry rose 0.1 kB to 288.6 kB (the frame's hooks; the bell and the notices are in the frame's chunk, 44.8 kB, 15.2 gzipped); the play hub's chunk grew to 65.2 kB (20.1 gzipped) with quick pairing and My games; the game page's is 36.9 kB (13.6 gzipped); the tab leader's 2.6 kB (1.2 gzipped).

## 0268: Chaal's admin: one versioned settings row with maintenance as its own switch, revoking keeps the row, call stats flushed after each call

**What** (Task 79, 2026-11-09; `src/server/chaal/admin/`, `src/features/chaal/admin/`, `src/functions/chaal-admin/`, `src/server/chaal/stats.ts`, `/admin/chaal/{settings,connections,blocks,health}`):
- **Settings:** one form over `ch_settings`, saved only from the `version` it opened at (a stale save is the form's "reload"): every feature switch with what it does and the scopes it adds, guests may connect, extra scopes, quick pairing's paces (`play.quickPair`: all, clocks, correspondence or off), the AI's highest level, rated play, players' defaults (new `defaults`: board, pieces, sound), the engine's limits, the banner and the maintenance message (both languages). The switches store only those that are off. The purge (the cache epoch) and maintenance are separate writes.
- **Maintenance** (new `maintenance`, `maintenance_message`): `withToken` refuses first (`requireNoMaintenance`), `connectRefusal` says `off`, and the status reports connect off, `play` and `chat` off, and the message, which the frame shows above the banner (a default sentence when it's empty). Public reads, analysis, the engine and local games go on.
- **Connections:** the CRUD list (site user, Lichess account, state, scopes, dates; filters, search, CSV). Revoke ends the token at Lichess (best effort, outside the transaction) and sets `revoked_at`; the row stays.
- **Blocks:** by Lichess username or by a site user's email, with a reason, in a dialog loaded on demand (from the blocks list, or a connection's "Block this account", filled in); blocking revokes the connection it names; deleting a block lets them connect again.
- **Health:** `ch_api_stat` (hourly counts per endpoint class) and `ch_api_error` (the last 500 failed calls: endpoint, status, time, lane kind), the cooldowns running now, and "Test Lichess" (the daily puzzle through the public lane, past the cache).
- **Also:** `/admin/chaal` redirects to the settings (not the lab) until the overview (Task 84): every admin can read the settings, only `chaal:configure` the lab. `SegmentNav` moved from Parda's admin to `src/components/navigation` (now used twice). The lab stays: connecting and timing the stream on a deployment has no other home.

**Why:**
- **Maintenance pauses the token, not the site:** Chaal's own pages, analysis and local games don't depend on Lichess's goodwill; what can go wrong during an incident (on Lichess's side or ours) is what acts for a player there. One check in `withToken` covers every function and stream, since all of them go through it.
- **Maintenance and the purge outside the form:** an admin flipping maintenance in an incident mustn't hit "changed since loaded" from a form someone else left open, nor save that form's other fields by accident (Parda's kill switch, 0237).
- **Only the switches that are off are stored:** the rule from 0254 (a feature added later starts on) holds after an admin saves.
- **Revoking keeps the row:** the player sees "Reconnect" (the state Lichess's own 401 leaves) instead of a connection that silently vanished; reconnecting replaces the row, and a block keeps them from it.
- **A block revokes:** blocks were checked only when connecting, so a player already connected kept playing.
- **Stats flushed after each call, one flush at a time:** Vercel's instances are short-lived and many, so in-memory counters alone (the lab's) see one instance; a write per call would double Chaal's database traffic under load. Coalescing turns a burst into a few upserts, and `waitUntil` keeps the answer from waiting. Losing a batch to a failed write costs a few counts on a health view, nothing more.
- **No user, token or URL in `ch_api_error`:** the endpoint class, status, time and lane kind are enough to see what fails; anything more would be personal data in a table that admins browse.

**Alternatives considered:**
- **Maintenance as a full-page notice:** it would take down what keeps working without Lichess.
- **Flushing from the daily job or on a timer:** the job runs on another instance, which never saw the counts; a timer keeps a function alive (and billed) for nothing.
- **Deleting a revoked connection:** the player would see "Connect" with no hint of why.
- **Blocks as a page of their own in the sidebar:** they're about the same people as connections; two tabs keep the admin's list short.
- **A route for the block form** (`/admin/chaal/blocks/new`, as Parda's takedowns): each route definition is in every page's JavaScript (0217), and Task 79's five took the entry to 290.1 kB, over the 290 kB budget (0260). The form is three fields; a dialog does it in place. For the same reason the blocks list has no layout route of its own, and the palette has no "Block a player" command (a command links to a page).

**Numbers:** see PLAN Task 79's summary.

## 0269: Chaal's puzzles: Lichess's puzzles replayed from their PGN, a trainer of our own, attempts kept where the player is and posted to Lichess in batches

**What** (Task 80, 2026-11-09; `src/features/chaal/puzzles/`, `src/server/chaal/puzzles/service.ts`, `src/functions/chaal/{puzzles,puzzle-attempts}.ts`, `/app/chaal/puzzles` and `/app/chaal/puzzles/$id`, the fake Lichess's `e2e/harness/lichess-puzzles.ts`):
- **The puzzle** (`puzzleAnswer` in `lichess/schemas.ts`): Lichess's game PGN ends where the puzzle starts, so the server replays it to get the position before the opponent's last move and that move, and checks that the solution plays out from there. A batch's puzzles carry no FEN (the daily one does, and they agree); one that doesn't replay is dropped, not the batch.
- **The trainer** (`trainer.ts`, pure; `use-trainer.ts` adds the timing): the board opens one move early and plays the opponent's move; the player's right moves bring the replies; a wrong move shows, then goes back for another try; any checkmate solves it (as on Lichess); a hint rings the piece to move; the solution plays a move at a time. The first miss, hint or solution makes the attempt a loss (recorded at once, so leaving doesn't lose it); a clean solve is a win. Afterwards: the puzzle's rating and plays, its themes (our own names, linking to training on them), the game it came from, Analyse (the line from before the opponent's move) and "Open on Lichess".
- **Choosing** (`?mode=train&theme=&difficulty=&color=`): Lichess's theme keys (`angles.ts`) with our own names in both languages (`themes.ts`: 72 themes in seven groups, PLAN 13.6), Lichess's five difficulties, and a side. Each choice is a URL.
- **Batches and the queue** (`use-queue.ts`): the page is drawn with the first batch (the admin's `ahead`, 15 by default); when fewer than five are left ahead, the next is asked for. Lichess picks colours itself for more than one puzzle, so a side asks for twice as many and keeps that side's. A visitor's batches are anyone's, on the public lane, cached by the page's `round` (ten minutes for the first, so first paints don't each ask Lichess; a minute after). A player connected with the puzzle scopes gets their own (unseen, at their rating, with their Lichess puzzle rating), never cached; the streak's are always anyone's.
- **The streak** (`?mode=streak`, our own): `mix` puzzles, easiest first and a difficulty harder every five solved, the next difficulty read two puzzles before it's needed; no hints; one miss ends it (the solution shows). The best streak is the highest `streak` among the player's attempts.
- **Attempts** (`ch_puzzle_attempt`, migration `0045_chaal_puzzles`): with a session (guests too) on the account, else in this browser (`chaal:puzzles`, the 200 latest), imported into a new session by the frame and moved by the guest claim; 1,000 per player. The id comes from the browser, so a retried write or an import is one attempt. A connected player's (not the streak's) are `pending` until posted to Lichess (`POST /api/puzzle/batch/{angle}`, under the theme they were trained on): with the next batch (one call answers both), at five waiting, or before the progress panel reads Lichess's dashboard; each gets its rating change back. Each puzzle counts once in `ch_activity`.
- **Progress** (the panel under the choices): the last 30 days from the attempts (`progress.ts`, the same for the server's rows and the browser's: solved, the first-try share, the best streak, themes to work on, the latest five), then, connected, Lichess's dashboard (`/api/puzzle/dashboard/30`, cached per player and keyed by how many attempts were posted) with "Replay misses" per theme (`?mode=replay&theme=`, `/api/puzzle/replay/30/{theme}`; the puzzles are then read by id, the next one ahead).
- **The admin's controls:** the `puzzles` switch (every function refuses), and `ch_settings.puzzles` (`ahead` 5 to 30, `streak` on or off) on /admin/chaal/settings.

**Why:**
- **Replaying the PGN on the server:** it's the only position a batch gives, and checking the solution there means the board never meets a move it can't play.
- **Our own trainer, not Lichess's page:** Lichess's training page can't be embedded (and mustn't be imitated, PLAN 13.2); the API gives the data, and its rules (any mate wins, a miss is a loss) are simple to keep.
- **A loss recorded at the first help:** Lichess counts a puzzle once, by its first try; recording at the end would lose the attempts of players who leave mid-puzzle.
- **Visitors' batches cached by round:** a crawler or a hundred visitors opening training would each ask Lichess for a batch ("not for mass download"); a round shared for a minute or ten keeps that to a few calls, while one visitor's next batch is still a new one. Server-function calls without a session are also limited per IP (0234's rule in `chaalPublic`).
- **Posting in batches, with the next batch:** "one request at a time", and the batch call takes solutions and returns puzzles together, so one call per fifteen puzzles is the usual cost.
- **The streak never posted:** its puzzles aren't chosen at the player's rating, and Lichess's own streak isn't rated either.
- **A visitor's attempts in the browser, not a guest:** starting a guest for every visitor who tries a puzzle would fill the users table with sessions that never come back; local games (0265) already work this way.

**Alternatives considered:**
- **`/api/puzzle/next` one at a time:** a call per puzzle, and no way to post results with it.
- **The streak at the player's rating:** the batch call's difficulty is relative to the player's rating, which a visitor doesn't have; anyone's (rated at 1500) makes the same streak for everyone.
- **A row per streak run:** the attempts already say how long each run got.
- **Hints that don't count:** a hint shows which piece moves, most of the answer in a short puzzle; it would make a clean record meaningless.

**Not checked against Lichess itself** (they need a live account; left for the owner): a connected player's batch (unseen puzzles, the glicko), posting solutions and the rating changes, the dashboard and replays. Built against the spec (v2.0.178) and the fake Lichess.

## 0270: The entry budget rises to 295 kB for Tasks 80–84's routes

**What** (Task 80): `ENTRY_BUDGET_KB` in `scripts/check-bundle.ts` goes from 290 to 295 kB. Tasks 74–79 used 0260's room (289.9 kB after Task 79); the puzzles' two routes took the entry to 290.9 kB, and sharing Chaal's four identical page heads (`src/features/chaal/head.ts`) and moving the puzzles' loaders into their queries module brought it to 290.5 kB.

**Why:** PLAN 13.5 lists about ten more routes for Tasks 81–84 (players, games, TV, broadcasts, tournaments, teams, studies, curation), each definition about 0.3 kB in every page's JavaScript (0151, 0217). Part 6 raised its budget the same way mid-part (0235, 0240), and its wrap-up measured and trimmed; Task 85 does that for Part 7.

**Alternatives considered:**
- **`/puzzles?id=` instead of `/puzzles/$id`** (PLAN 13.5 allows merging into params when the budget is tight): about 0.3 kB, and a puzzle's address would need a noindex that depends on its search; the next task would be over again.
- **Trimming other layers' routes now:** that's Task 85's whole-app pass, not a puzzles change.

## 0271: Chaal's players and games: Lichess's public reads through the cache, the viewer's token only for following, a replay that shares the analysis import's read

**What** (Task 81, 2026-11-09; `src/features/chaal/players/`, `src/features/chaal/game/{game-page,replay-page,replay,load}.ts(x)`, `src/server/chaal/players/service.ts`, `src/functions/chaal/{players,follows}.ts`, `/app/chaal/players`, `/app/chaal/players/$username` and `/app/chaal/game/$id`, the fake Lichess's `e2e/harness/lichess-players.ts`):
- **Leaderboards** (`/players?perf=`, indexable): `GET /api/player/top/50/{perf}` for one rating at a time (bullet, blitz, rapid, classical, UltraBullet; Lichess keeps none for correspondence), cached an hour. Beside them, a connected viewer with the social scopes sees whom they follow (`GET /api/rel/following`, their token, never cached).
- **A player's page** (`/players/$username`, noindex: a person's page): the profile (`/api/user/{name}`) and whether they're online or playing (`/api/users/status?withGameIds=true`), both a minute, render on the server; a name Lichess doesn't know is Chaal's 404. The rating with the most games opens (`?perf=` picks another); its history (`rating-history`, thinned to 120 points for the kit's `LineChart`), its details (`perf/{perf}`: rank, percentile, highest and lowest, record, streaks, best wins) and the activity (ten minutes each), and the latest games (the first page of the games tab, the game in progress first) stream in after the profile under sized, error-bounded places. A connected viewer gets their score against the player (`/api/crosstable/{you}/{them}`, public, a minute) and, with the social scopes, Follow (`following` from `/api/user/{name}` read with their token, never cached; `POST /api/rel/{follow,unfollow}/{name}`, shown at once and put back on a refusal). Challenge fills in the play hub's challenge. A closed account shows its name only. What the player wrote (bio, location, links) is text, clipped; links are web addresses only, `rel="nofollow ugc noopener"`.
- **The games tab** (`?tab=games`): the kit's FilterBar (works without JavaScript) over the rating, side, rated or casual (`mode`), result, opponent and dates; pages by time over the ndjson export (`/api/games/user/{name}`, standard ratings only unless one is chosen, the games in progress on the first page only): "Older" carries the oldest game's time as `before`, and any filter change starts again from the newest. Lichess can't filter by result, so a result filter reads three pages' worth and keeps the matches, the next page starting after the last one shown. A page is cached a minute.
- **A game** (`/game/$id`): for a session the loader first reads it as the player's own (Task 77's Board API first line); a game they play that's still going on is the live page. Everything else is the replay, from `/game/export/{id}` with clocks, evals and the opening: the board between the players with each side's clock as it stood after every move, Lichess's judgements as the annotator's symbols in the move list (?!, ?, ??), its eval graph and each side's summary (accuracy, inaccuracies, mistakes, blunders, ACPL) when the game was analysed, the result, PGN (copy, download), Analyse (the line on the analysis board) and lichess.org. A game still being played that isn't the player's says so (spectating is Task 82); a variant links to Lichess; a game Lichess doesn't have is an answer (`null`), not an error.
- **The palette** finds players by name (`/api/player/autocomplete`, three letters or more after a pause, cached a minute) and opens a typed name; its module loads with the first search. Players sit under More and in the footer: the contract's top bar has four sections.
- **The admin's controls:** the `players` switch (every players function refuses, the pages say so) and the `social` switch (following off, the button and the list go), both already on /admin/chaal/settings; their server checks arrive now. Purging the cache (the epoch) reaches every read here.
- **The client** gains `lines(request, schema)`: a finite ndjson answer (an export, the follows) read whole inside its lane, a line that doesn't map dropped and logged.

**Why:**
- **Public reads through our server and the cache, not the browser:** the pages render on the server (golden rule 1); a profile, a leaderboard or a game is the same for everyone, so one call serves many visitors, and "one request at a time" holds on the public lane.
- **The viewer's token only for what needs it:** `following` and the follow calls are personal; everything else on the page is public, so reading it with a token would split the cache by viewer for nothing.
- **The replay shares the analysis import's read:** the same export under the same key, so opening a game and then analysing it is one call; one schema (`gameExportAnswer`) gives both shapes, since a narrower one would put a different shape in the other's cache (the daily puzzle's pitfall, Task 80). A game still being played is kept half a minute instead of a day.
- **Streaming the details:** a profile needs up to six calls one after another on the public lane; drawing the header first and streaming the rest (Parda's rails, 0236) keeps the first paint to two.
- **Paging by time:** Lichess's export has no offsets, only `until`; a cursor in the URL keeps pages shareable and the back button honest.
- **A missing game as `null`:** an error isn't dehydrated, so the browser would ask again and log a 404; an answer renders on the server and stays.

**Alternatives considered:**
- **Every rating's details at once:** six calls per profile; the chosen one's is what's read.
- **The current game from `/api/user/{name}/current-game`:** another call; the first page of games already has it, with its last position (`lastFen`).
- **Our own result filter on every page of twenty:** pages of two or three games; reading three pages' worth fills most pages.
- **Players in the top bar:** the contract's first viewport has four sections (Play, Puzzles, Analysis, Watch); More, the footer and the palette reach it.
- **Spectating an ongoing game in the replay:** that's Task 82's (the browser reads Lichess's stream).

**Not checked against Lichess itself** (they need a live account; left for the owner): `following` on a profile read with a token, follow and unfollow, the following list. Built against the spec and the fake Lichess; the public reads are recorded from Lichess (`pnpm lichess:record players`).

## 0272: Chaal's watch: the first paint from our server, what's live read by the browser from Lichess, one PGN stream per round

**What** (Task 82, 2026-11-10; `src/features/chaal/watch/`, `src/server/chaal/watch/service.ts`, `src/functions/chaal/watch.ts`, `/app/chaal/watch`, `/app/chaal/watch/$channel`, `/app/chaal/broadcasts`, `/app/chaal/broadcasts/$id`, spectating on `/app/chaal/game/$id`, `ch_settings.watch` (migration `0046_chaal_watch`), the fake Lichess's `e2e/harness/lichess-watch.ts`):
- **The TV** (`/watch`, indexable): Lichess's standard channels (top rated, bullet, blitz, rapid, classical, UltraBullet, bots, the Lichess AI; never the variants') as a grid of diagrams. The server reads `/api/tv/channels` and then **one** `POST /api/games/export/_ids?moves=false&lastFen=true` for all their games (each game's players and last position, a few seconds behind), both cached 5 s, and draws the grid. Then each card reads its channel's feed (`/api/tv/{channel}/feed`) **from the browser**, only while the card is on screen and the tab is shown. `/watch/$channel` (noindex) is one channel on the big board with both clocks, live from the same feed, moving on by itself when Lichess does; "Follow this game" opens the game's page. A channel Chaal doesn't show is its 404.
- **Spectating** (`/game/$id`): a game still being played that isn't the viewer's own is followed live instead of being said: the first paint is the replay's export (Task 81), then the browser reads `/api/stream/game/{id}` (the description, every position so far, then each new one, three moves behind as Lichess shows spectators, and the description again at the end). Restated positions are checked against the moves already shown (`cursor`), so the export being a few moves ahead takes nothing back; a different line wins from where it differs; a position that doesn't follow starts again from it. Stepping back keeps the board there while moves come in. When the game ends the result shows and the page asks for the replay until the export has the ending.
- **Broadcasts** (`/broadcasts`, indexable): Lichess's top list (`/api/broadcast/top`: live now, coming up, the past a page at a time), the official ones (`?view=official`, `/api/broadcast?nb=20`, ndjson) and a search (`?q=`, `/api/broadcast/search`), each cached five minutes. `/broadcasts/$id` (noindex) is a tournament (`/api/broadcast/{id}`), its rounds as tabs (`?round=`, else Lichess's `defaultRoundId`), a round's boards as diagrams (`/api/broadcast/-/-/{round}`) and one board followed (`?board=`: the big board, the clocks and Lichess's evals from the PGN's `[%clk]` and `[%eval]`, the moves, the result, Analyse, the PGN, lichess.org), the board's PGN from `/api/study/{round}/{board}.pgn` for the first paint. While a round isn't finished the browser reads its PGN stream (`/api/stream/broadcast/round/{id}.pgn`): every board's PGN, then a board's whole PGN each time it moves. **One stream feeds both** the grid and the followed board; a board the round didn't have is added from its tags. A round is cached 20 s while it's played and five minutes after; a tournament a minute while a round is played; a board's PGN 20 s while its result is `*`.
- **Live streamers** beside the TV (`/api/streamer/live`, a minute): name, title, the stream's title as text, the service and language, linking out (`nofollow ugc noopener`, new tab).
- **The browser's side:** the status carries `live`, LICHESS_API_BASE without its slash (lichess.org in production), and Chaal's pages add its origin to `connect-src`. `usePublicStream` keeps a stream open through `keepStreaming` (Task 77) with two new reader options: `split` and `parse` (a PGN stream gives whole games, split at the two empty lines Lichess ends each with) and a five-minute silence (ten for a round), since Lichess's public streams send **no keepalives** (a TV game went 20 s without a line when measured). A closed round stream (`closed`, new) reads the round again.
- **The admin:** `ch_settings.watch` (`{ channels, streamers }`, read through `readWatchLimits`: at least one channel, in the grid's order; the streamers' list on or off) in a Watch section of /admin/chaal/settings, audited; the `watch` switch refuses every watch function (spectating falls back to "still being played").
- **The frame:** Watch is the fourth section (the contract's top bar: Play, Puzzles, Analysis, Watch), current on the broadcasts' pages too (`also`); the palette has Watch and Broadcasts.
- **The client** sends `accept-language: en` and gains `pgn(request, maxBytes)` (a board's PGN, 500 kB at most).

**Why:**
- **The first paint from our server, the rest from the browser** (PLAN 13.5, "Public live data"): server-rendered pages (golden rule 1) read through the cache, one call for many viewers; live data from lichess.org directly means viewers don't share our server's IP limits or hold a function open, and every public stream answers `access-control-allow-origin: *` (decision 0257).
- **One export for the TV's positions:** the channels answer names games, not positions; eight feeds opened by the server, or eight exports, would be eight calls on the public lane every 5 s. The export by ids is one, and the feeds correct it within a second.
- **Feeds only on screen:** a phone shows one or two channels; opening eight streams per viewer (Lichess allows at most eight game streams per IP) for boards nobody sees would be rude. A hidden tab closes them; each feed restates its game when it opens again.
- **One PGN stream per round:** Lichess says it's "the best way to get updates about an ongoing round"; one stream keeps every board and the followed one current without polling.
- **`accept-language: en`:** Lichess names a broadcast's rounds in the language it's asked in (a recording without the header came back in Russian); one cached answer serves both of Chaal's languages, and a round's name is the broadcaster's text anyway.
- **Spectating from the replay's export, then the stream:** the page renders on the server with the moves so far, and the stream's restatement is checked rather than trusted to start over, so nothing flickers back.
- **A silence of minutes:** the event stream's 20 s (Task 77) would drop a quiet TV feed every 20 s; a dropped feed restates its state anyway.

**Alternatives considered:**
- **Live data through our stream routes:** what Task 77 does for streams that need a token; for public ones it would hold a function per viewer and share one IP's limits. Kept only as the plan's fallback if CORS ever changed.
- **One feed for the whole grid** (`/api/tv/feed`, the featured game): the grid would show one live board and seven still ones.
- **Polling the round's JSON:** every few seconds per viewer, against "no polling" in Lichess's own words; the stream is cheaper and quicker.
- **The round's whole PGN export for the followed board's first paint:** a big open's round is over a megabyte; one chapter's PGN is a few kilobytes.
- **Our own round names in Nepali:** they're the broadcaster's names, often not "Round N".

**Not checked against Lichess itself:** a round's PGN stream while a round is played (none was when recorded; built against the spec and the fake, which plays the recorded tournament's first round live), and whether Lichess closes it when a round ends. The TV feed, a game's stream and the broadcasts' answers were read from Lichess while building it.

## 0273: Chaal's community: public reads through the cache, the player's own place read with their token, joining and saving behind the admin's controls

**What** (Task 83, 2026-11-10; `src/features/chaal/events/`, `teams/`, `studies/`, `community/`, `src/server/chaal/events/`, `teams/`, `studies/`, `viewer.ts`, `src/functions/chaal/{tournaments,tournament-entry,teams,team-membership,studies,my-studies}.ts`, `/app/chaal/tournaments`, `/tournaments/$id`, `/teams`, `/teams/$id`, `/studies`, `/studies/$id`, "Save to study" on the analysis board, `ch_settings.community` (migration `0047_chaal_community`), the fake Lichess's `e2e/harness/lichess-community.ts`):
- **Arenas** (`/tournaments`, indexable): Lichess's list (`/api/tournament`, a minute), standard chess only, coming up (the default), being played (`?view=started`), finished (`?view=finished`). `/tournaments/$id` (noindex) is an arena (`/api/tournament/{id}?page=`): what it is and when, the organiser's words as text, its conditions with Lichess's verdicts, the top game while it's played (a diagram that opens the game page, which follows it live: Task 82), the podium and numbers once it's over, and the standings ten a page (`?page=`, Lichess's own paging). Cached ten seconds while it's played, a minute before, ten minutes after; read again every 10 s while the page is open and it's played.
- **Swiss** (`/tournaments/$id?kind=swiss`): reached through teams (Lichess lists Swiss tournaments by team only). `/api/swiss/{id}` and its first hundred results (`/api/swiss/{id}/results?nb=100`), cached as an arena.
- **Teams** (`/teams`, noindex): popular ones (`/api/team/all`, ten minutes) and a search (`/api/team/search`, a minute), twenty pages at most; "My teams" (`/api/team/of/{username}`, which Lichess answers only with a token). `/teams/$id` (noindex): the team's words as text, its leaders, its newest thirty members (`/api/team/{id}/users`, read only that far), its arenas and Swiss tournaments (ten of each), joining (a message for a closed team's leaders, a password for a private one) and leaving.
- **Studies** (`/studies`, noindex): an account's public studies (`?by=`, else the account the admin chose: Lichess's own), the player's own with private ones (`?view=mine`), and opening any study by its address. `/studies/$id` (noindex): the chapters and the one shown (`?chapter=`) in a viewer: the board with the author's arrows and circles, the moves with variations and comments (`MoveList`'s tree), the keys as on every board, "Analyse" (the line to the node shown), the PGN. The server reads the study's PGN **once** (`/api/study/{id}.pgn`, four megabytes at most, five minutes), splits it into chapters by their `[Event` tags (`studies/chapters.ts`: `ChapterURL` names each) and sends a page the list and the one chapter shown.
- **"Save to study"** (the analysis board's menu): the board's PGN as a new chapter of one of the player's studies (`POST /api/study/{id}/import-pgn`, `study:write`); a toast opens it.
- **The viewer** (`server/chaal/viewer.ts`, shared with players): where the viewer stands in an arena (`me`), whether they're in a team (`joined`, `requested`) and a private study are read **with their token when it may be used** (connected, not revoked, the area on, its scopes granted, not in maintenance), never cached (a study's own read is cached a minute under `owner`), and fall back to the public read when it can't; never an error of its own. Players' `usable` moved there as `canUse`.
- **The client's `lines(request, schema, max)`:** reads the first `max` lines of an ndjson answer and leaves the rest (a team of 750,000 members, an account's 459 studies).
- **The admin:** the `tournaments`, `teams` and `studies` switches (Task 71) turn an area off whole and the pages say so; `ch_settings.community` (`{ joinTournaments, joinTeams, saveToStudy, studiesBy }`, read through `readCommunityLimits`) keeps the pages and stops what changes a player's Lichess account, and chooses whose studies open the page; a Community section of /admin/chaal/settings, audited.
- **The frame:** Tournaments, Teams and Studies under More and in the palette; the three pages share a heading with the areas as tabs.

**Why:**
- **The same rule as Task 81 for personal reads:** what only a player's token can see is theirs alone, so it's never in the shared cache; a refused token is the public page, not an error page.
- **Swiss through teams:** Lichess has no list of Swiss tournaments but a team's (PLAN 13.4); the team page is where players find them.
- **A study read once and split:** a chapter's page needs the chapters' list too; one PGN read gives both, and a page carries only the chapter shown (a study can be megabytes).
- **The admin's controls beside the switches:** turning tournaments off hides Lichess's arenas from visitors too; an admin who only wants nobody joining from here (a club's rules, a cheating wave) keeps the pages.
- **Lichess's studies as the default:** Lichess has no list of public studies in its API; its own account's studies are public, curated and in many languages, and the admin can name another account. The curated list is Task 84's.
- **Standard chess only in the arenas' list:** Chaal's boards don't play variants (as the TV's channels, 0272).

**Alternatives considered:**
- **A whole-study page's PGN in the HTML:** the Olympiad puzzle pack recorded is 112 kB in 64 chapters; one chapter is a few kB.
- **Reading a Swiss tournament's whole results to find the viewer:** big ones have thousands of players; the first hundred, and "unknown" past them, is enough to offer Join or Withdraw (Lichess refuses a second join harmlessly).
- **Creating studies and tournaments here:** Lichess makes studies on its own site only (no API), and creating tournaments is out of Part 7's scope.

**Not checked against Lichess itself** (left for the owner): an arena's `me` in the answer to a token (the website's JSON has it; the API's builder is the same), joining and withdrawing, joining a team and asking to, saving to a study, and whether Lichess's Board API plays a joined arena's faster games (bullet and blitz pairings may need lichess.org). Built against the API's spec and the fake; the lists, an arena of each state, a Swiss tournament, a team and a study were read from Lichess while building it.

## 0274: Chaal's admin II: the overview from a daily rollup, curation as one page, the home in the admin's order

**What** (Task 84, 2026-11-10; `src/server/chaal/daily.ts`, `src/server/chaal/admin/{overview,curation}.ts`, `src/server/chaal/home.ts`, `src/features/chaal/home/curation.ts`, `src/features/chaal/admin/{overview,curation}/`, `src/functions/chaal-admin/{overview,curation}.ts`, `src/functions/chaal/home.ts`, `/admin/chaal`, `/admin/chaal/curation`, migration `0048_chaal_curation`):
- **The rollup:** the daily job (`cron.ts`) first rolls `ch_activity` per UTC day into `ch_daily_stat` (players as distinct users, connections, games by mode as one `jsonb`, puzzles played, analyses) with the day's solved puzzles from `ch_puzzle_attempt`, from the last stored day again (a missed run fills in, a second run replaces the day), then prunes the activity (90 days) and the call counts (30). The rollup is kept.
- **The overview** `/admin/chaal` (`?range=today|7d|30d`, `chaal:read`; it was a redirect to the settings): Lichess connections in use, active players over 7 and 30 days, the range's games, puzzles solved (of played), analyses and new connections, players a day (a line) and games a day online and local (stacked bars) over 30 days, games by mode as meters, and the API's last 24 hours from the health page's figures with a link there.
- **Curation** `/admin/chaal/curation` (`?tab=`): a tab per featured section (broadcasts, tournaments as arena or Swiss, studies, puzzle themes) and a Home tab. An item is `ch_featured`: Lichess's id (read out of the address the admin pastes; a theme from Chaal's list), an en/ne title (empty Nepali shows the English), dates in Kathmandu as Parda's billboard (0242), its place in its section. Added and changed in a dialog, dragged into order and saved as a whole section, removed after a confirm; versioned, refused twice, audited (four actions, target `chaal-featured`), the controls cleared.
- **The home** reads `getChaalHome` (public, `withChaalPublic`) through the controls' 5 s cache (`controls.curation`): the sections under the hero in `ch_home_section`'s order with their switches (no rows: the default order; a section added in code joins at the end), each featured section's items showing today (six at most), and the announcement (`ch_settings.announcement`, its own audited write). A featured section with nothing showing, or the announcement without English, isn't drawn.

**Why:**
- **Players over 7 and 30 days from the activity itself:** a sum of daily distinct counts counts a player once a day; the activity is kept 90 days, so the windows the page shows are always there. The rollup holds what outlives the prune.
- **Today live, the rest stored:** as Parda's (0242), so the page is right between runs.
- **The announcement in `ch_settings`, not a section row:** it's one value, read with the settings the home already has; its own write never makes the settings form stale (as maintenance, 0268).
- **Titles typed, not read from Lichess:** the home then needs no Lichess call to draw its sections, and a broadcast's or study's name is often long or English only; the admin writes what the home should say in both languages.
- **One curation page with tabs, dialogs for items:** the entry was 294.0 of 295 kB; Parda's three routes per list (0242) would have cost about 1 kB. The dialog is the blocks' pattern (0268).

**Alternatives considered:**
- **Checking an id against Lichess on save:** a call per save for what the link itself shows at once; a wrong id opens Chaal's own not-found message.
- **A section's items in `ch_home_section`:** featured items have their own dates and order; the sections are only order and switches.

**Not checked:** the `dataviz` validator was not run; the charts use the shared kit's Graphite palette (`--chart-1…5`), validated for Parda's overview (0242).

## 0275: Part 7 reviewed: typed moves on every board, and what the template matrix found

*Task 85.*

- **The security review** covered `72fac89..HEAD` (Tasks 71–84), high-confidence exploitable findings only. An agent couldn't run it here (auto mode can't check an Agent call that a plugin's hook rewrites), so it was done in the main session with the same brief. **No findings.** Found sound:
  - the OAuth routes: state and PKCE in a sealed HttpOnly cookie spent on the callback, the state bound to the session's user, `safeReturnPath` (no `//`, `\`, `://` or `..`);
  - the stream routes: a session first, game ids by regex, the POSTed ones same-origin (`Sec-Fetch-Site`, else `Origin`) with a 2 KB body;
  - the cron route's constant-time bearer check (404 without `CRON_SECRET`);
  - every Lichess path built from input: ids, usernames, slugs and UCI checked by regex in `z.strictObject` inputs;
  - links from Lichess data: someone else's web address passes only as http(s) (`webAddress`), everything else is built from a checked id; no `dangerouslySetInnerHTML` in Chaal (the announcement and featured titles render as text);
  - owner scoping of analyses and local games (an upsert can't take over someone else's id);
  - tokens: sealed in `ch_connection`, never selected for the admin's lists or sent to the browser.
- **The accessibility pass** is kept as e2e flows ("Chaal by keyboard only"): a whole game to mate over the board, a puzzle, and an analysis with the engine, reaching every control with Tab and playing on the grid with the arrows and Enter.
  - **It found typed moves only on the analysis board.** PLAN 13.5 asks for a move input beside the board; local games, a game on Lichess and the puzzle trainer had none. Each now has `MoveInput` under its controls, from `sm` up as on the analysis board (a phone's board is its input), enabled only when the side to move is the player's (a puzzle: while it waits for a move).
  - **NVDA wasn't run:** a screen reader needs the owner at the machine. The board's spoken moves and its live region are as Task 74 left them (0261).
- **The template matrix** (CI's template job by hand, in scratch clones of the working tree with CI's env: all layers, each `--keep-…`, and every layer kept) failed in five rows at first:
  - **Stripping Chaal left `tests/server/chaal-curation.test.ts`** (Task 84's), failing the stripped project's typecheck. It's now in strip-demo's `chaal` list, and the guide's "Adding to Chaal" says a file outside Chaal's folders goes there.
  - **`src/components/navigation/segment-nav.tsx`** (Task 79's, core) is used only by Parda and Chaal, so knip called it unused once both went. It's now in strip-demo's `SHARED` list for `parda` and `chaal`.
- **Flaky checks fixed:**
  - three community flows clicked before the page hydrated (the full run's one flaky test); with an event stream open, `networkidle` never comes, so they wait for the stream's request, which only the hydrated page makes;
  - `message-usage.test.ts` built a regular expression per message and ran each over all the source: 15.6 s against a 15 s limit with Part 7's messages. It now collects `m.<key>` once (under a second);
  - the "Arena being played" story asserted the connected player's join form with no session, so the connection was never asked for; it now has `sampleUser`.
- **The finish review** (the `impeccable-finish-reviewer` agent, against the contract, the comps and 84 screenshots of the production build): "fix", eight items. It kept the plate exactly as it is (the hatching, the double frame, vermilion rings only, coordinates outside, Mukta's clocks, the ink-black dark theme with dimmed paper boards, the Watch grid of plates). The phone's game and analysis pages match the comps: board, clocks and step buttons without a scroll.
  - **Fixed:**
    - **Study comments showed raw `[%anno …]`:** `readComment` now drops any `[%…]` command it doesn't read (a test with `[%anno]` and `[%emt]`).
    - **The home said play and puzzles were "on their way"** (since Task 73): a true intro in both languages, and the "come next" line is gone.
    - **The tournament page's uppercase status above its name** (an eyebrow) is now the first item of the meta line; the streak's flame, a player's title (also on a team's page) and a failed condition's cross were vermilion, which is the annotator's alone: ink, and the danger colour for the cross.
    - **Digits:** a tournament's stats were in Devanagari beside Latin standings. Chess figures (clocks, ratings, ranks, scores and the stats beside them) are Latin in both languages, as the notation is; counts in sentences stay `formatNumber`'s (the guide's pitfall).
    - **Empty cells:** a phone's last row of the play hub's choices left a cell of the ink behind (it read as chosen in dark), and the player's ratings grid a hairline-grey one. The last choice spans its row's rest; the ratings draw their hairlines on the cells.
    - **A player's game thumbnails** (72–80 px) crushed their coordinates: `coordinates={false}`.
  - **Left for the owner** (redesigns, not wrap-up fixes):
    - **The desktop game page:** the board (about 630 px) with the strips above and below is the phone's layout made larger; the comp puts the strips and clocks in the right column and the board at the viewport's height, with a dense three-column move list.
    - **Labelled game actions** (Takeback, Offer draw, Resign) as in the comp, instead of icons beside the step buttons; on a phone they have to fit that row, so it goes with the layout above.
    - **The home as the comp has it:** a grid of paces to play, the daily puzzle's plate and a TV row, in place of the hero and the five "Start here" cards (the contract says no cards; the design record lists them as a departure).
    - **The play hub:** one tap to start with remembered choices, the options behind a disclosure (at 1280, Start is below the fold).
    - **The puzzle page:** the comp's status line above the board (side to move, rating, theme), the annotated move strip and Hint / Solution / Next under it.
    - **Smaller:** one outlined and one filled button style across Chaal (three are mixed), the phone puzzle's frame closer to the right edge than the left (the coordinates take the left), and the annotator's marks, which no default page shows.
  - **The design record** is `docs/design/chaal.md` (the `impeccable-documenter` agent, from the shipped code), stripped with the layer. Its "Departures" list where the build differs from the contract (the home's cards among them).

**Why:** PLAN Task 85.

**Alternatives considered:** a test that every `tests/**/chaal-*` file is in strip-demo's list. The matrix catches it, and the list lives in the script, not in a module a test can import.

## 0276: Part 7 measured (Task 85)

Measured on the owner's Windows machine (Node 24.11, 12 threads, 11.7 GB), 2026-11-10, on the e2e harness's production build.

- **Lighthouse 13.6, mobile, simulated throttling,** behind a local HTTP/2 proxy with brotli (as Vercel serves pages; 0245), three runs each:
  - `/app/chaal`: 98, 99, 98; `/app/chaal/puzzles`: 99, 97, 97. **The plan's ≥ 95 is met.**
  - Accessibility, best practices and SEO 100 on both; LCP and FCP 1.1 s, TBT 130–200 ms, CLS 0.
- **Every page's JavaScript:** 294.6 kB gzip of the 295 kB budget (284.4 after Task 72). Not trimmed: Chaal's share of the entry is its route definitions and search contracts in the main chunk (0151), about 0.3 kB a route; nothing else of Chaal's loads on every page. Part 8's first routes will need room. Chaal's pages add on top (`node scripts/check-bundle.ts --routes=chaal`, new here):
  - the analysis board 109.6 kB, a game 104.1, a local game 84.0, puzzles 80.6, play 77.8, a broadcast 75.2, a study 60.1, a TV channel 58.2, settings 48.4, a player 46.5, a tournament 41.7, a team 34.7, the home 28.5, the lists 10.6–29.0, about 4.8;
  - the layout adds 73.1 kB;
  - the admin's heaviest are curation (213.2 kB, the dnd-kit lists and the dialog) and settings (173.7).
- **The engine** (Stockfish 19 lite, single-threaded, in its worker under the CSP; desktop Chrome): ready (`uci` to `readyok`, the .wasm from the local server) in 138 ms. To depth 12 / 16 / 18 from a fresh `ucinewgame` with 16 MB of hash:
  - the starting position: 32 / 180 / 270 ms;
  - a Queen's Gambit middlegame: 61 / 677 / 1,603 ms;
  - a rook ending: 41 / 147 / 459 ms;
  - 0.46–1.23 million nodes a second. A mid-range phone is still to measure (0263: CDP throttling doesn't slow workers).
- **`pnpm test:e2e`,** the full suite: 3,443 passed and 1 flaky in 65.7 min (2 workers). The flaky one was Chaal's team flow (0275). After the fixes, Chaal's flows passed 63 of 63 (the keyboard flows included) and the review of its game, local and puzzle pages 108 of 108.
- **The rest:** `pnpm test` 190 files and 2,210 tests, run with `--maxWorkers=4`: the default ran this machine out of memory twice with nothing else open. Storybook 140 files, 693 of 694: a core primitive's menu ("UI/Primitives", Overlays) wasn't visible yet under load and passes alone. After the finish review's fixes, Chaal's flows 63 of 63, the review of the changed pages 252 of 252 and Chaal's stories 142 of 142.
- **Template matrix:** see 0275.
