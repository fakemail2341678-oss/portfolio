import { describe, expect, it, vi } from "vitest";
import { type UploadTransport, uploadImage } from "@/features/attachments/lib/upload";

/** One image's upload (src/features/attachments/lib/upload.ts): a cancel at any step ends it. */

const png = () => new File([new Uint8Array(64)], "cover.png", { type: "image/png" });

/** A transport whose signature arrives when the test says, and whose confirm records its calls. */
const transport = () => {
	let signed: () => void = () => {};
	const confirm = vi.fn<UploadTransport["confirm"]>();
	const asked = vi.fn();
	const value: UploadTransport = {
		permission: null,
		settings: { queryKey: ["uploads"], queryFn: async () => ({ enabled: true }) },
		sign: () =>
			new Promise((resolve) => {
				asked();
				signed = () =>
					resolve({
						url: "https://upload.test/",
						fields: {},
						publicId: "app/test-crud/x",
						maxBytes: 1_000_000,
						formats: ["png"],
					});
			}),
		confirm,
		discard: vi.fn(),
	};
	return { value, confirm, asked, sign: () => signed() };
};

describe("uploadImage", () => {
	it("cancelled while its signature is on its way: nothing is sent, nothing is recorded", async () => {
		const open = vi.fn();
		vi.stubGlobal(
			"XMLHttpRequest",
			class {
				upload = {};
				open = open;
				send() {}
			},
		);
		const uploads = transport();
		const controller = new AbortController();
		const upload = uploadImage(png(), "test-crud", { signal: controller.signal, transport: uploads.value });
		await vi.waitFor(() => expect(uploads.asked).toHaveBeenCalled());
		controller.abort();
		uploads.sign();
		await expect(upload).rejects.toMatchObject({ name: "AbortError" });
		expect(open).not.toHaveBeenCalled();
		expect(uploads.confirm).not.toHaveBeenCalled();
		vi.unstubAllGlobals();
	});
});
