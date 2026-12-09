import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { projectLevel } from "@/server/taskline/access";

/**
 * Property tests of Taskline's access rule (Part 9 Task 123, decision 0351): a caller's level in a
 * project over every combination of their grants, the part of `resolveProject` that needs no database.
 */

const LEVELS = ["none", "read", "comment", "contribute", "edit", "manage"] as const;
const rank = (level: (typeof LEVELS)[number]) => LEVELS.indexOf(level);

describe("Taskline: a caller's level in a project", () => {
	const caller = fc.record({
		sandboxOwner: fc.boolean(),
		admin: fc.constantFrom("manage", "read", null),
		member: fc.option(fc.record({ role: fc.constantFrom("member", "viewer") })),
	});
	const project = fc.record({ visibility: fc.constantFrom("team", "private") });
	const role = fc.constantFrom("lead", "member", "contributor", "viewer", null);

	it("no grant lowers it: a project role, a team place or an admin permission only adds", () => {
		fc.assert(
			fc.property(caller, project, role, (access, target, projectRole) => {
				const level = rank(projectLevel(access, target, projectRole));
				// Nothing at all gives nothing.
				expect(projectLevel({ sandboxOwner: false, admin: null, member: null }, target, null)).toBe("none");
				// Taking any one grant away never raises the level.
				expect(level).toBeGreaterThanOrEqual(rank(projectLevel(access, target, null)));
				expect(level).toBeGreaterThanOrEqual(rank(projectLevel({ ...access, member: null }, target, projectRole)));
				expect(level).toBeGreaterThanOrEqual(rank(projectLevel({ ...access, admin: null }, target, projectRole)));
				expect(level).toBeGreaterThanOrEqual(
					rank(projectLevel({ ...access, sandboxOwner: false }, target, projectRole)),
				);
				// A project role gives at least what the role names.
				if (projectRole === "lead") expect(level).toBe(rank("manage"));
				if (projectRole !== null) expect(level).toBeGreaterThanOrEqual(rank("comment"));
				if (projectRole === "contributor" || projectRole === "member") {
					expect(level).toBeGreaterThanOrEqual(rank(projectRole === "member" ? "edit" : "contribute"));
				}
			}),
		);
	});

	it("a private project is closed to the team: only a role, the sandbox or a permission opens it", () => {
		fc.assert(
			fc.property(caller, (access) => {
				const level = projectLevel(access, { visibility: "private" }, null);
				if (access.sandboxOwner || access.admin === "manage") expect(level).toBe("manage");
				else if (access.admin === "read") expect(level).toBe("read");
				else expect(level).toBe("none");
			}),
		);
	});

	it("`taskline:read` alone never writes, whatever the project", () => {
		fc.assert(
			fc.property(project, (target) => {
				expect(projectLevel({ sandboxOwner: false, admin: "read", member: null }, target, null)).toBe("read");
			}),
		);
	});
});
