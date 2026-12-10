# How this course works

Every lesson is a card in a drawer, read in order: its call number, 1.1 for this one, says which module it is in and where, and each card builds on the cards before it. This one shows how a lesson is made, using the layout every page of Sikai sits in.

## Code from the real files

A lesson never copies code. A line such as `<!-- code: src/routes/_sikai/route.tsx#guard -->` in its Markdown takes the lines between the comments `learn:start guard` and `learn:end guard` in that file, highlighted when the course is built, with the file's own line numbers. When the file changes, the lesson shows the change; when a marker goes, the course fails to build and says which lesson lost its code.

Here is that region: the part of Sikai's layout that decides whether the course exists at all. Each note sits beside the lines it explains.

<!-- code: src/routes/_sikai/route.tsx#guard -->

## Notes that cannot drift

The notes beside the code are written in `docs/course/notes/`, one `##` heading per region, named as the lesson names it. Each note starts at the line its `###` quotes, found by that line's text, never by its number, so an edit above a note doesn't move it. A note whose line is gone, or whose text matches two lines, fails the build, and so does a line left without a note in a region marked `lines: all`, as this one is.

## Finding your way

The drawer beside each lesson lists the whole course: each module is a guide card, each lesson a card on the rod, and the rod is heavy up to the card you are reading. The previous and next lessons close every card. The search field in the header looks through every lesson's text, code and notes, and lists each section that holds all the words you typed.

## Your account

Reading needs no account. The header offers Start as guest and Log in. With either, each card's foot has **Mark this card read**: a card you mark gets a date stamp, its hole on the rod is filled, and the course page counts your cards and offers to continue with the next unread one after the last you marked. A guest is a real session that is deleted, with everything it made, 7 days after it started, unless it signs up first; signing up keeps the cards it marked. Sikai runs only with `pnpm dev`: a production build answers 404 at `/dev/learn`, as the guard above shows.
