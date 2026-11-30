import { describe, expect, it } from "vitest";
import { isCharacterShortcut, SHORTCUT_KEYS } from "@/lib/shortcuts";
import { parsePreferences } from "@/lib/stores/preferences";

/** The key map (decision 0311) and what the single-key preference turns off (WCAG 2.1.4). */
describe("the key map", () => {
	it("gives each job its own keys", () => {
		const keys = Object.values(SHORTCUT_KEYS).map((value) => JSON.stringify(value));
		expect(new Set(keys).size).toBe(keys.length);
	});

	it("leaves a way to the shortcuts dialog with single keys off", () => {
		expect(isCharacterShortcut(SHORTCUT_KEYS.help)).toBe(true);
		expect(isCharacterShortcut(SHORTCUT_KEYS.helpAnywhere)).toBe(false);
	});

	it("knows which jobs are character keys", () => {
		const character = Object.entries(SHORTCUT_KEYS)
			.filter(([, keys]) => isCharacterShortcut(keys))
			.map(([action]) => action);
		expect(character.sort()).toEqual(["create", "edit", "help", "home", "next", "previous", "search"]);
	});
});

describe("isCharacterShortcut", () => {
	it.each([
		["C", true],
		["/", true],
		["Shift+?", true],
		["Shift+C", true],
		["[KeyW]", true],
		["Mod+K", false],
		["Alt+ArrowUp", false],
		["Control+Enter", false],
		["Escape", false],
		["ArrowLeft", false],
		["Home", false],
		["F1", false],
		["Mod+/", false],
	])("%s is %s", (keys, expected) => {
		expect(isCharacterShortcut(keys as never)).toBe(expected);
	});

	it("a sequence of letters is one, a chord written as an object too", () => {
		expect(isCharacterShortcut(["G", "H"])).toBe(true);
		expect(isCharacterShortcut({ key: "z" })).toBe(true);
		expect(isCharacterShortcut({ key: "k", mod: true })).toBe(false);
		expect(isCharacterShortcut({ code: "KeyW" })).toBe(true);
	});
});

describe("the single-key preference", () => {
	it("is on unless its cookie says off", () => {
		expect(parsePreferences({}).singleKeys).toBe(true);
		expect(parsePreferences({ "single-keys": "on" }).singleKeys).toBe(true);
		expect(parsePreferences({ "single-keys": "off" }).singleKeys).toBe(false);
	});
});
