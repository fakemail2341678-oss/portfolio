# The products' layers

Layers sit on the core, each in its own folders. A product has a prefix for its tables, a shell, a kit and an admin, its own guards, and an access test that lists every function (`tests/server/<product>-access.test.ts`). A layer's code in shared files sits between strip markers, so `pnpm strip-demo` can remove it.

- **Taskline** at `/app/taskline`, tables `tl_`: `docs/guides/taskline.md`. <!-- @taskline -->
- **Marquee** at `/app/marquee`, tables `pd_`: `docs/guides/marquee.md`. <!-- @marquee -->
- **Chaal** at `/app/chaal`, tables `ch_`: `docs/guides/chaal.md`. <!-- @chaal -->
- **Kharcha** at `/app/kharcha`, tables `kh_`: `docs/guides/kharcha.md`. <!-- @kharcha -->
- **The portfolio** at `/`: `docs/guides/portfolio.md`. <!-- @portfolio -->
- **The showcase apps** at `/apps`: `docs/guides/apps.md`. <!-- @apps -->
