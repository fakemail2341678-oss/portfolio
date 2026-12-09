/**
 * A graceful stop on the Node server (decision 0427). On SIGTERM (`docker stop`) or SIGINT, srvx
 * stops taking connections and waits for the requests in flight. Two things kept that from
 * ending cleanly, as a `docker stop` during a slow request on the built server showed:
 * - a keep-alive connection (Traefik keeps them) stayed open after its answer, so the drain
 *   always ran out its 5 s and then cut every connection. While stopping, each answer says
 *   `Connection: close`, and the drain ends with the last request.
 * - the database pool's idle connections kept the process alive for 10 s more, past Docker's
 *   SIGKILL. Nitro's `close` hook (after the drain) runs `shutdown()`: it waits for the
 *   background work, then ends the pool and flushes Sentry (src/server/http/shutdown.ts).
 *
 * Only after a signal: a dev reload closes Nitro too, and keeps its pool.
 */
import { definePlugin } from "nitro";
import { shutdown } from "../http/shutdown";
import { log } from "../log";

const SIGNALS = ["SIGTERM", "SIGINT"] as const;

export default definePlugin((nitroApp) => {
	let stopping = false;
	for (const signal of SIGNALS) {
		process.once(signal, () => {
			stopping = true;
			log("info", "shutting down", { signal });
			// srvx traps both signals unless CI or TEST is set. With no other listener left, the
			// signal does what it did before this plugin listened: it ends the process.
			if (process.listenerCount(signal) === 0) process.kill(process.pid, signal);
		});
	}

	nitroApp.hooks.hook("response", (response) => {
		if (!stopping) return;
		try {
			response.headers.set("connection", "close");
		} catch {
			// A Response with immutable headers (a redirect, a proxied fetch): its connection
			// closes when the drain times out, as before.
		}
	});

	nitroApp.hooks.hook("close", async () => {
		if (!stopping) return;
		const left = await shutdown();
		log("info", "shut down", { backgroundLeft: left });
	});
});
