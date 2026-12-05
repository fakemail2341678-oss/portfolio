import { beforeEach, describe, expect, it, vi } from "vitest";
import { runInRequestScope } from "@/server/http/request-scope";

const publishAbly = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/server/realtime/ably", async (original) => ({
	...(await original<typeof import("@/server/realtime/ably")>()),
	publishAbly,
}));
vi.mock("@/server/env", async (original) => {
	const env = await original<typeof import("@/server/env")>();
	return { ...env, serverEnv: { ...env.serverEnv, TASKLINE_REALTIME_KEY: "app.key:secret" } };
});

const { liveChannel, noteProjectChange, projectLive } = await import("@/server/taskline/live");

beforeEach(() => publishAbly.mockClear());

/** Live boards (decision 0383): a change is published once the request has answered, once per project. */
describe("Taskline's live channel", () => {
	it("publishes `changed` once per project, after the answer, not while the request runs", async () => {
		await runInRequestScope(async () => {
			noteProjectChange(["p1"]);
			noteProjectChange(["p1", "p2"]);
			expect(publishAbly).not.toHaveBeenCalled();
			return new Response("ok");
		});
		await vi.waitFor(() => expect(publishAbly).toHaveBeenCalledTimes(2));
		expect(publishAbly.mock.calls).toEqual([
			["app.key:secret", liveChannel("p1"), { name: "changed" }],
			["app.key:secret", liveChannel("p2"), { name: "changed" }],
		]);
	});

	it("publishes nothing outside a request", async () => {
		noteProjectChange(["p1"]);
		await Promise.resolve();
		expect(publishAbly).not.toHaveBeenCalled();
	});

	it("gives a page a token that may only subscribe to its project's channel", async () => {
		const live = await projectLive("p1", 1_000_000);
		expect(live?.channel).toBe("taskline-project:p1");
		const claims = JSON.parse(Buffer.from(live?.token.split(".")[1] ?? "", "base64url").toString());
		expect(JSON.parse(claims["x-ably-capability"])).toEqual({ "taskline-project:p1": ["subscribe"] });
		expect(claims["x-ably-clientId"]).toBeUndefined();
	});
});
