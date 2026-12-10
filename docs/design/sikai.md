# Sikai's design record: "card catalogue"

This is the design system of Sikai (`/dev/learn`) as it stands after Task 42f: the course page, the lesson reader with its drawer, search, the read marks, the quizzes, an exercise's changes, the flows and the glossary. It is written from the build: `src/styles/sikai.css`, `src/styles/sikai.tailwind.css` and `src/features/sikai/components/`. The direction contract is `.impeccable/surfaces/src-routes-sikai-route-tsx.md`; the guide is [docs/guides/sikai.md](../guides/sikai.md), the decision 0449.

## Thesis

A library's card catalogue. The course is a drawer pulled out of a steel cabinet; each module is a guide card with a tab that steps across as the course goes on; each lesson is a typed card threaded on the drawer's rod, its call number on the head line. Reading a lesson is pulling its card out of line. Brass marks only what you press. It is a Read surface: the design serves the reading, and the catalogue shows in the details (the rod, the call numbers, the double rule, the label holder).

## Colour

Every token is in `src/styles/sikai.css`, scoped to `html[data-section="sikai"]` (light) and `html[data-section="sikai"].dark`. Tailwind names them `bg-sk-card`, `text-sk-muted` and so on (`sikai.tailwind.css`).

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--sk-ground` | `oklch(0.945 0.008 172)` | `oklch(0.185 0.012 172)` | The drawer's floor: behind every page |
| `--sk-card` | `oklch(0.994 0.003 100)` | `oklch(0.225 0.012 172)` | Card stock: lessons, search hits, the lesson reader |
| `--sk-guide` | `oklch(0.905 0.022 172)` | `oklch(0.29 0.022 172)` | A guide card and its tab (a module) |
| `--sk-code` | `oklch(0.968 0.006 172)` | `oklch(0.2 0.01 172)` | Behind code |
| `--sk-ink`, `--sk-muted` | `oklch(0.25 0.025 255)`, `oklch(0.49 0.02 235)` | `oklch(0.93 0.008 172)`, `oklch(0.74 0.015 200)` | Typewriter ink; call numbers, summaries, notes |
| `--sk-hair`, `--sk-rule` | `oklch(0.875 0.012 172)`, `oklch(0.79 0.03 235)` | `oklch(0.33 0.012 172)`, `oklch(0.42 0.02 220)` | Card edges; the double rule under a card's head line |
| `--sk-steel`, `--sk-steel-deep` | `oklch(0.44 0.045 172)`, `oklch(0.37 0.04 172)` | `oklch(0.31 0.04 172)`, `oklch(0.26 0.035 172)` | The masthead (the drawer front); the search slot in it |
| `--sk-on-steel`, `--sk-on-steel-muted` | `oklch(0.975 0.008 172)`, `oklch(0.87 0.025 172)` | `oklch(0.96 0.01 172)`, `oklch(0.82 0.02 172)` | Text on the steel |
| `--sk-brass`, `--sk-on-brass` | `oklch(0.8 0.115 82)`, the ink | the same, `oklch(0.22 0.02 255)` | What you press: the primary button, the label holder's frame and rivets, the current card's hole, selection |
| `--sk-brass-ink` | `oklch(0.49 0.1 70)` | `oklch(0.83 0.11 82)` | Brass read as text: links in prose, "Previous" and "Next" |
| `--sk-focus` | `oklch(0.58 0.12 72)` | the brass | The focus ring (Graphite's `--ring`) |
| `--sk-rod`, `--sk-sel` | `oklch(0.6 0.02 220)`, `oklch(0.955 0.03 88)` | `oklch(0.56 0.02 220)`, `oklch(0.28 0.035 85)` | The rod and the holes; a pulled card's and a hovered row's tint |
| `--sk-stamp` | `oklch(0.47 0.13 300)` | `oklch(0.79 0.1 300)` | The date stamp on a card marked read: a library's violet stamp ink (decision 0451); a quiz's verdict and its "The answer" mark (0452) |
| `--sk-tok-*` | keyword, string, constant, function, type, property | lighter twins | Code, in the cabinet's inks (the `.tok-*` classes from `code-card.tsx`) |

- **Brass is never text on card.** On card it is `--sk-brass-ink`; text on brass is ink. The test (`tests/unit/sikai-tokens.test.ts`) checks every text pair at 4.5:1 and every mark (the rod, focus, brass on steel) at 3:1 in both themes.
- `sikai.css` maps Graphite's tokens (`--background`, `--card`, `--primary`, `--border`, `--input`, `--ring`, `--accent-subtle`), and the masthead maps them again for the steel, so the shared kit takes the look with no Sikai variant.
- The browser's UI: `SIKAI_BRAND.themeColors` is `#385b50` light and `#19372e` dark, the steel.

## Type

| Rank | Face | Size | Weight |
| --- | --- | --- | --- |
| Title (`text-sk-title`) | Sikai Sans | `clamp(1.875rem, 1.6rem + 1.1vw, 2.375rem)`, line 1.15 | 800 |
| Section (`text-sk-head`) | Sikai Sans | 1.375rem, line 1.3 | 800 |
| Reading (`text-sk-read`) | Sikai Sans | 1.0625rem, line 1.75 | 400 |
| A card's title | Sikai Sans | `text-lg` | 800 |
| Call numbers, a card's head line, code | Sikai Mono | `text-sm` (code `text-xs` to `text-sm`) | 400–600 |

