# The portfolio's design record: Himal

This is the look of the portfolio (`/`) as it stands after Task 122a, the finish review. It is written from the build: the pages in `src/features/portfolio/components`, the system in `src/styles/himal.css`, the art in `src/features/portfolio/lib/terrain`. The system itself, its tokens and its named rules, is `DESIGN.md` at the repository's root; the direction contract is `.impeccable/surfaces/src-routes-site-tsx.md`; how to work on it is `docs/guides/portfolio.md`. This record says what was built, what the finish review found and what is left.

## Thesis

The Himalaya seen from Kathmandu is the site's one picture: a range printed in flat altitude layers under a sky lit for Kathmandu's real hour. Sections are whole fields of colour, never cards. Eczar sets the display type in both scripts. The work leads from the first screen (0339), and every claim on the site is the owner's or the repository's (0340, 0341).

## The pages

- **Home:** the range band (its height following the width), then the name fitted to seven columns, the sentence, the live time and Get in touch, with the first four projects by name beside them (on phones under them). Then the story's sections, each a `Slice` of its own.
- **Work:** the board, one named summit per project, and the index whose preview follows the pointer and the focus. `?discipline=` filters it.
- **A case study:** the title and the summary, the project's own range across the full width (its cover when one is uploaded), the numbers, four chapters, the system diagram, the product's own screens (0342) and "Try the live app".
- **About, Journal, an article, Contact:** in the same fields. The contact page is the rhododendron field (the owner's pin), with the address as display type, the form and the 1928 map of the valley.
- **States:** the 404 in the section's own chrome; a slow page prints the panorama over and over (`PortfolioPending`); the contact form's thank-you and its reasons (`?sent=1`, `?error=<code>`) without the script (0343).

## Beyond the page

- **Social cards** (0343): one per page and language, 1200 × 630, the range at dawn across the top and the page's title, sentence and byline on the snow ground. They are rendered by the browser with the site's own stylesheets, so the cards and the pages share the type and the shaping.
- **Structured data:** one `Person` (location, toolbox, links) that every page points to, and each page's own type (`ProfilePage`, `CollectionPage`, `Blog`, `CreativeWork` with its card, `BlogPosting`).

## The finish review (Task 122a)

Run in this session (the owner's prompt allowed no subagents, PLAN 15.1), against the contract, the cards and screenshots of the live build at 390 and 1280 in English and Nepali.

| Found | Done |
| --- | --- |
| Every Eczar heading in Nepali with र् before a consonant (सम्पर्क, जर्नल, the case studies' chapter titles) printed the र with a visible virama: Eczar's Nepali language system has no reph | Eczar is shaped with its Hindi system under `:lang(ne)`; the `NepaliReph` story fails without it |
| The social image was one picture of the old contoured art, with no name, on every page | A card per page and language, from the ridgelines |
| Two descriptions claimed what the owner never said: "ten years of full-stack product engineering" and "a reply within two working days" (and the thank-you repeated the second) | Rewritten to what is true: the place, the tools, the reply going to the given address |
| The admin said an empty social image falls back to the portrait; it falls back to the site's own card | Said so |
| A message sent before the page's script ran was lost (the form posted to the page itself) | It posts to `submitContactForm` and comes back with its answer |

Kept, on purpose: one red, on what can be acted on and on the contact field; square buttons; flat bands for the sky; no rules, shadows or cards; the placeholders (`[… to come]`) where the owner's text has not come yet, since the contract forbids inventing it.

## Left for the owner

- The bio, intro, headline, manifesto, response time, links, portrait and résumé: the placeholders show until they are written in the admin.
- After the titles or summaries change, `pnpm portfolio:og` renders the cards again; link previews already shared keep the old card until the network scrapes the page again.
- A browser that ignores `font-language-override` still breaks Nepali Eczar headings with a reph (Chrome, where the review ran, applies it), until Eczar's Nepali system is fixed upstream or a patched font is self-hosted.

## Departures

None from `DESIGN.md`.
