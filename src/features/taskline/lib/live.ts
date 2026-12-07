import type { ProjectLive } from "../types";

/**
 * A project's live channel in the browser (decision 0383), and Taskline's only realtime code: the
 * freshness hook imports this module on open project pages only, so the SDK reaches no other page.
 * It only listens: the token may subscribe to this one channel and nothing else.
 */

export type ProjectLiveHandlers = {
	/**
	 * Something in the project may have changed: read its rev again. Called on each `changed`, and
	 * whenever the channel attaches without its history (the first time, and after a long drop),
	 * since messages may have gone by unheard.
	 */
	onChange: () => void;
	/** Connected, or not: the page polls slowly while it is, quickly while it isn't. */
	onStatus: (connected: boolean) => void;
	/** A fresh token from the server, when the last one runs out. */
	renewToken: () => Promise<string>;
};

/** Opens the channel; the function it resolves to closes it. */
export async function connectProjectLive(live: ProjectLive, handlers: ProjectLiveHandlers): Promise<() => void> {
	const { BaseRealtime, FetchRequest, WebSocketTransport } = await import("ably/modular");
	let first = true;
	const client = new BaseRealtime({
		authCallback: (_params, callback) => {
			if (first) {
				first = false;
				callback(null, live.token);
				return;
			}
			handlers.renewToken().then(
				(token) => callback(null, token),
				(error: unknown) => callback(String(error), null),
			);
		},
		plugins: { FetchRequest, WebSocketTransport },
	});
	client.connection.on((change) => {
		if (change.current === "connected") handlers.onStatus(true);
		else if (change.current !== "connecting") handlers.onStatus(false);
	});
	const channel = client.channels.get(live.channel);
	channel.on("attached", (change) => {
		if (!change.resumed) handlers.onChange();
	});
	try {
		await channel.subscribe("changed", () => handlers.onChange());
	} catch (error) {
		// Not subscribed: a client left open would go on reconnecting for nothing.
		client.close();
		throw error;
	}
	return () => client.close();
}
