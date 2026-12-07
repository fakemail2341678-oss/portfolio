// @vitest-environment jsdom
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ThreadsSidebar } from "@/features/kharcha/threads/components/threads-sidebar";
import { sampleKharchaPeople, sampleKharchaSession } from "../../../.storybook/mocks/kharcha";
import { renderInRouter } from "../../utils/render-in-router";

/**
 * The list of pages beside a thread (decision 0330): People's answer, latest first, the open
 * page marked, an unread page said in words, and the search and filters narrowing it in the
 * browser. The functions modules are replaced: they import server code only Start's compiler strips.
 */
vi.mock("@/functions/kharcha/threads", () => ({ listKharchaPeople: vi.fn(async () => sampleKharchaPeople) }));
vi.mock("@/functions/kharcha/budgets", () => ({}));
vi.mock("@/functions/kharcha/conversations", () => ({}));
vi.mock("@/functions/kharcha/expenses", () => ({}));
vi.mock("@/functions/kharcha/friends", () => ({}));
vi.mock("@/functions/kharcha/groups", () => ({}));
vi.mock("@/functions/kharcha/insights", () => ({}));
vi.mock("@/functions/kharcha/invites", () => ({}));
vi.mock("@/functions/kharcha/join", () => ({}));
vi.mock("@/functions/kharcha/lists", () => ({}));
vi.mock("@/functions/kharcha/me", () => ({}));
vi.mock("@/functions/kharcha/payments", () => ({}));
vi.mock("@/functions/kharcha/receipts", () => ({}));
vi.mock("@/functions/kharcha/recurring", () => ({}));
vi.mock("@/functions/kharcha/settle", () => ({}));
vi.mock("@/functions/kharcha/spend", () => ({}));

const rows = () => screen.getAllByTestId("kharcha-threads-row");
const names = () => rows().map((row) => within(row).getByTestId("kharcha-threads-name").textContent);

const setup = async () => {
	const rendered = await renderInRouter(<ThreadsSidebar current="g:g-trip" />, {
		path: "/app/kharcha/g/g-trip",
		session: sampleKharchaSession,
	});
	await waitFor(() => expect(rows().length).toBeGreaterThan(0));
	return rendered;
};

describe("Kharcha's list of pages beside a thread", () => {
	it("lists every group and friend, latest first, the open page marked and its unread lines said", async () => {
		await setup();
		const listed = names();
		expect(listed.slice(0, 2)).toEqual(["Pokhara trip", "Asha"]);
		expect(listed).toHaveLength(sampleKharchaPeople.groups.length + sampleKharchaPeople.friends.length);
		const current = rows().find((row) => row.getAttribute("aria-current") === "page");
		expect(current?.textContent).toContain("Pokhara trip");
		expect(within(current as HTMLElement).getByText("3 unread")).toBeInTheDocument();
	});

	it("narrows by name, to the unsettled and to the groups, in the browser", async () => {
		const { user } = await setup();
		await user.type(screen.getByTestId("kharcha-threads-search"), "flat");
		expect(names()).toEqual(["Flat 3B"]);
		await user.clear(screen.getByTestId("kharcha-threads-search"));

		await user.click(screen.getByRole("radio", { name: "Unsettled" }));
		expect(names()).not.toContain("Flat 3B");
		expect(names()).not.toContain("Sita");
		expect(screen.getByRole("radio", { name: "Unsettled" })).toBeChecked();

		// One Tab stop: the arrows go from one choice to the next (Task 115a).
		await user.keyboard("{ArrowRight}");
		expect(screen.getByRole("radio", { name: "Groups" })).toBeChecked();
		expect(names()).toEqual(["Pokhara trip", "Flat 3B"]);

		await user.type(screen.getByTestId("kharcha-threads-search"), "nobody");
		expect(screen.queryAllByTestId("kharcha-threads-row")).toHaveLength(0);
		expect(screen.getByText("Nobody here matches.")).toBeInTheDocument();
	});
});
