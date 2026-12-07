/**
 * GET /app/taskline/sw.js and /app/kharcha/sw.js (vite.config.ts, nitro.routes): the service
 * worker that shows a product's push notifications (decision 0380, src/server/push/worker.ts).
 * At the product's own path, so its scope is the product's pages; one script for every product,
 * since what a push shows comes in the push. A 404 while push isn't configured (no VAPID keys).
 */
import { AppError } from "@/lib/errors";
import { defineApiRoute } from "../http/api-route";
import { vapidKeys } from "../push/service";
import { PUSH_WORKER } from "../push/worker";

export default defineApiRoute({
	name: "push-worker",
	methods: ["GET"],
	handler: () => {
		if (!vapidKeys()) throw new AppError("NOT_FOUND", "Push is not configured");
		return new Response(PUSH_WORKER, {
			headers: {
				"content-type": "text/javascript; charset=utf-8",
				// The browser checks a worker for updates itself; this keeps a changed worker from waiting a day.
				"cache-control": "public, max-age=0, must-revalidate",
				// The worker's own policy: it loads nothing but the notification's icon, from this site.
				"content-security-policy": "default-src 'self'",
			},
		});
	},
}).nitro;
