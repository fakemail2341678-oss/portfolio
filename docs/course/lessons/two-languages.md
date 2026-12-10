# Two languages

Every page renders in English and Nepali. The interface's words are messages (`m.key()`, i18n.md); this lesson reads the two other halves of it in `src/lib/i18n`: content typed in both languages, and the numbers, dates and times formatted for the page's language, the same on the server and in the browser.

## Content in both languages

<!-- code: src/lib/i18n/localized.ts -->

```quiz fallback-lang
A project's title and summary have no Nepali yet. What does `resolveLocalized(project, "ne")` give the page?
- [ ] Empty strings, so the page can hide the untranslated parts
- [x] The English texts, and `lang: "en"` on the project, so the component can mark it for screen readers
- [ ] The English texts, with nothing to say they are English

Each text falls back to English. Since every localized text of the object fell back, it gets `lang: "en"`, and `<article lang={project.lang}>` tells a screen reader to read it as English.
```

## One formatter per shape

<!-- code: src/lib/i18n/intl.ts#cache -->

## Dates the server and the browser agree on

<!-- code: src/lib/i18n/intl.ts#dates -->

The browser's ICU data for `ne` is not the server's (desktop Chrome ships none), so Nepali dates are put together from CLDR's patterns and the names in `intl-ne.ts`, and every date is formatted in Nepal's time zone, never the machine's.

## Relative time

<!-- code: src/lib/i18n/intl.ts#relative -->

`now` is a parameter, never `Date.now()` inside: the server's now and the browser's differ by the time the page took to arrive, which would change "59 seconds ago" to "1 minute ago" during hydration. `<RelativeTime>` passes `useMinuteClock(renderedAt)` ("Small helpers and hooks").

## What a user types

<!-- code: src/lib/i18n/intl.ts#parse -->

```quiz devanagari-digits
Click the line that turns the Devanagari digits a Nepali keyboard types into the digits `Number` reads.
<!-- code: src/lib/i18n/intl.ts#parse -->
answer: `text.replace(/[०-९]/g`

Devanagari zero to nine are consecutive code points from U+0966, so a digit's value is its code minus that of zero.
```
