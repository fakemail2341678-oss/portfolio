import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { ResetPasswordPage } from "@/features/auth/components/reset-password-page";
import { privateHead } from "@/lib/seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_public/reset-password")({
	validateSearch: z.object({
		token: z.string().max(512).optional().catch(undefined),
		error: z.string().max(64).optional().catch(undefined),
		// The router parses `invite=1` as the number 1 (like ?emailChanged=1 on /account).
		invite: z.literal(1).optional().catch(undefined),
	}),
	head: ({ match }) => privateHead(match.search.invite ? m.auth_invite_title() : m.auth_reset_title()),
	component: ResetPasswordPage,
});
