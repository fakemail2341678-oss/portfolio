// @vitest-environment jsdom

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageSection, StatGrid } from "@/components/page/page-section";

/** The admin overviews' parts (decision 0313): a section named by its heading, and rows of stat cards. */
describe("PageSection", () => {
	it("is a region named by its <h2>, shown or for screen readers only", () => {
		render(
			<>
				<PageSection title="Weeks" panel data-testid="weeks">
					chart
				</PageSection>
				<PageSection title="Totals" hideTitle>
					cards
				</PageSection>
			</>,
		);
		const weeks = screen.getByRole("region", { name: "Weeks" });
		expect(weeks).toHaveClass("rounded-lg", "border");
		expect(weeks).toHaveAttribute("data-testid", "weeks");
		expect(within(weeks).getByRole("heading", { level: 2 })).toHaveClass("text-heading");
		const totals = screen.getByRole("region", { name: "Totals" });
		expect(totals).not.toHaveClass("border");
		expect(within(totals).getByRole("heading", { level: 2 })).toHaveClass("sr-only");
	});

	it("puts its actions on the title's line", () => {
		render(
			<PageSection title="API" actions={<span>OK</span>}>
				calls
			</PageSection>,
		);
		const heading = screen.getByRole("heading", { name: "API" });
		expect(heading.parentElement).toContainElement(screen.getByText("OK"));
	});
});

describe("StatGrid", () => {
	it("lays out two then four columns, or three", () => {
		const { container } = render(
			<>
				<StatGrid>a</StatGrid>
				<StatGrid columns={3}>b</StatGrid>
			</>,
		);
		const [four, three] = Array.from(container.children);
		expect(four).toHaveClass("sm:grid-cols-2", "lg:grid-cols-4");
		expect(three).toHaveClass("sm:grid-cols-3");
	});
});
