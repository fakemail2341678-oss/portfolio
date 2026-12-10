---
version: 1
slug: "src-routes-sikai-route-tsx"
primary_target: "src/routes/_sikai/route.tsx"
related_targets: ["src/features/sikai"]
---

# Surface brief: Sikai at /dev/learn

**Scope:** every page of the `_sikai` layout: the course (the drawer), a lesson, search and the 404. The interface in English and Nepali, the lessons in English, dark and light. Dev-only: 404 in production. `/dev/docs` stays on Graphite and is not covered.

**Mode:** Read. People come to understand this repository in order, lesson by lesson.

**Audience and job:**
- Developers learning this codebase: the owner, and whoever starts a project from the template. On a laptop beside the editor, by day and in the evening.
- The job: follow the course in order, read the real code with its notes, find a lesson by searching, and come back to where they were.

**Proof:** every block of code is taken from the real files, and a note that drifts from its line fails the build (0447).

**Constraints:**
- Reading needs no account: the header offers Start as guest and Sign in (owner, 2026-12-09). Saved progress comes with Task 40.
- Light and dark both, following the device, with the shared switch.
- noindex, strict CSP, CLS ≤ 0.01, axe clean, no overflow at 390, 768 and 1280.

**Memorable moment:** the rod. One steel rod threads every lesson card in the drawer, and the card you are reading is pulled out of the line.

## Direction contract

THESIS: The course is a library's card catalogue: each module is a guide card whose tab steps across the drawer, each lesson a typed card with its call number, every card threaded on one steel rod, and opening a lesson pulls its card. It refuses the documentation site's sidebar tree and the course platform's progress bars, badges and video cards.

OWN-WORLD: Cabinet steel green owns the masthead and the drawer fronts. Brass marks only what you press: the label holder's frame, buttons, links, the pulled card's edge and focus. Cards are near-white stock on a pale steel ground in light, and a dark card on deep steel in dark. Ink is typewriter blue-black. Martel Sans sets every rank in both scripts; a monospace sets code and call numbers. Corners are 2px, card edges are hairlines, and only the pulled card lifts. Raised from the declined hand: one stepped neutral ramp (the exposure record), one family for every rank (the design annual), colour only on what you press (the drawcord cape), and the route as one unbroken rod whose weight says where you are (the provenance ribbon).

STORY: You open the drawer and read the guide cards. You pull the card you are on and read it with its code and the notes in its margin. Then you pull the next card.

FIRST VIEWPORT: Laptop, 1280, a lesson. A 56px steel masthead: the brass label holder with "Sikai सिकाइ", the search slot, the account at the right. A 17rem rail on the pale ground: the drawer in miniature, module guide tabs stepping right, every lesson's call number and title threaded on the vertical rod, the current card pulled out with its sections under it. Then the lesson card: its head line typed with the call number and the module over a double hairline, the title in Martel Sans 800 near 2.25rem, the summary, then a 68ch column, code with its notes beside it. Phone, 390: the masthead, a "Drawer" disclosure holding the rail, the card full width. The course page is the drawer itself: the guide cards with stepped tabs, each lesson's card head threaded on the rod.

FORM: The library card catalogue, seventh on the ordered list of seven: the Nepali school textbook, the classroom blackboard, the trekking trail map, the Barnamala wall chart, the SEE guide book, the class routine chart, the library card catalogue. The roll assigned it; the owner chose it (2026-12-09) over my pick (the school textbook) and the film select rail and photocopy handout challengers. Signature move: the rod threading every card, with the current card pulled. seed:ff7264587d7ea6a7

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Until Task 40 saves progress, the rod's weight shows position (the cards before the one you are reading are solid), not what was read.
- Quizzes and exercises (Task 40) need their own card form.
