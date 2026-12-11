# Indexable or private

Every page is one or the other (CLAUDE.md, MUST 8): a public page gets `seo()`, with its title, description, canonical address, its address in the other language, a preview for social sites and schema.org data; a private page gets `privateHead()`, which keeps it out of search results. `tests/unit/route-seo.test.ts` fails a route that has neither. This lesson reads both, in `src/lib/seo.ts`, and the site's own schema.org object.

## The head of a page

<!-- code: src/lib/seo.ts -->

```quiz list-search-head
A public list is opened at `?q=momo&page=2`. What does `listSeo` give it?
- [ ] The canonical `…?page=2`, indexed, titled "page 2"
- [x] The canonical bare path, `noindex, follow`, titled as a search
- [ ] No canonical, and `noindex, nofollow`

`paged` is false when there is a search, so the path stays bare. A search is `noindex` (results pages are thin and endless) but its links are still followed, and the title names the search.
```

```quiz hreflang-line
Click the line that gives every page its address in each language.
<!-- code: src/lib/seo.ts -->
answer: `...versions.map((other) => ({ rel: "alternate"`

One `<link rel="alternate" hreflang>` per locale the page is written in, its own included, then `x-default` for the base locale: a search engine shows each visitor the page in their language. A page in one language only has none.
```

## The site as schema.org sees it

<!-- code: src/lib/structured-data.ts -->

A page passes it as `seo({ jsonLd: websiteJsonLd(description) })`. A section's own objects (a person, an article) are built the same way, in its feature.