- **Sikai Sans is Martel Sans** (`@fontsource/martel-sans`) at 400, 600 and 800, in Latin, Latin Extended and Devanagari: one family for both scripts, so a Nepali page keeps the same voice. **Sikai Mono is JetBrains Mono** (variable), with ligatures off: the course shows `=>` and `-->` as typed.
- Fallbacks are metric-matched with `size-adjust` and overrides measured from the font files: Arial for Latin (one per weight), Nirmala UI for Devanagari, Courier New for code. The first paint preloads Latin 400 and 800 (English) or the Devanagari face (Nepali).
- `.font-sans` is mapped to Sikai Sans, since the kit's utility writes Inter literally.

## Shape and space

- **Corners are square-ish** (`--radius: 0.125rem`): index cards, not app tiles.
- **The card** (`.sk-card`): card stock, a hairline edge, a slight shadow. **Its head** (`.sk-card-head`): the call number left, the module or lesson right, over a 3px double rule.
- **The guide card** (`.sk-guide`) holds a module's lessons; **its tab** (`.sk-tab`) sits above it, offset by `data-step` 0–3 (0, 16, 32, 48%).
- **The rod** (`ol.sk-rod`): a 1px line through every card's hole at the start edge, 3px where `data-passed` (the cards marked read; signed out, up to the current lesson). The hole sits at `--sk-hole` (0.875rem; 1rem on the course and search pages; 0.625rem with `data-size="small"`, the rail). A read card's hole (`data-read`) is filled with the rod's steel; the current card's hole is brass, over a read one.
- **The date stamp** (`.sk-stamp`, decision 0451): on a card marked read, "Read" and the day in the mono face, uppercase where the script has case, in `--sk-stamp` with a 1.5px rule round it, set 1.5° askew as a hand stamps it. On the drawer's cards it sits at the end of the head line; on the lesson's card, at its foot beside "Mark unread".
- **The question slip** (`.sk-slip`, decision 0452): a quiz, tucked into the card on the code's ground (`--sk-code`), with a hairline edge and a 2px dashed top in `--sk-rule`, torn from the pad. "Check yourself" heads it in the mono face, uppercase. Choices are native radios in `--sk-brass-ink`, each row pressable and tinted `--sk-sel` when picked; a "click the line" quiz's code sits on card stock (`--sk-card`), each line with a letter or digit a row whose radio is hidden, the picked line tinted with a 3px brass-ink bar at its start and the focus ring round the row. Once answered, only the right row keeps the tint, marked "The answer" with a tick in `--sk-stamp`; the learner's other pick is marked "Your answer" with a cross in `--sk-muted` (on a phone, a line's mark is its icon alone). The verdict ("Right", "Not quite") is a `.sk-stamp` beside the button, whose words change from Check to Try again.
- **The expected change** (`.sk-change`, decision 0453): an exercise's hunk on the code's ground (`--sk-code`) with a hairline edge, its file's path and "Expected change" above, a copy button for the added lines. Each line has its number in the file (muted), its mark and its code: an added line (`ins`) is tinted `--sk-sel` with a 3px `--sk-muted` bar at its start and marked `+`; a removed one (`del`) is struck through, its tokens muted, marked `−`. Marks and the strike carry the change; the tint only helps.
- **The flow** (`.sk-flow`, decision 0467): a path through the code on the code's ground (`--sk-code`) with a hairline edge. Its head is the lanes' names standing on end in the mono face, muted, beside the caption, over the card head's 3px double rule. Each lane is a rod, a 1px dotted line in `--sk-hair`; the path is the rod's steel (`--sk-rod`, 2px), straight down a lane and an S-bend between lanes; each step is a hole on its lane (10px radius, the ground's fill, a 1.5px rod-steel ring) with its number in ink. Beside each hole the step's text in the reading face, then its lane and file in small muted type. No brass: nothing in it is pressed. The track is hidden from screen readers; the list is the text.
- **The glossary** (`.sk-glossary`, decision 0467): a `<dl>` of entries between hairlines, the term in 800 beside its meaning from `sm` (a 13rem column), above it on a phone; each meaning ends with "See" in the muted ink and the lesson's title as a brass-ink link, a catalogue's cross-reference.
- **The pulled card** (`.sk-pulled`): moved 0.375rem toward the reader, tinted `--sk-sel`, a brass outline.
- **The label holder** (`.sk-label`): a white card in a brass frame with a rivet each side, the home link, "Sikai" and सिकाइ.
- Pages are `Page width="full"`. The course page is two columns at `lg` (the introduction sticky, the drawer); the lesson reader is the rail (17rem, sticky) and the card; search is one column of `max-w-3xl`. On a phone the rail is a disclosure ("Lessons") above the card.

## Motion

One motion: `.sk-pull` lifts a card 3px on hover or focus (`transform`, `box-shadow`, `background-color`, 180ms, `cubic-bezier(0.2, 0, 0, 1)`), inside `prefers-reduced-motion: no-preference` only. Nothing else moves.

## Print

A lesson prints as the card alone, in ink on white: the masthead, the rail and the footer hide.

## What it is not

No gradients, no glass, no illustrations, no emoji, no icon tiles. Brass is not decoration: it is not on headings, borders or backgrounds of things you can't press. No second accent colour.
