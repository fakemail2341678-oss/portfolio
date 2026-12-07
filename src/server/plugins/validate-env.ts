/**
 * Nitro runs plugins when the server boots, before handling any request.
 * TanStack Start's SSR handler is loaded lazily on the first request, so validating
 * there would be too late. Doing it here makes `pnpm start` (and a serverless
 * cold start) fail immediately on:
 * - missing or invalid env (importing ../env runs the T3 Env schema), and
 * - a production build with no usable email provider (getEmailProvider throws), and
 * - a production deploy built with VITE_DEV_ROUTES=true (the /dev pages would be live), and
 * - a production deploy whose BETTER_AUTH_URL is http (session cookies would not be Secure).
 */
import { definePlugin } from "nitro";
import { DEV_ROUTES_IN_PRODUCTION, devRoutesInProduction, isProductionDeploy } from "@/lib/env/client-schema";
import { EnvValidationError } from "@/lib/env/shared";
import { getEmailProvider } from "../email/config";
import { insecureAuthUrl, serverEnv } from "../env";

export default definePlugin(() => {
	getEmailProvider();
	// The flag was inlined at build time; VERCEL_ENV and DEPLOY_TARGET are read at boot.
	const deploy = { VERCEL_ENV: process.env.VERCEL_ENV, DEPLOY_TARGET: process.env.DEPLOY_TARGET };
	if (devRoutesInProduction({ VITE_DEV_ROUTES: import.meta.env.VITE_DEV_ROUTES, ...deploy })) {
		throw new EnvValidationError(DEV_ROUTES_IN_PRODUCTION);
	}
	if (isProductionDeploy(deploy) && insecureAuthUrl(serverEnv.BETTER_AUTH_URL)) {
		throw new EnvValidationError("BETTER_AUTH_URL must be https in a production deploy: session cookies need it.");
	}
});
