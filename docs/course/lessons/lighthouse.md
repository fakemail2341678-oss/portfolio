# Lighthouse on the landings

Lighthouse loads a page as a phone on a slow network and as a desktop, and scores it: performance, accessibility, best practices, SEO. `pnpm test:lighthouse` runs it through Lighthouse CI on the landing pages, a few detail pages and sign-in, in both languages, and fails a page under its floors: accessibility and SEO 100, best practices 95, performance a floor per page and device. This lesson reads how the phone is calibrated to the machine, and how the pages are collected and checked.

## A phone as slow on every machine

<!-- code: scripts/gates/lighthouse.ts#calibrate -->

```quiz calibrate
Without calibration, the same pages scored up to 25 points lower on CI. Why?
- [ ] CI's network is slower
- [x] Lighthouse slows the machine's own CPU by a fixed factor, so on a slower machine the simulated phone is slower too; scaling the factor by the machine's `benchmarkIndex` keeps the phone the same
- [ ] CI runs an older Lighthouse

The network is simulated (Slow 4G, the same everywhere); only the CPU depends on the host.
```

## Collected, then checked

<!-- code: scripts/gates/lighthouse.ts#collect -->

```quiz noindex
Click the line that keeps a noindex page's SEO score from failing on its own noindex.
<!-- code: scripts/gates/lighthouse.ts#collect -->
answer: `const skipped = (page: Page)`

Sign-in is noindex on purpose; skipping `is-crawlable` lets SEO 100 still check their title, description, links and language.
```

## Writing one

- **A new landing page** is a row in `PAGES`: its English path, whether it is indexed, and a performance floor per device just under what three runs in each language measured.
- **A page whose address is a row of the harness's database** gets a placeholder in its path, resolved once before the runs. An audit that only the harness fails (a stand-in image over plain HTTP, say) goes in the page's `harnessOnly` with the reason; an audit the page itself fails is the page's to fix.
- **A score under its floor is the page's to fix:** open its report in `.data/gates/lighthouse/reports` (HTML, one per page and device) and read the audits that cost the points.
- **A floor moves only by a decision,** with the runs that set it.
- **Run some pages:** `LHCI_PAGES=/login pnpm test:lighthouse` (the harness up), `LHCI_RUNS=3` for the best of three.
