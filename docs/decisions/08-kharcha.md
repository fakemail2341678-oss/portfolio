# Decisions 0277–0292: Part 8: Kharcha (Tasks 86–97)

Part of the record of decisions; the index of every file is [README.md](README.md).

## 0277: Kharcha is a layer of its own, and people, not users, are who money is owed to

**What** (Part 8, Task 86): Kharcha, the expense tracker and bill splitter, is a removable layer `kharcha` at `/app/kharcha` (tables `kh_*`, `src/{features,server,functions}/kharcha`, `src/middleware/kharcha.ts`, `--keep-kharcha`), built like Taskline (0208) and importing nothing from the other layers. Its identity is `kh_person`: a user (`user_id`, unique, set null when the account goes) or a contact somebody added (a name, perhaps an address). Expenses, shares, payments, members, friends and history all point at people.
- **One person per address** (`email` unique, lowercase): two users who add the same friend share them, and the friend's verified account takes that person over on first use (`ensurePerson`). A contact with a name only is private to its creator. An unverified account or a guest never claims an address.
- **`mergePerson(tx, from, to)`** turns two people into one in one transaction: payers and shares add up where both were on an expense (its split then becomes the exact shares it gave), a debt or a payment between the two is gone, memberships keep the owner's role and the earlier joining, and the person who stays keeps their own nicknames, account and address. It serves the guest claim now, and adding an address to a contact and joining in Task 90. Its test checks every column that points at `kh_person`, read from the database's catalogue, so a new table can't be forgotten.
- **Access** (`src/server/kharcha/access.ts`): resolvers run first in every service. Not theirs to see: NOT_FOUND. Theirs to see but not change: FORBIDDEN with a reason. A personal or shared expense is everything to the people on it; a group's expenses and payments are everything to its current members (removing and archiving are the owner's); a former member reads what was there when they left (`left_at` and `created_at` both from the database's clock) and changes nothing. Admins see counts only (0186): `kharcha:read` opens no one's data.
- **Leaving needs a zero balance,** and so does removing. A change to an old expense or payment that would leave a former member owing or owed is refused (add them back first).
- **Guests** started in Kharcha get sample data scoped to it (`guest_scope`, 0236): three months of spending, three placeholder friends, two groups, one payment, in their language. Their Kharcha is a closed world: names only, no invites. The claim is `mergePerson`. Because people can be on other people's expenses, nothing cascades from the user: an expired guest's rows go through `GuestData.forget` (new, optional) before the guest is deleted, and an account's go through `forgetUser` in Better Auth's `beforeDelete`. What was theirs alone goes; what they shared stays under their name without the account, so the others' balances don't move.

**Why:** a balance with a friend has to exist before the friend has an account, and must not change when one side's account goes. Users as the identity would need a placeholder user per contact, or two kinds of foreign key everywhere. Taskline's members (0203) solved the same problem inside a workspace; people solve it across the whole app.

**Alternatives considered:**
- **Users as the identity, with "pending" users for contacts:** Better Auth would own rows that can't sign in, and every count of users would need a filter.
- **A person per (creator, contact):** two friends adding the same address would see different balances with them, and the friend joining would have to merge many people at once.
- **Deleting shared expenses with the account:** the others' balances would change under them. Keeping the person without the account keeps the history true.
- **Cascading Kharcha's rows from `user_id`:** would delete the person other people's expenses point at.

## 0278: Kharcha's money: integer minor units per currency, exact splits, and a ledger every balance sums

**What** (Task 86): the money core in `src/features/kharcha/money/` is pure, isomorphic and imports nothing at run time (the seed script loads it with Node as it is).
- **Amounts** are integer minor units of their own currency. `minorDigits` reads a currency's digits from Intl (JPY 0, NPR 2, KWD 3), in the new core module `src/lib/i18n/currency.ts` (`CURRENCIES`, `toMinor`, `toMajor`, `formatMoney`, and `money(code)`, a Zod helper that refuses more decimals than the currency has). `NE_CURRENCY_SYMBOLS` covers every offered currency CLDR `ne` has a symbol for, checked against Node's full ICU.
- **Splits** (`split.ts`): equal, exact, percent (basis points), shares (weights), adjustment, itemized (lines shared equally by who had them, the service charge and VAT spread in proportion; presets 10% and 13% on top), full. Every method gives shares that add up to the amount: the floor of each part, then the units left to the largest remainders, ties to whoever was entered first. Products go through BigInt, so 99,999,999,999 paisa × 9,999 is exact. Everyone a split names keeps a share, even of zero, so an expense's people are its payers and its shares.
- **The ledger** (`kh_ledger`, written only by `writeLedger`): an expense's debts come from each person's net (paid minus owed), debtors matched to creditors in entry order (exact in integers; with one payer simply "each owes the payer"). A refund runs the other way. A payment from X to Y writes "Y owes X". Rows are rewritten on every edit, go to the trash with their source and come back with it. Balances are sums per pair, per group and overall, per currency; nothing is converted. A payment in another currency notes what changed hands and the rate as typed (`numeric`, text in TypeScript), and settles the debt in the debt's own currency.
- **Simplify** suggests, per currency, the largest debtor paying the largest creditor until everyone is settled: at most n − 1 payments. Records never change.
- **Tests:** unit tests per method, and property tests over 2,000 random expenses (a seeded generator, no new dependency): shares and payers add up, debts equal each person's net, the same input gives the same output, the nets of any mix of expenses and payments sum to zero, and simplify's payments settle them. `expectLedgerConsistent` (tests/server/kharcha-helpers.ts) checks the stored ledger against the money core after every kind of change the services make.

**Why:** shared money has to add up to the paisa for everyone who looks at it, on any screen, after any order of edits. Integers and one deterministic rounding make every client and the server agree; a ledger of debts makes a balance a sum, so no page recomputes splits.

**Alternatives considered:**
- **Balances as stored running totals:** fast to read, but every edit, delete and restore would have to adjust them exactly, and a bug would stay forever. The ledger is rewritten from its source, so a fix heals it.
- **Decimals (`numeric`) for amounts:** exact too, but JSON and JavaScript turn them into floats or strings at every boundary.
- **Converting to a home currency:** needs a rate feed (out of scope, PLAN 14.2) and makes a balance change when nobody did anything.
- **fast-check for the property tests:** a dependency for one file; a 15-line seeded generator replays a failure just as well.

## 0279: The entry budget rises to 300 kB for Kharcha's routes, and Sentry's release snippet isn't counted

**What** (Task 86): `ENTRY_BUDGET_KB` goes from 295 to 300 kB. Part 7 left the entry at 294.6 kB (0276); Kharcha's permissions, audit labels and the wider `NE_CURRENCY_SYMBOLS` took it to 295.0. `scripts/check-bundle.ts` also leaves out the release snippet Sentry's build plugin puts at the top of every chunk: a local `.env` with `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT` turns the plugin on, and the same build then read 309.9 kB (about 0.2 kB gzip on each of the entry's 70 chunks).

**Why:** PLAN 14.4 counts about 16 route files for Kharcha (about 0.3 kB each in every page, 0151), less Expenses' 3 in Task 95: about 4 kB. Raising the budget mid-part and trimming at the wrap-up (Task 97) is how Parts 6 and 7 did it (0235, 0240, 0260, 0270). The snippet isn't the app's code and only some builds have it; the budget measures the app.

**Alternatives considered:**
- **Splitting route definitions out of the entry now:** the lasting fix, but it touches every layer's routes; it belongs to a wrap-up's trim, not to a task with no pages.
- **Building without the Sentry variables for the check:** works, but anyone with such a `.env` would see a false failure first.

## 0280: Local gates narrow to what changed: an incremental typecheck, `STORIES_ONLY`, and no docgen

**What:** the owner asked (2026-11-12) for every local test gate to run only on what a task touched, never skipped, with the full suites at a Part's last task; CI still runs everything on every PR.
- `pnpm typecheck` passes `--incremental --tsBuildInfoFile node_modules/.cache/tsc/tsbuildinfo`: a repeat run rechecks only changed files and what depends on them (82 s, then 41 s). CI starts without the file, so it checks everything.
- `STORIES_ONLY` (comma-separated folders or story files, relative to the repository root) replaces `.storybook/main.ts`'s `stories` glob. `build-storybook` and the story tests (`@storybook/addon-vitest` reads the same list) then cover only those. Unset, every story.
- `typescript: { reactDocgen: false }` in `.storybook/main.ts`. A build narrowed to the 11 form stories took 1,055 s, and Rolldown's timings put 1,048 s of it in `storybook:react-docgen-plugin` (2,859 transforms). Without docgen that build takes 9 s, and the full build (70 story files) 21 s; Task 86 had it at over 10 minutes.

**Why:** docgen only infers the Controls panel's props. No story uses autodocs or `argTypes`, and no addon here reads them; the story tests (play functions, axe) don't use them either. Narrowing alone saved nothing while docgen's cost didn't depend on the stories. The env var isn't `STORYBOOK_`-prefixed: Storybook copies those variables into the preview bundle.

**Alternatives considered:**
- **Docgen through `react-docgen-typescript`:** Storybook documents it as slower than `react-docgen`, for a panel nobody reads.
- **Babel's include and exclude from `vite.config.ts` (0155) in Storybook's config too:** tried first; Babel ran 3.8 s, not the cost.
- **A wrapper script taking paths as arguments:** an env var needs no new file and works for `build-storybook` and `vitest` alike.
- **Narrowing knip, the build, `i18n:check` or the bundle check:** each reads the whole project or the whole build by nature.

## 0281: Kharcha's look is "Bahi Khata": a red cloth-bound ledger, on Graphite's tokens

**What:** Kharcha's design system (Task 87), picked by the owner on 2026-11-12 from impeccable's direction round, then approved as comps of Home, a thread with the expense panel open and the split editor, at 390 and 1280, light and dark.
- **The world:** every friend and every group is a page in the bahi khata, the red cloth-bound ledger every Nepali shop keeps. Red bookcloth holds the rail, the phone's top bar and the one primary action, edged with a line of yellow binding thread; pages are ruled, dated left of a red margin rule; a total is ruled twice; a payment's amount is struck through in red ink.
- **Colour jobs:** owed is a ledger green and owe a burnt ochre, so the brand's red never means debt. Money always carries its direction in words and an arrow beside the colour, and a problem is hatched.
- **Where it lives:** `src/styles/kharcha.css`, scoped to `html[data-section="kharcha"]`, redefining Graphite's tokens (as Parda's and Chaal's looks do) so shadcn components follow; `--radius` is 0.375rem whatever the visitor picked. Laila 700 sets display type in both scripts, with metric overrides and fallbacks measured in Chrome.
- **The kit** (`src/features/kharcha/kit`): `Money`, `BalancePill`, `PersonAvatar`, `CategoryIcon`, `FixBadge`, `ExpenseCard`, `PaymentCard`, `LedgerPage`/`LedgerLine`/`SystemLine`, `KharchaEmpty`, `KharchaWordmark`/`KharchaMark`. `CATEGORY_ICONS` and `FIX_KINDS` join `types.ts`, and `KHARCHA_COLORS` get their values (`--kh-c-<name>`, white initials at 4.5:1).
- **Tests:** `tests/unit/kharcha-tokens.test.ts` (27 text pairs at 4.5:1 in both themes, marks at 3:1, people's colours, red never for money, the motion rule, the preloads); the "Kharcha/Kit" stories in en/light and ne/dark with axe.

**Why:**
- **The world:** the dice assigned the tea shop's udharo slate; the owner chose the pick, the bahi khata, over it and over a dark "seamed console" challenger. It's the money object every Nepali already reads, and its parts do product jobs: the margin holds dates, the double rule marks a total, the strike marks a payment.
- **Red never for debt:** a red primary button beside red debts would make "Settle up" read as an error. Green and ochre also differ in lightness, for colour-blind readers, and the words carry the meaning anyway.
- **No new accent preset** (the plan offered one): Graphite's `ACCENTS` are the admin's choice; a section look that outranks them, as Chaal's does, keeps Kharcha the same for everyone and keeps the presets untouched.
- **Laila:** a Devanagari-first face from a Nepal-and-India foundry with a Latin companion, the ledger's lettered serif feel without a costume, at 18.9 kB Latin and 92.5 kB Devanagari.

**Alternatives considered:**
- **The udharo slate (the roll):** a chalk-dark world, strong in dark and weak in light; chalk risks a handwriting costume.
- **The seamed console (a challenger):** clear, but Kharcha would look like the admin area, with nothing Nepali in it.
- **The category standard** (white cards, round avatars, a green Settle up): the owner didn't take it.
- **Studying New Expensify's help pages for the UX notes:** the owner said to design our own with Expensify only as a reference, so the notes in the contract list what 14.5 takes and what we never take.

## 0282: Kharcha's section, shell and Home: a red rail, an onboarding card, and Home from what exists

**What:** Task 88 gives Kharcha its pages.
- **The section:** `/_kharcha` (pathless) puts `data-section="kharcha"` on `<html>` from `KHARCHA_BRAND` (bookcloth red as the browser's colour), preloads `kharchaFontPreloads`, and is noindex except the landing (`seo()`, `SoftwareApplication`, `KHARCHA_SITEMAP`). Its manifest is a Nitro route (`/app/kharcha/manifest.webmanifest`, one per locale); its icons (`public/kharcha/`) are ख from Laila 700 on the cloth with the thread under it: the glyph's outline was read from the font file into `icon.svg` as a path (no font at run time), and the PNGs rendered from it with Playwright.
- **The shell** (`src/features/kharcha/shell`): on a laptop a 64px red rail (the mark, Home, Search, the caller's plate at the foot); on a phone a red top bar, bottom tabs and a floating +. Around the page: the guest banner, `ConfirmProvider`, the palette (⌘K), the shortcuts (`?`) and the + menu's dialogs. The rail and tabs list only pages that exist (Home now), per 14.3.
- **Freshness:** the shell polls `getKharchaRev` every 15 s while visible and on focus; when it moves, every query under `kharchaKeys.user` refetches.
- **Home:** to-dos (none yet: each kind arrives with its route), what the caller is owed and owes per currency (sums over people, ruled twice), this month's spending against last (the caller's share, refunds against it, per currency), and the last eight lines of activity they may see (`getKharchaHome`, `src/server/kharcha/home/service.ts`).
- **Onboarding:** a card at the top of Home until done: what they came for (`kh_profile.start`: `track` or `split`, migration `0050_kharcha_onboarding`), the home currency (one the admin offers) and the time zone (the device's suggested). Skip saves what is set, so it never returns either way (`completeKharchaOnboarding`).
- **The + menu** holds what exists: Add a friend and New group (Task 86's functions), each a small dialog. Add expense joins it in 89.
- **Core:** `currencyLabel(code)` ("NPR · Nepalese Rupee", Intl's names) in `src/lib/i18n/currency.ts`.

**Why:**
- **`start` is a column of its own:** the plan's `focus` is focus mode (only unread and unsettled threads, Task 92); overloading it would lose one or the other.
- **Onboarding is a card, not a dialog:** a modal opened on load takes the first tab stop from the skip link (the browser review fails it) and hides a usable page; a card renders on the server, so there is no shift, and the device's zone replaces the profile's after hydration while the field is untouched.
- **Recent is the caller's visible activity, folded:** an edit writes one row per field in one transaction (0278), so rows with the same kind, subject, actor and instant are one line. Visibility follows the access table: the caller's groups (a former member's up to leaving), the threads of two people they are in, and what they did alone.
- **The shell never swaps frames while signing out:** sign-out clears the session before leaving the page; a layout that fell back to the public frame remounted Home, whose queries then ran without a session, and the 401 sent the browser to `/login` (`sessionExpiryMiddleware`). `useKharchaUserId` also keeps the last id for the same moment.
- **Friend and group from the + menu now:** the functions exist and their results show in Recent; a + menu with nothing in it would be worse. Task 90 adds invites, members and the pages they open.
- **The gallery card shows the icon file:** Kharcha's tokens are scoped to its own pages, so the kit's `KharchaMark` would be uncoloured on `/apps`.

**Alternatives considered:**
- **Rendering the icon's ख as SVG text:** the favicon would draw it in whatever font the browser has.
- **Polling `rev` with websockets or SSE:** 0209 rules them out; one indexed read every 15 s per open page is cheap.

## 0283: Kharcha's expenses and receipts: private lists on each share, helpers without AI, receipts as attachments

**What:** Task 89 makes Kharcha a working personal tracker.
- **Private lists** (`kh_category`, `kh_tag`, `kh_method`, `kh_merchant_rule`, `src/server/kharcha/lists`): each person's own. A share carries its person's category (`kh_expense_share.category_id`), a payer their method (`kh_expense_payer.method_id`), and `kh_share_tag` a person's tags on their share. Rewriting an expense's payers and shares keeps each person's own part (`replaceParts`), and drops the tags of anyone no longer on it.
- **The built-ins** come from `kh_settings.categories` (defaults in `DEFAULT_CATEGORIES`, en and ne names) and `DEFAULT_METHODS`, made once per person (`kh_profile.lists_at`, claimed in one UPDATE) in the language of that first visit, as the guest's sample is. A renamed built-in keeps its `key`, which Task 90 uses to give a participant's share their own category of the same key.
- **Helpers without AI:** a new expense whose category, tags or method weren't sent takes the first matching merchant rule (`contains` or `equals`, compared by `merchantKey`: lower case, letters and digits), else the category the caller last gave that merchant. The dialog does the same as the merchant is typed, until the caller picks one; the server applies it too, so any caller (an import, Task 93) gets it.
- **Possible duplicates:** another of the caller's expenses, outside the trash, of the same kind, amount and currency, within a day, with a similar merchant (`similarMerchant`: equal, or one inside the other from three characters; the title stands in for a missing merchant). The candidates come from SQL, the similarity from the shared function. "Not a duplicate" is the caller's own flag on their share (`duplicate_ok`), and either side of a pair settles it.
- **Receipts** are core attachments (`entity_type` `kh_expense` or `kh_receipt_draft`), uploaded through Kharcha's own functions (the `kharcha` scope: images and PDFs, 10 MB, 60 an hour), since its guests hold no `attachments:upload` (as 0190). A draft (`kh_receipt_draft`) holds uploads until an expense is made from it: its files move to the expense in that transaction and the draft goes. Receipts per expense and drafts per person are quotas (smaller for guests).
- **History of private fields** (category, tags, method) is written only on an expense that is the caller's alone, as names: on a shared expense everyone on it reads its history, and the lists are private.
- **Spend** (`/spend`) is the expenses the caller has a share of, this month in their time zone by default, newest first (the one added last first within a day), on the URL list contract (`spendSearch`, defaults stripped from links); its rows show the caller's share, a refund as money back, and the total per currency over every page. A row's title is a link masked as `/e/$expenseId` (`?expense=` opens the panel), so a reload, a new tab or no JavaScript give the page.
- **e2e uploads** go to a stand-in for Cloudinary in the harness (`e2e/harness/cloudinary.ts`): the browser's signed direct upload (with CORS), the Admin API's read, destroy, and delivery URLs answered with a placeholder.

**Why:**
- A category is a personal word ("Food" for one, "Eating out" for another); keeping it on the share lets two people file one bill their own ways without either seeing the other's lists.
- Seeding in the visitor's language with a stored name (not a key looked up at render time) makes a built-in an ordinary row: renamed, archived or deleted like the caller's own, and unique by name in any case.
- Merchant rules and the last category are predictable and explainable; the owner ruled out AI (PLAN 14.2).
- Real uploads in e2e test the browser's half of the flow (the signed form, CORS, progress, confirm), which the server tests' fake `fetch` can't.

**Alternatives considered:**
- **Built-ins named by key at render time:** a language switch would rename them, but every list, picker, rule and uniqueness check would need two kinds of name.
- **Categories on the expense:** one person's choice would show to everyone on a shared expense.
- **Uploads disabled in e2e** and a receipt draft written by the harness: the browser's upload would go untested.

## 0284: Kharcha's invites, joining, threads and split editor: hashed single-use links, a merge on joining, threads from history

**What:** Task 90 makes Kharcha a bill splitter.
- **Invites** (`kh_invite`, `src/server/kharcha/invites/service.ts`): a link for a friend with an address and no account, from a group or not. The token is 24 random bytes (32 characters of base64url); only its SHA-256 is stored. It is single use and lasts 14 days; a newer link from the same sender to the same person stops the older one. Guests send none; nobody sends more than 20 a day (`INVITE_LIMIT`); an address gets at most one invite email a day, whoever sends it (the link is made either way); `kh_settings.invites` and `kh_profile.invites_blocked_at` stop them. The email (`kharcha-invite`) is in the sender's language, handed to `services.sendInvite` after the commit.
- **The public lookup** (`src/functions/kharcha/join.ts`, `withPublicServices`, in the guard test's unguarded files): who sent it, the group it came from, and whether it is open, used or expired; never the address or a balance. 30 lookups per visitor in 10 minutes.
- **Joining** makes the invited person the account's with `mergePerson`, in one transaction: by the link, after a confirm on `/join/$token` (refused for guests, for the sender, and once someone joined as that person), or on any verified sign-in (`joinOnSignIn`, from Better Auth's `session.create.after`), where a person waiting under the account's address merges into the account's own person (or becomes it, by `ensurePerson`, when it has none). Either writes "joined" lines (`friend.joined`) in the thread with each sender and in the invite's group. The auth hook runs a list (`ON_SIGN_IN`) whose entries are marked per layer, so strip-demo can take either.
- **An address for a contact** (`setFriendEmail`): only for its creator's name-only contact; when someone already has the address, the contact merges into them and the caller's name for it becomes their nickname.
- **Each person's own category on a shared expense:** a share without one gets its person's category with the same built-in key as the creator's (`defaultShareCategories`), on creating and for people added by an edit; a category of the creator's own making, or a person without that built-in, leaves it empty.
- **Threads** (`src/server/kharcha/threads/service.ts`) are read from what exists: a group's (or a pair's, outside groups) expenses and payments outside the trash as cards, and its history (`kh_activity`, through the shared `activityLines`, which Home's Recent now uses too) as system lines, without the lines a card stands for. The newest 200 together, oldest first, each dated by its own day (an expense's `spent_on`, a line's day in the caller's time zone). A former member's thread stops when they left. A friend's page adds the balance between the two in each group both are or were in.
- **The split editor** (lazy) edits a draft of text fields (Devanagari digits read), turned into the money core's `Split` and payers on every change (`split-model.ts`, pure); each method keeps its own numbers. The live line under it is the core's problem in words, or the sentence the split makes, from the core's debts. Every control is native, so it is keyboard-only throughout.

**Why:**
- A stored hash means a database read can't be turned into working links; single use and a confirm keep a forwarded link from quietly making someone else the invited person.
- Merging on a verified sign-in is the rule of 0277 (an address is an identity only once verified), and it covers an account that used Kharcha before verifying, which `ensurePerson` alone can't (it runs once, when the account first appears).
- Threads from existing rows need no new table until comments (Task 92) and keep one source of truth for what happened.
- One email a day per address protects people without an account, who never asked for Kharcha (PLAN 14.5).

**Alternatives considered:**
- **The token stored as is:** simpler, but anyone reading the table could join as anyone invited.
- **Joining only by link:** someone who signs up with the invited address would have to find the email again.
- **A thread table written on every change:** duplicate state, with no message to carry until Task 92.
- **The editor working on minor units directly:** a half-typed "12." or a Devanagari digit would be lost on every keystroke.

**Numbers:** the entry is 299.3 kB of 300 (297.9 before: four route files). Tasks 91–94 add routes, so the budget needs a look before then (0279).

## 0285: Kharcha's settling up: choices from the ledger, a rate checked in integers, reminders as history

**What:** Task 91 adds balances everywhere, settling up (full or partial, in another currency), simplify's suggestions put to use, a group's totals, and reminders by email.
- **Settle-up's choices come from the ledger** (`getKharchaSettleUp`), never a stored plan: in a group its suggestions; with a friend the balance between the two outside groups, then in each open group both are in; from the + menu every balance of the caller's outside groups and each open group's suggestions that name them. A payment is recorded in the scope it was picked in.
- **Simplify off shows who owes whom, pair by pair** (`groupPairs`: each pair's debts netted), rather than nothing: `GroupView.nets[].suggested` is always how to settle, simplified or not.
- **Another currency at a typed rate:** the debt is settled in its own currency; `convertAt` (BigInt, half up, each currency's own digits) gives what was handed over. The browser shows it, the server recomputes it and refuses a mismatch or the same currency. The rate stays a decimal string.
- **Reminders are history:** a `friend.reminded` line in the two people's thread is both what they read and the once-a-day limit (24 hours, the sender's profile row locked while checking). They go to an account's address or a contact's, in the recipient's saved language (`kh_profile.locale`, now written by onboarding and Settings → Profile), else the sender's; only while `kh_settings.reminders` is on, never from a guest or a sender whose `invites_blocked_at` is set (14.5: it covers invites and reminders).
- **A group's totals by category are the caller's own share by their own categories.**
- **No new route:** balances and totals are tabs of `/g/$groupId`, the pay note is Settings → Profile; the dialog and the totals are lazy.

**Why:**
- A debt in a group settled outside it would leave the group's nets off zero, and leaving needs a zero there; choosing the scope keeps both true.
- With simplify off, a group still needs a way to settle; the pairs are what the ledger holds.
- Floating point never touches money (14.6); checking on the server keeps a stale or forged form from storing an amount the rate doesn't give.
- An activity row already says who reminded whom and when, for the thread; a table of its own would hold the same thing twice, and needed a migration.
- Categories are private (0283): a group-wide breakdown would show one person another's labels.
- The entry budget had 0.7 kB left (0284).

**Alternatives considered:**
- **Splitting one payment across a friend's groups,** as some apps do: the dialog would decide the scopes for the caller, and a partial payment's split would be guesswork.
- **A typed paid amount with the rate derived:** the plan asks for a typed rate; the amount follows from it.
- **A `kh_reminder` table:** the same facts as the activity line.
- **Category totals over everyone's shares by built-in key:** custom categories have none, and the names would still be someone else's.

**Numbers:** the entry is 299.5 kB of 300 (299.3 before: no route file, the tab names and the + menu's item). The budget still needs a decision before Tasks 92–94 add routes.

## 0286: Kharcha's conversations: thread keys, read marks, Taskline's notifications, and one email a day to people without an account

**What:** Task 92 adds comments (in a group's thread, between two friends, on an expense) with mentions and reactions, unread state per thread, focus mode, notifications on Home and the bell, instant and digest email with settings per kind, unsubscribing for people without an account, and the daily job.
- **A thread is named from the reader's side:** `g:<group>`, `f:<the other person>`, `e:<expense>` (`threadKey`, `THREAD_KEY`). Comments store the group, the pair (`person_lo` < `person_hi`, as `kh_activity`) or the expense, so access, cascades and `mergePerson` work as for history; read marks (`kh_read`: person, key, time) and notifications (`thread`) store the key.
- **Access is the thread's:** a group's (former members read up to leaving, write nothing; archived groups take nothing), a friend's (`resolveFriend`), an expense's (outside the trash, its group's rules). Only the author edits or deletes; anyone who can write reacts, from a fixed set of six.
- **Mentions are people, shown by handle:** the server keeps the mentioned ids that are in the thread; the text says `@` and the person's own name (`kh_person.display_name`), the same for every reader, since a nickname is one reader's. The body is plain text: links (http and https) and mentions are found when it is drawn, never stored as markup.
- **Unread** is the lines from others (history and comments) since the read mark, counted from joining in a group. A page marks its thread read from the browser after it renders (`useMarkRead`), never in the loader, so preloading a link reads nothing; reading a thread also reads its notifications.
- **Notifications are Taskline's pattern (0214):** `produce` in the change's transaction (never the actor, only people with an account, the first event naming someone wins), `deliver` after the commit (`waitUntil`), one `kharcha-notification` per recipient and thread, coalesced for five minutes, the rest in the daily `kharcha-digest`. A row is always on Home; the setting per kind (`kh_profile.notify`, only what differs from the defaults) says only how it is emailed: at once, the digest, or not at all. By default only "added you", payments and reminders are instant. An account's reminder is a notification whose instant email is the reminder's own template.
- **The bell rides on the `rev` poll:** `getKharchaRev` answers `{ rev, unread }` every 15 s, instead of a second poll every 60 s.
- **People without an account** get only invites and reminders, at most one email a day whatever its kind (`kh_person.mailed_at`, claimed under a row lock), and none once they unsubscribe (`kh_person.unsubscribed_at`). Each carries `List-Unsubscribe` and `List-Unsubscribe-Post` (RFC 8058) and a footer link to `/api/kharcha/unsubscribe`, an HMAC of the person: POST stops the emails, GET is a page that asks first. It is a Nitro route with its own small page, not a route of the app.
- **The daily job** (`/api/cron/kharcha`, 01:30 UTC): the digests, the trash past 30 days (receipts to the attachments' clean-up), invites a month past their date, read notifications older than 90 days. Each step idempotent.

**Why:**
- A key from the reader's side is what a link, a read mark and a notification need: "my thread with Asha" is the same for every row of mine, and a merge renames one prefix.
- Storing the thread's own columns on comments keeps them under the same resolvers and cascades as the history beside them.
- A nickname in the text would show one reader's private name to the others (0277).
- A mark from the loader would clear a badge the caller never saw (link preloading runs loaders).
- One deliverer shape across Taskline and Kharcha; the instant/digest split keeps mail down without hiding anything from Home.
- The entry budget has a fraction of a kilobyte left (0279): a page route for the unsubscribe and a second poll would both cost it; a visitor without an account has no session for an app page either.
- RFC 8058 one-click needs a POST endpoint that works without a session or a cookie; a GET that unsubscribes would be triggered by mail scanners.

**Alternatives considered:**
- **Thread columns on `kh_read` and `kh_notification`:** a unique index over four nullable columns, and the friend's thread still needs "the other one" from each side.
- **Mentions parsed from the text on the server:** names with spaces and repeated names make it guesswork; the composer knows whom it picked.
- **Comments rendered as markdown or HTML:** a sanitizer for a feature that needs links and names only.
- **Its own unread poll every 60 s** (14.5 "Freshness"): one more request per open tab for a number the 15 s poll can carry.
- **A `kh_email_optout` table:** the person is already one row per address.

**Numbers:** the entry is 299.8 kB of 300 (299.5 before: no route file; the settings tab and the bell's link).

## 0287: Kharcha's Spend: a search language compiled to bound SQL, the period in `q`, built-in searches in code

**What:** Task 93 turns Spend into a search. `q` holds a query in a small language (`src/features/kharcha/spend/query/`): words and quoted phrases (the title, merchant and notes, a `simple` tsvector on `kh_expense`), and fields with an operator (`type: category: tag: merchant: merchant= amount> amount< amount= currency: date: date> group: with: paid-by: method: has:receipt is:shared|personal|unsettled|duplicate|uncategorized`); `-` negates, commas mean OR, quotes group words. A tokenizer and parser that never fail, a printer that is their inverse (unit-tested both ways, with seeded random queries), and `termProblem`, shared by the bar and the server.
- **The compiler** (`src/server/kharcha/spend/compile.ts`) is a switch over the field names, so the allow-list is the code: each field gives a condition for the caller's share of an expense and one for a payment, every value is a bound parameter, and the only raw SQL is a comparison operator from a fixed map and the currency digits from the code table. A term with a problem is left out, and the bar marks and names it, rather than failing the page.
- **Names are matched, not ids:** `category:food`, `with:asha` compare in any case against the caller's own lists and people (a person by their name, its first word, or the caller's nickname for them), so a saved search keeps working after a rename of nothing it doesn't name, and the language reads the same in a link.
- **Amounts are the expense's** (what the bill said), in the currency's major units (`amount>500`), compared as numeric over `10^digits`; sorting and totals stay on the caller's share, as Task 89 had them.
- **`is:duplicate`** is the fix badge's own rule (`duplicatesOf`, whose merchant likeness runs in JavaScript): the caller's candidate ids are found first, only when the query asks, and passed in as parameters. **`is:unsettled`** is an expense whose ledger rows involve the caller and someone they still have a balance with in that currency, everything between the two counted. Weeks start on Sunday, as Nepal's do.
- **Payments** are listed only when a `type:` term names them (Spend is spending); fields that mean nothing for a payment (category, tag, receipts…) never match one. The page of both is a `UNION ALL` ordered by day, then when it was written; totals count expense shares only.
- **The period is in `q`** (`date:2026-11`, `date:this-month`): Spend without a query lists everything, and the header steps months when the query names one. The plan's URL contract (`q`, `view`, `groupBy`) has no `month`, and a saved search must be able to name a period. "This month" is the first built-in search.
- **Field names are English in both languages:** they are the language's syntax, typed and shared in links; values are the caller's own words in any script.
- **The bar both ways:** chips are the parsed terms (each a link that drops it); the controls (type, category, date) show what the query says of their field and, when changed, rewrite it in `q` (`foldControls`, with the previous query to tell a changed control from a stale one). `FilterBar` gained `transform` for that; without JavaScript the form's controls arrive as `?category=` and the page folds them the same way.
- **Saved searches** (`kh_saved_search`: owner, name, query, position) are each person's own, 30 at most, answered whole after each change and carried on `me`; the built-in four (This month, Uncategorized, Unsettled, Receipts) are constants, not rows, so they can't be renamed or lost. They are Spend's own nav (a column beside the results on a laptop, a row on a phone), since the rail is a column of icons 64 px wide.
- **Bulk actions** work on the caller's own part (category, tags, method on their payer row) or send to the trash through the trash's own change (`trashInTx`); a row the caller can't see, isn't on, or that is already so is skipped and counted, while a category or method that isn't theirs refuses the whole action.
- **The import** is Expenses' pipeline (0192) moved and extended: merchant, tags, method and type columns (a negative amount with no type is a refund), the export's headers known in every language, the caller's default lists made first, names matched in any case and the rest made, 1,000 rows inserted in batches (personal: no ledger rows, one history line each), once per key (`kh_import`, `kh_expense.import_key`).

**Why:** the plan's Search ("a bar with chips and a typed language", 14.5) needs one grammar for the box, the chips, the links and the saved searches, and the server must never take SQL from it. Compiling a tree through a switch makes every field's SQL reviewable in one file and injection a matter of types; matching names keeps queries portable between people, links and languages.

**Alternatives considered:**
- **Filters as separate URL params** (Task 89's `month`, `category`): a saved search would be a bag of params, the text box another language beside them, and chips would have two sources.
- **`websearch_to_tsquery`** for the words: it reads its own operators (`-`, `or`, quotes) from text that the language has already parsed; prefix words (`lake:*`) from letters, marks and digits only are simpler and safe.
- **Ids in queries** (`category:<uuid>`): exact, but unreadable in a link and wrong after a merge of lists; names in any case match what people type.
- **`is:duplicate` as SQL alone:** Postgres' character classes don't see Devanagari marks the way `merchantKey` does, so the badge and the search would disagree.
- **Built-in searches as rows made on first use:** renameable and deletable, but a migration for each new one and nothing gained.

## 0288: Kharcha's planning: budgets on the owner's share, alerts claimed once, recurring expenses numbered from their first day

**What** (Task 94): budgets, recurring expenses and Insights.
- **Budgets** (`kh_budget`: owner, a category or none for everything, currency, week / month / year, amount, first day; `kh_budget_month`: a monthly budget's own amount for one month) count what Spend counts: the owner's share of each expense outside the trash, a refund against it. Weeks start on Sunday as Spend's do; months and years are the calendar's, in the owner's time zone. One per category, currency and period (a unique index over `coalesce(category_id, nil uuid)`). A budget's history is its last six periods, from its first; all of an owner's budgets are summed from one read of their spending per currency, category and day.
- **Alerts** at 80% and 100% are the daily job's: a period's threshold is claimed in `kh_budget_alert` (`on conflict do nothing`, its key the budget, the period's first day and the threshold) and only a claimed row notifies, so a second run, or two at once, sends nothing more. A jump past both at once marks both and tells only 100%. Their notification points at `b:<budget>` (Insights' budgets): `NotifyTarget` is a thread key or that, while comments and read marks still take thread keys only.
- **Recurring expenses** (`kh_recurring`) are their owner's: a template (the expense's kind, words, amount, currency, payers and split, and the owner's own category, method and tags), every n weeks, months or years, an end date, pause. Occurrence n's day is counted from `starts_on`, never from the previous one, so the 31st stays the month's last day and 29 February falls on the 28th. The daily job makes, as the owner and through `addCheckedExpense` (the same checks as the expense dialog's save), every occurrence missed by today in their time zone (at most 60 a run), one transaction per recurring expense with its row locked. Each expense made carries `recurring_id` and `recurring_n` from a counter that only grows (`seq`), unique together; a new cadence counts again from the last one made, and the counter carries on. Something that can no longer be made (the group archived or left, a friend no longer one, a quota, the currency, a split that no longer adds up) pauses it with that reason; resuming starts after today and makes nothing that was missed.
- **"Repeat…"** keeps the expense as occurrence 0; the next is the first after both its day and today, so no past month is made up.
- **Insights** `/insights/$tab` (overview, budgets, trends, statement) are sums over the caller's shares, each in one currency (the one asked for, else the home currency, else the largest). Trends keep four lines and fold the rest into "Other", so the kit's five chart colours are never cycled. The statement prints through the browser: the shell hides itself (`print:hidden`) and the page goes to white.
- **The entry budget rises to 305 kB** (the owner's choice, as 0279): Insights' route took the entry from 300.0 to 301.3 kB. Task 97 trims.

**Why:** a budget is about what the caller spent, which Kharcha already defines as their share (PLAN 14.5); summing per day once and bucketing in code keeps every period of every budget exact without a query per period. Claiming an alert before telling makes "once per period" a property of a primary key, not of a schedule. Counting occurrences from the first day is the only rule that keeps month ends and leap days right forever; a number that only grows keeps "each occurrence once" true across a change of cadence, where dates or occurrence numbers alone would collide.

**Alternatives considered:**
- **Alerts as each expense is saved:** instant, but every write path (bulk actions, imports, merges, edits of old expenses) would have to recompute budgets in its transaction; the plan puts them in the daily job.
- **Unique on (recurring id, day):** an edit of a made expense's day could collide with a later occurrence and stop the job; the counter can't.
- **Stepping from the previous occurrence:** 31 January, then 28 February, then 28 March, for ever.
- **A thread for budgets** (`b:` in `THREAD_KEY`): comments and read marks would then accept a budget; a separate target type keeps them out.
- **Splitting route definitions out of the entry now:** the lasting fix (0279's alternative), left for the wrap-up.

## 0289: The Expenses app moved into Kharcha by migration, with the same ids, and its addresses redirect

*Part 8, Task 95 (docs/guides/kharcha.md, "The Expenses app, moved in").*

**What:** Kanban's move into Taskline (0210), again.
- **`0056_expenses_to_kharcha`** is one PL/pgSQL block (`drizzle-kit generate --custom`). For each Expenses owner, guests included:
  - their person as `ensurePerson` makes it: a verified, non-guest address takes over a contact somebody made with it, else a new person with the address (when no one has it) and `colorFor(user id)`'s colour; and their profile;
  - each category with its id. `slate` becomes `gray` and the `tag` icon, which Kharcha lacks, `receipt`. They are placed before what the person has (negative positions), so they come before the defaults Kharcha adds on the first visit. A name the person already has in Kharcha is that category instead (names are unique per person);
  - each expense with its id: a personal expense (one payer and one share, the owner, a `full` split), the note as its title, its import key, and `expense.created` dated when it was made;
  - per category and currency, the latest month's row becomes a monthly budget (with that row's id) from the first month; an earlier month of another amount becomes that month's own amount. A budget the person already has on that category and currency stays;
  - their import keys and answers (`categoriesCreated` becomes `categories`), and `rev` + 1.
- Portfolio projects pointing at `expenses` point at `kharcha`, and a case study gets Kharcha's own "Try the live app" link (`kharcha-link.tsx`, as Taskline's). `0057_drop_expenses` drops the four tables; the app's code, its 131 messages, tests, stories, registry entries, harness helper, review pages and guide section went with them.
- **Redirects** (`src/routes/_kharcha/apps/expenses/$.tsx`, one splat; `oldExpensesLink`): `/apps/expenses` is a 301 to the landing, `?month=` (and `currency`) a 301 to Spend with `date:2026-10 currency:USD`, `/categories` to Settings → Categories, `/import` to Kharcha's import. A path Expenses never had gets a temporary redirect to the landing. They sit in the kharcha layer, so they outlive the apps layer.
- **Profiles are not onboarded:** a moved user meets onboarding on the first visit, so they choose their home currency and what they came for, as anyone new to Kharcha does.
- **Tests:** `tests/server/kharcha-expenses-migration.test.ts` runs the migration on fixture rows over the migrations before it, then the drop, then Kharcha's own services (Spend, an expense, budgets) on what moved. The e2e harness's fresh database stops before 0056, writes an Expenses user (`E2E.users.moved`), then runs the rest, so `e2e/flows/kharcha.spec.ts` signs in as a moved user.
- **The entry:** 300.5 kB (Expenses' three routes out, the redirect in), under 0288's 305.

**Why:** the same reasons as 0210. The same ids let an old link find its expense, a migration reaches every database once and in order before the drop, and quotas don't apply because nothing may be lost. A budget that applies "from its first month" with its own earlier amounts is the nearest Kharcha shape to Expenses' per-month rows. A month Expenses left without a budget now has the latest amount; that is the one change of meaning, and it is the plan's.

**Alternatives considered:**
- **Default categories' keys on matching names:** a moved "Food" could take the `food` key, so a friend's share defaults to it. The defaults' names live in `kh_settings` per language, and a migration has no language; the person's own names stay key-less, as any category they make does.
- **Marking profiles onboarded:** that skips choosing a home currency, and Expenses never asked for one.
- **Moving the data at first visit, in code:** the tables could never be dropped (0210's reason).

## 0290: Kharcha's admin: daily counts rolled up before the purges, one settings form, and suspending a sender

*Part 8, Task 96 (docs/guides/kharcha.md, "The admin").*

**What:**
- **`kh_daily_stat`** (migration `0058_kharcha_admin`): one row per UTC day of counts: accounts that started Kharcha, guests who tried it, accounts active (distinct actors in `kh_activity`, guests apart), expenses, groups, payments and receipts made, invites made and invites taken. `rollupDaily` (`src/server/kharcha/admin/daily.ts`) recounts every day since the last stored one (that day again) up to now, at most 90 days back on the first run, and is the daily job's first step (`stats`), before the trash, expired invites and guests are purged.
- **The overview** (`/admin/kharcha`, `kharcha:read`): the stored days and today counted live, filled to 30 days; people with data (accounts whose person shares in an expense or is in a payment) and active over 7 and 30 days counted from `kh_activity` itself, so a person is counted once however many days they came. Four stat cards for people, four for the month, and four charts (expenses and payments, active accounts and guests, groups and receipts, invites sent and accepted), from the kit (0186: nothing on the page reads an amount, a title or a name; the test checks the answer for them).
- **Settings** (`/admin/kharcha/settings`, read with `kharcha:read`, saved with `kharcha:configure`): one form over the whole `kh_settings.settings`, saved with the row's `version` (a stale save is a CONFLICT, "reload"). Limits for people and for guests, receipts (per expense, drafts waiting, and a new `uploadsPerHour` that the receipts' rate limit now reads), the currencies offered, the invite and reminder switches, a new `digestHour`, and the default categories (key, en/ne name, icon and colour as selects, order by dragging or the keyboard; keys unique, at least one). The audit row is flat (`quotas.groups`, `invites`, the categories' keys), with a change to a category's name or look recorded as changed but not copied.
- **Senders** (`/admin/kharcha/senders`): the 20 accounts with the most invites made in 30 days (counts for 24 hours and 30 days, and how many were taken; never whom they invited), plus everyone suspended. Suspend sets `kh_profile.invites_blocked_at`, which the invite and reminder services already refused on (Tasks 90 and 91); "Let them send" clears it. Both are audited (`kharcha.sender.suspend`, `kharcha.sender.restore`, target the user), and a repeat changes and audits nothing.

**Why:**
- **Before the purges, from the rows:** Kharcha has no event log of its own for the admin; its rows are the record, and some go (the trash after 30 days, guests after 7, invites a month past their date). Counting them each morning, before they go, keeps the days; recounting the last stored day finishes a day the previous run saw half of. Active people come from `kh_activity` because every write records one there.
- **One form, whole settings:** the settings are one JSON object with defaults in code; saving all of it from one version is the simplest thing that can't lose a concurrent change, and new keys need no migration.
- **`digestHour` is kept, as Taskline's is (0214):** the daily job runs once a day (all Vercel's free plan allows), so its schedule is when the digest goes; the setting says which hour is meant, for when the job runs more often.
- **Names on the senders' page:** suspending needs someone to apply to, and the admin already sees accounts on `/admin/users`. What 0186 keeps out is the data: whom they invited, what they spent.
- **Selects for icons and colours:** Kharcha's swatch and icon pickers draw with its section's tokens, which the admin's pages don't have.

**Alternatives considered:**
- **Counting from `audit_event` or a new activity log:** the people's writes aren't audited (0186), and a second log of every write would double the writes for a page few open.
- **A settings form per section** (limits, categories) saved apart: more versions to keep straight for no gain; the categories are a short list.
- **Suspending by blocking the account:** too broad; the abuse is sending, and the person keeps their ledger.

## 0291: Part 8 reviewed: lazy imports stop naming the entry's chunks, and what the matrix and the reviews found

*Task 97.*

- **The entry is back under 300 kB** (`ENTRY_BUDGET_KB` 305 → 300). Task 96 left 301.2 kB. A quarter of the entry chunk was Vite's preload bookkeeping: `__vite__mapDeps` named 1,107 files (13.7 kB gzip), and 414 lazy imports listed their dependencies by index (10.4 kB), most lists starting with React, the router, Query and Zod, which every page has loaded before a lazy import can run. `vite/entry-preloads.ts` records the client entry's static closure in a `generateBundle` hook ordered `pre` (before Vite's own import analysis rewrites the lists in its `generateBundle`) and `build.modulePreload.resolveDependencies` drops those files from every list: 11,144 of 23,042 entries. The entry fell to 296.9 kB (296.5 on the last build), and lazy pages lost 1–3 kB each. Nothing loads later: a dropped file is always loaded already.
- **The template matrix** (CI's template job by hand, in scratch clones of the working tree with CI's env: every layer stripped, `--keep-kharcha` alone, and every layer kept) failed in two rows at first:
  - **`--keep-kharcha`:** `tests/unit/form-method.test.ts` failed on Kharcha's thread composer and a comment's edit form, which had no `method` (a form submitted before hydration would put its fields in the URL). Both are `post` now. The main tree failed it too: the task gates since Task 92 ran only the changed files' tests.
  - **All stripped:** knip reported `currencyLabel` (core `src/lib/i18n/currency.ts`) unused, since only Kharcha calls it. It sits between `kharcha:` markers.
  - After the fixes: all stripped 87 files and 668 tests; `--keep-kharcha` typecheck, check, knip, the migration check and its tests (the form test rerun); every layer kept 208 files and 2,539 tests.
- **The accessibility pass** is kept as e2e flows ("Kharcha by keyboard only"): adding an expense from the + menu, splitting a bill in the group by exact amounts, settling up from a group's balances and searching Spend from the suggestions, each from a new guest with Tab, the arrows, typing and Enter. All four passed on their first run; nothing was unreachable. **NVDA wasn't run:** a screen reader needs the owner at the machine.
- **The security review** covered `3d02f10..HEAD` (Tasks 86–96) and the working tree, high-confidence exploitable findings only. The `/security-review` skill needs an `origin` remote this repository doesn't have, so it was done in the main session with the same brief. **No findings.** Found sound:
  - every functions file guards each function (`requireKharchaUser` or `requirePermission`; the invite lookup is public and rate limited per visitor);
  - Spend's compiler binds every value; its two `sql.raw` fragments are a comparison operator from a fixed map and a currency's digits from the code table;
  - invites: a 24-byte token stored as its SHA-256, single use under `for update`, expiring, refused for the inviter, for a person someone else joined as, and for guests; joining on sign-in only with a verified, non-anonymous address, never while impersonating;
  - the unsubscribe route: an HMAC of the person compared in constant time, GET only asks, the page escapes its text under its own CSP; the cron route's constant-time bearer (404 without `CRON_SECRET`);
  - receipts: confirmed only inside the store's folder and scope, by their uploader; mentions only of people in the thread; the CSV export neutralizes formulas (core `src/lib/csv.ts`).
- **The finish review** (the `impeccable-finish-reviewer` agent, against the contract, the comps and 68 screenshots of the production build): "redesign" for the thread view, the expense panel and the split editor; the rest wrap-up. It kept the red cloth rail and its yellow thread, the Laila titles, the square plates, and money in words with an arrow.
  - **Fixed:**
    - Home's owed and owe amounts are the hero figure from `sm` up (Laila, double-ruled; `lg` on a phone, where the two sit side by side).
    - Home's to-dos (Settle up, a receipt's Fill in) are outline buttons: the red New stays the one primary on the page.
    - The landing's red eyebrow above its heading is gone; its line ("in rupees or any currency") ends the description.
  - **Not a fault:** the margin rule "rendering dark". Its computed colour is the red `--kh-margin` (1.5 px, drawn at 1 px), as the probe of the production build showed.
  - **Left:** the currency select cuts "NPR · Nepalese Rupee" with an ellipsis in the expense dialog's narrow column (the list shows the names; `SelectField` can't render its value apart from the label). The demo seed's expenses have no category (the seed is plain SQL; categories are each person's own lists, made by `ensureLists` in their language).
  - **Left for the owner** (redesigns, not wrap-up fixes), from `.impeccable/mocks/kharcha/frames/`:
    - **The desktop thread:** a 300 px list of pages (each balance in words) between the rail and the page, the ruled page running to a composer inside it, and the expense as a third column instead of a modal sheet.
    - **The expense panel's content:** the hero amount, PAID BY, the SPLIT rows (a plate, the name, the amount, "You owe Asha" in ochre) and the double-ruled Total.
    - **The split editor as its own step:** rows with plates, right-aligned amounts and a % column, the hatched "left to assign" bar with "Give it to …", the double-ruled "Assigned X of Y" and key hints.
    - **The phone thread's header:** back and the title in the red bar, the double-ruled balance with Remind and Settle up below it, fix badges under the title, and a payer line that wraps; the header balance is a small pill on both widths.
  - **The design record** is `docs/design/kharcha.md` (the `impeccable-documenter` agent, from the shipped code), with these departures listed.

**Why:** PLAN Task 97.

**Alternatives considered:**
- **`build.modulePreload: false`:** removes all the bookkeeping (about 24 kB), but every lazy page would then find its own imports one after another, a waterfall on each navigation.
- **Splitting route definitions out of the entry** (0279's lasting fix): touches every layer's routes; the preload lists were the larger and safer cut.

## 0292: Part 8 measured (Task 97)

Measured on the owner's Windows machine (Node 24.11, 12 threads, 11.7 GB), 2026-11-13, on the e2e harness's production build.

- **Lighthouse 13.6, mobile, simulated throttling,** behind a local HTTP/2 proxy with brotli (as Vercel serves pages; 0245). Home and Spend as the demo account (its session cookie as a header):
  - Home: 97, 97, 97; Spend: 98, 97, 98. **The plan's ≥ 95 is met.** Accessibility and best practices 100; SEO 63 is their `noindex` (private pages, 0100). FCP and LCP 1.1 s, TBT 160–210 ms, CLS 0.
  - The landing, eight runs: 99, 93, 99, 93, 93, 94, 99, 99 (median 96.5); accessibility, best practices and SEO 100, TBT 110–140 ms, CLS 0. Its LCP is the heading's text, observed at 345–367 ms in every run, with the same 148 requests started before it; Lantern simulates it at either 1.1 s or 3.0 s from run to run. **≥ 95 holds by the median, not in every run.**
- **Every page's JavaScript:** 296.5 kB gzip of the 300 kB budget, from 301.2 after Task 96 (0291's trim). Kharcha's pages add on top (`node scripts/check-bundle.ts --routes=kharcha`):
  - Home 192.4 kB, Settings 181.6, Spend 79.2, a group 61.1, Insights 59.4, a friend 58.4, an expense 51.5, the shell 50.6, the import 43.6, People 41.1, sign-in 34.8, the account 34.7, sign-up 34.3, an invite 29.3, the landing 26.9;
  - the admin's settings 205.7 kB, senders 71.0, the overview 9.9.
  - Not trimmed: Home and Settings carry the expense dialog and the list editors; both score 97 above.
- **`EXPLAIN ANALYZE` on 10,000 expenses** (a temporary test on PGlite: one account with 5,000 of their own expenses and 5,000 in a four-person group, 1,000 days, `analyze` after the seed as autovacuum would have run; wall time per service call, then each statement's execution):
  - Spend, all, newest first: 26.9 ms (the page 2.5 ms, the totals 2.6 ms, the duplicates 5.0 ms); a word and a month by amount: 21.8 ms; page 40: 27.6 ms; the chart by month: 14.3 ms.
  - A group's balances: 12.0 ms; settling up (all of them): 39.3 ms; People: 38.8 ms; Home: 45.1 ms (its duplicates 8.3 ms, its recent activity the largest share).
  - The plans scan `kh_expense` sequentially and hash-join it: right for one person who owns all 10,000, and none of these is close to a problem.
  - **Before `analyze`,** with no statistics, the same duplicates query planned for 42 rows, nested its loops and took 20 s on Home and 160–240 ms on Spend. Production has autovacuum; PGlite doesn't (the guide's pitfall).
- **`pnpm test:e2e`,** the full suite in ten shards (`--shard=n/10`, 2 workers; one run would outlast the 10-minute tool limit): 3,832 passed, none failed or flaky, in 72.3 min.
- **The rest:** `pnpm test` (in the every-layer-kept matrix row, with the two scaffolded features) 208 files and 2,539 tests in 4.4 min; Storybook 77 files and 394 stories in each project (each project's first run after the config change failed to start its runner and passed when rerun: Vite re-optimized its dependencies); `build-storybook`, typecheck, check, knip and `i18n:check` green.
- **Template matrix:** see 0291.
