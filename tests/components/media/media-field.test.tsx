// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { ImageAsset } from "@/features/attachments/schema";
import { MediaField } from "@/features/media/components/media-field";
import { SESSION_KEY, type Session } from "@/lib/session";
import { renderField } from "../forms/harness";

/** A form's media-library field (src/features/media/components/media-field.tsx). */

const asset = (id: string): ImageAsset => ({
	id,
	alt: { en: "A cover", ne: "" },
	format: "png",
	url: `/${id}.png`,
	width: 1600,
	height: 900,
	full: { src: `/${id}.png`, srcSet: `/${id}.png 1600w` },
	cover: { src: `/${id}.png`, srcSet: `/${id}.png 1600w` },
	thumb: `/${id}.png`,
	og: `/${id}.png`,
});

/** A signed-in user who may browse the library. */
function Browser({ children }: { children: ReactNode }) {
	const client = new QueryClient();
	const session: Session = {
		user: { id: "u1", email: "u@example.com", name: "U", role: "user", twoFactorEnabled: false },
		permissions: ["media:read"],
	};
	client.setQueryData(SESSION_KEY, session);
	return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("MediaField", () => {
	it("a single image can be replaced: its button stays on while it holds one", () => {
		renderField(<MediaField label="Cover" max={1} />, {
			defaultValue: [{ id: "a", preview: asset("a") }],
			schema: z.array(z.unknown()),
			wrapper: Browser,
		});
		expect(screen.getByRole("button", { name: "Replace" })).toBeEnabled();
	});

	it("a full list has no room for another", () => {
		renderField(<MediaField label="Gallery" max={2} />, {
			defaultValue: [
				{ id: "a", preview: asset("a") },
				{ id: "b", preview: asset("b") },
			],
			schema: z.array(z.unknown()),
			wrapper: Browser,
		});
		expect(screen.getByRole("button", { name: /library/i })).toBeDisabled();
	});
});
