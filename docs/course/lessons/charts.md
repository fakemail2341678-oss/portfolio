# Charts

A chart library is large (Recharts is about 100 kB of JavaScript) and draws only in the browser, after measuring its box. Both work against this repository's budgets: the first-load bundle and a layout that never shifts. The kit's charts (`src/components/charts/`) get around both: the server renders a box of the chart's exact size and the numbers as a table, and the library loads in the browser only on a page that shows a chart. This lesson reads the props every chart takes, the four charts, the frame they draw in, and the sparkline that needs no library at all.

## What a chart takes

<!-- code: src/components/charts/types.ts -->

## The charts

<!-- code: src/components/charts/index.tsx -->

The components gallery draws a week of numbers with `<AreaChart label={m.kit_chart_week()} data={week} index="day" series={series} />`: the rows a loader read, the field that names each row, and a series per number. `cartesian-chart.tsx` and `donut-chart.tsx`, the two lazy parts, are where Recharts comes in, with shadcn's chart wrapper (`src/components/ui/chart.tsx`) for the tooltip and the legend; nothing else imports it, so no other module pulls it into a page's bundle.

## The frame

<!-- code: src/components/charts/chart-frame.tsx -->

```quiz chart-reader
What does a screen reader get from an `AreaChart`?
- [ ] The SVG, with a title on each point
- [ ] Nothing: a chart is decorative
- [x] A table of the same numbers, captioned by `label`, in the server's HTML

The drawing is `aria-hidden`; a visually hidden `<table>` holds each row's category and value per series, formatted as the axis is. It is in the server render, so it is there before Recharts loads, and with JavaScript off.
```

## A sparkline

<!-- code: src/components/charts/sparkline.tsx -->

The stat card of the last lesson draws one under its number. `/dev/examples/components` shows every chart.
