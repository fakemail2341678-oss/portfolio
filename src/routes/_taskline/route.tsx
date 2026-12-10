import { createFileRoute } from "@tanstack/react-router";
import { TASKLINE_BRAND, tasklineTitle } from "@/features/taskline/lib/brand";
import { TasklinePublicNotFound, TasklineSection } from "@/features/taskline/shell/components/section";
import { fontPreloads } from "@/lib/fonts";
import { NOINDEX } from "@/lib/seo";
import { getLocale } from "@/paraglide/runtime";

/**
 * Taskline at /app/taskline (docs/guides/taskline.md, decision 0208): a product of its
 * own inside the app. Its brand (the accent on <html>, its icons and manifest), its
 * title suffix, and noindex for every page but the landing (whose seo() overrides it).
 * Its frames are the children's: the public one (landing, sign-in, sign-up) and the
 * signed-in shell (`_shell`).
 */
export const Route = createFileRoute("/_taskline")({
	// Installable: its service worker keeps its shell and the pages it served (decision 0470).
	staticData: { brand: TASKLINE_BRAND, worker: "/app/taskline/sw.js" },
	head: () => ({ meta: [{ title: tasklineTitle() }, NOINDEX], links: fontPreloads(getLocale()) }),
	// A layout's notFoundComponent replaces the layout, so it brings the frame itself.
	notFoundComponent: TasklinePublicNotFound,
	component: TasklineSection,
});
