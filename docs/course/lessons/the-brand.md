# The brand

The brand is two components in `src/components/brand/`: a mark with the product's name, in every header, and contour art, a topographic map of a ridge drawn from a number, beside the sign-in pages. Both are SVG drawn in the theme's accent, so they change colour with the theme and need no image. The art is generated, and generated the same way on the server and in the browser, which is the one thing it must get right.

## The mark and the name

<!-- code: src/components/brand/brand.tsx -->

## Contour art from a seed

<!-- code: src/components/brand/contour-art.tsx -->

`tests/unit/contour-art.test.ts` checks the promise the component makes: the same seed gives the same lines, every time.

```quiz contour-random
Why does the art use its own seeded generator instead of `Math.random()`?
- [ ] `Math.random()` is too slow
- [x] The server and the browser must draw the same SVG, or hydration fails
- [ ] The CSP forbids `Math.random()`

The server renders the SVG and the browser hydrates it: with `Math.random()` the browser's paths would differ from the HTML. A seed makes the drawing a pure function.
```
