import { fakeText } from "@tanstack/ai/testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readingOf, readReceipt } from "@/server/kharcha/reader/service";
import { createFakeCloudinary } from "../utils/fake-cloudinary";
import { code } from "../utils/outcome";
import { createTestDb } from "../utils/test-db";
import { caller, insertUsers, uploadReceipt } from "./kharcha-helpers";

/**
 * "Read the receipt" (decision 0378): the model's answer held to what the expense dialog
 * takes, and one reading end to end: the caller's receipt, its picture fetched at a
 * readable size and sent to the model (a fake here), the guest's hourly limit.
 * Who may read which receipt is in the access matrix (kharcha-access.test.ts).
 */

let env: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	env = await createTestDb("admin-1", (db) => insertUsers(db, ["owner"], ["guest"]));
}, 60_000);
afterAll(() => env.close());
beforeEach(() => env.reset());

const cloudinary = createFakeCloudinary();
const today = "2026-11-12";
const answer = {
	isReceipt: true,
	merchant: "  Bhat-Bhateni   Supermarket ",
	title: "Groceries",
	total: 1250.456,
	currency: "npr",
	date: "2026-11-10",
	calendar: "gregorian" as const,
};

describe("readingOf", () => {
	it("keeps what the dialog takes: a known currency, the amount in its digits, a trimmed name", () => {
		expect(readingOf(answer, today)).toEqual({
			merchant: "Bhat-Bhateni Supermarket",
			title: "Groceries",
			amount: 1250.46,
			currency: "NPR",
			spentOn: "2026-11-10",
		});
		expect(readingOf({ ...answer, total: 1250.5, currency: "JPY" }, today).amount).toBe(1251);
	});

	it("drops what it can't use: an unknown currency, a total of nothing, a date ahead or not a date", () => {
		const reading = readingOf({ ...answer, currency: "Rs.", total: -3, date: "2026-11-14" }, today);
		expect(reading).toMatchObject({ currency: null, amount: null, spentOn: null });
		expect(readingOf({ ...answer, date: "10/11/2026" }, today).spentOn).toBeNull();
		expect(readingOf({ ...answer, date: "2026-11-13" }, today).spentOn).toBe("2026-11-13");
	});

	it("converts a Bikram Sambat date itself, never trusting the model to (decision 0478)", () => {
		const bs = { ...answer, calendar: "bikram-sambat" as const };
		expect(readingOf({ ...bs, date: "2083-07-24" }, today).spentOn).toBe("2026-11-10");
		expect(readingOf({ ...bs, date: "2081-8-20" }, today).spentOn).toBe("2024-12-05");
		// Asar 2082 has 32 days, a day no Gregorian month has.
		expect(readingOf({ ...bs, date: "2082-03-32" }, today).spentOn).toBe("2025-07-16");
		// A year past next year's is no Gregorian receipt: read as BS even when called Gregorian.
		expect(readingOf({ ...answer, date: "2081-08-20" }, today).spentOn).toBe("2024-12-05");
		// A BS day that doesn't exist, one ahead of tomorrow, and one from before 2000 read as nothing.
		expect(readingOf({ ...bs, date: "2083-07-31" }, today).spentOn).toBeNull();
		expect(readingOf({ ...bs, date: "2083-08-01" }, today).spentOn).toBeNull();
		expect(readingOf({ ...bs, date: "2050-01-01" }, today).spentOn).toBeNull();
	});

	it("reads nothing off a picture that isn't a receipt", () => {
		expect(readingOf({ ...answer, isReceipt: false }, today)).toEqual({
			merchant: null,
			title: null,
			amount: null,
			currency: null,
			spentOn: null,
		});
	});
});

describe("readReceipt", () => {
	it("sends the receipt's picture, at most 1600 px as a JPEG, and returns the reading", async () => {
		const owner = caller(env.db, "owner", { imageStore: cloudinary.store });
		const id = await uploadReceipt(owner, cloudinary, "pdf");
		const fetched: string[] = [];
		let picture = "";
		const ai = fakeText();
		ai.setResponses([
			({ request }) => {
				const [message] = request.messages;
				const parts = Array.isArray(message?.content) ? message.content : [];
				const image = parts.find((part) => part.type === "image");
				picture = image?.source.type === "data" ? image.source.value : "";
				return { text: JSON.stringify(answer) };
			},
		]);
		const reading = await readReceipt(
			{
				...owner,
				ai,
				fetcher: async (input) => {
					fetched.push(input instanceof Request ? input.url : String(input));
					return new Response(new Uint8Array([255, 216, 255]), { headers: { "content-type": "image/jpeg" } });
				},
			},
			id,
			new Date(`${today}T08:00:00Z`),
		);
		expect(reading.amount).toBe(1250.46);
		expect(fetched).toHaveLength(1);
		expect(fetched[0]).toContain("c_limit,w_1600,h_1600,pg_1,f_jpg,q_80");
		expect(picture).toBe(Buffer.from([255, 216, 255]).toString("base64"));
	});

	it("is NOT_FOUND without uploads or a model, and limits a guest to five an hour", async () => {
		const owner = caller(env.db, "owner", { imageStore: cloudinary.store });
		const id = await uploadReceipt(owner, cloudinary);
		expect(await code(readReceipt({ ...owner, imageStore: null, ai: fakeText() }, id))).toBe("NOT_FOUND");
		expect(await code(readReceipt({ ...owner, ai: null }, id))).toBe("NOT_FOUND");

		const guest = caller(env.db, "guest", { guest: true, imageStore: cloudinary.store });
		const mine = await uploadReceipt(guest, cloudinary);
		const ai = fakeText();
		ai.setResponses(Array.from({ length: 6 }, () => ({ text: JSON.stringify(answer) })));
		const services = {
			...guest,
			ai,
			fetcher: async () => new Response(new Uint8Array([1]), { headers: { "content-type": "image/jpeg" } }),
		};
		const outcomes = [];
		for (let call = 0; call < 6; call++) outcomes.push(await code(readReceipt(services, mine)));
		expect(outcomes).toEqual(["ok", "ok", "ok", "ok", "ok", "RATE_LIMITED"]);
	});
});
