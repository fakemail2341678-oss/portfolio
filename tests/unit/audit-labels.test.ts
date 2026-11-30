import { describe, expect, it } from "vitest";
import { auditActionLabel } from "@/features/audit/labels";

/** How the dashboard and the log name an audit row's action (src/features/audit/labels.ts). */
describe("auditActionLabel", () => {
	it("names a known action, and shows one no layer names any more as it was recorded", () => {
		expect(auditActionLabel("role.create")).not.toBe("role.create");
		// A row written before `pnpm strip-demo` removed its layer: the dashboard crashed on it.
		expect(auditActionLabel("project.publish-gone")).toBe("project.publish-gone");
	});
});
