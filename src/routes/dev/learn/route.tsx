import { createFileRoute, Outlet } from "@tanstack/react-router";
import { staticCrumb } from "@/lib/breadcrumbs";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/dev/learn")({
	staticData: { breadcrumb: staticCrumb(m.learn_title) },
	component: Outlet,
});
