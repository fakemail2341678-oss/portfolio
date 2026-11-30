import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AccountDeletePage } from "@/features/auth/components/account-delete-page";
import { pageTitle } from "@/lib/seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_authed/account_/delete")({
	validateSearch: z.object({ token: z.string().min(1).max(200).optional().catch(undefined) }),
	head: () => ({ meta: [{ title: pageTitle(m.account_delete_page_title()) }] }),
	component: AccountDeletePage,
});
