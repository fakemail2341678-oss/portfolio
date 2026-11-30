import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { VerifyEmailPage } from "@/features/auth/components/verify-email-page";
import { safeRedirectPath } from "@/lib/http/redirect";
import { privateHead } from "@/lib/seo";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/_public/verify-email")({
	// ?redirect= is where "Continue" goes (a section's own start page: Taskline's sign-up sets it).
	validateSearch: z.object({
		error: z.string().max(64).optional().catch(undefined),
		redirect: safeRedirectPath.optional().catch(undefined),
		// Set by the link (verifyLanding): it was opened, and Better Auth found no error.
		verified: z.literal("1").optional().catch(undefined),
	}),
	head: () => privateHead(m.auth_verify_title()),
	component: VerifyEmailPage,
});
