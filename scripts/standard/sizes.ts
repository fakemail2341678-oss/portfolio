/**
 * The file-size limit and the files allowed over it (the `file-size` rule; decision 0439).
 *
 * The list only shrinks. A file on it may not grow past its length here; when it shrinks, its
 * length here comes down with it, and when it reaches the limit it leaves the list. Adding a file
 * or raising a length takes a decision. Product entries end in their layer's marker, so
 * `pnpm strip-demo` drops them with the product.
 */

/** The most lines a source file (`src/`, `scripts/`) may have. */
export const FILE_SIZE_LIMIT = 500;

/** The files over the limit when the rule came in (2026-12-09), each with the most lines it may have. */
export const OVERSIZED_FILES: Readonly<Record<string, number>> = {
	"scripts/new-feature.ts": 512,
	"scripts/seed/taskline.ts": 719, // @taskline
	"scripts/strip-demo.ts": 760,
	"src/components/data-table/data-table.tsx": 607,
	"src/features/admin/lib/sections.ts": 576,
	"src/features/chaal/analysis/components/analysis-page.tsx": 626, // @chaal
	"src/features/chaal/events/components/tournament-page.tsx": 645, // @chaal
	"src/features/chaal/game/components/live-game-page.tsx": 597, // @chaal
	"src/features/chaal/players/components/player-page.tsx": 615, // @chaal
	"src/features/chaal/puzzles/components/puzzles-page.tsx": 512, // @chaal
	"src/features/chaal/watch/components/broadcast-page.tsx": 655, // @chaal
	"src/features/kharcha/expenses/components/expense-dialog.tsx": 668, // @kharcha
	"src/features/kharcha/schema.ts": 506, // @kharcha
	"src/features/kharcha/settle/components/settle-dialog.tsx": 513, // @kharcha
	"src/features/kharcha/shell/components/kharcha-shell.tsx": 504, // @kharcha
	"src/features/kharcha/spend/components/spend-page.tsx": 605, // @kharcha
	"src/features/kharcha/types.ts": 807, // @kharcha
	"src/features/marquee/party/hooks/use-party-room.ts": 501, // @marquee
	"src/features/marquee/party/lib/sync.ts": 522, // @marquee
	"src/features/portfolio/schema.ts": 506, // @portfolio
	"src/features/taskline/admin/schema.ts": 508, // @taskline
	"src/features/taskline/automations/components/automation-dialog.tsx": 502, // @taskline
	"src/features/taskline/board/components/board.tsx": 522, // @taskline
	"src/features/taskline/list/components/list-page.tsx": 505, // @taskline
	"src/features/taskline/schema.ts": 649, // @taskline
	"src/features/taskline/timeline/components/timeline.tsx": 661, // @taskline
	"src/features/taskline/types.ts": 1052, // @taskline
	"src/server/chaal/lichess/schemas/players.ts": 595, // @chaal
	"src/server/kharcha/conversations/service.ts": 534, // @kharcha
	"src/server/kharcha/expenses/service.ts": 702, // @kharcha
	"src/server/kharcha/groups/service.ts": 531, // @kharcha
	"src/server/kharcha/guest-data.ts": 546, // @kharcha
	"src/server/marquee/admin/curation.ts": 564, // @marquee
	"src/server/marquee/tmdb/mappers.ts": 650, // @marquee
	"src/server/taskline/admin/projects.ts": 551, // @taskline
	"src/server/taskline/sandbox/seed.ts": 787, // @taskline
	"src/server/taskline/tasks/repository.ts": 630, // @taskline
	"src/server/taskline/tasks/service.ts": 690, // @taskline
	"src/server/taskline/time/service.ts": 548, // @taskline
};
