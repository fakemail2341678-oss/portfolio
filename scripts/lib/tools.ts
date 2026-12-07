/**
 * The pinned binaries some gates run that are not npm packages (decision 0399): `pnpm tools:install`
 * fetches each into `.data/tools/`, checks its SHA-256 against the value here, and the gates runner
 * (scripts/gates.ts) finds it there. To move a tool to a new version, change its version, URLs and
 * checksums together (each project publishes a checksums file beside its downloads).
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

/** A pinned binary a gate needs. */
export type Tool = "k6" | "gitleaks" | "osv-scanner";

/** One platform's download: the file, its SHA-256, and how the binary is packed in it. */
export type ToolDownload = { url: string; sha256: string; packed: "zip" | "tar.gz" | "bare" };

/** The platforms the tools are pinned for: the owner's Windows laptop and CI's Linux runners (x64). */
export type ToolPlatform = "win32" | "linux";

/** Each tool's version and download per platform. */
export const TOOLS: Record<Tool, { version: string } & Record<ToolPlatform, ToolDownload>> = {
	k6: {
		version: "2.4.0",
		win32: {
			url: "https://github.com/grafana/k6/releases/download/v2.4.0/k6-v2.4.0-windows-amd64.zip",
			sha256: "aaa90b3afc336faf90172c7addf45c4f41305f6f188e3d564f79466e80ac68e3",
			packed: "zip",
		},
		linux: {
			url: "https://github.com/grafana/k6/releases/download/v2.4.0/k6-v2.4.0-linux-amd64.tar.gz",
			sha256: "5a5ecf23529ccf93135bc7e5b0c1cd5126ecf5f2672e22eed1556a0ab74abb87",
			packed: "tar.gz",
		},
	},
	// The version security.yml installs in CI.
	gitleaks: {
		version: "8.30.1",
		win32: {
			url: "https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_windows_x64.zip",
			sha256: "d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e",
			packed: "zip",
		},
		linux: {
			url: "https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz",
			sha256: "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb",
			packed: "tar.gz",
		},
	},
	"osv-scanner": {
		version: "2.7.1",
		win32: {
			url: "https://github.com/google/osv-scanner/releases/download/v2.7.1/osv-scanner_windows_amd64.exe",
			sha256: "7121dcf420aefbbf89a7f0050c4d3094e079ff93afd334dfc96f16b02ec85800",
			packed: "bare",
		},
		linux: {
			url: "https://github.com/google/osv-scanner/releases/download/v2.7.1/osv-scanner_linux_amd64",
			sha256: "fb7dab19a8bd9bbe5c3189f09d4b7ee1820c9553a23bac202648a56efd2f6ee8",
			packed: "bare",
		},
	},
};

/** Where `pnpm tools:install` puts the binaries. */
export const TOOLS_DIR = path.join(".data", "tools");

/** This machine's platform, when the tools are pinned for it. */
export function toolPlatform(): ToolPlatform | undefined {
	if (process.arch !== "x64") return undefined;
	return process.platform === "win32" || process.platform === "linux" ? process.platform : undefined;
}

/** The installed binary's path (it may not exist yet). */
export function toolPath(tool: Tool): string {
	return path.join(TOOLS_DIR, process.platform === "win32" ? `${tool}.exe` : tool);
}

/** The file beside the binary that records which version was installed. */
export function toolVersionFile(tool: Tool): string {
	return path.join(TOOLS_DIR, `${tool}.version`);
}

/** True when the pinned version of the tool is installed. */
export function hasTool(tool: Tool): boolean {
	const versionFile = toolVersionFile(tool);
	return (
		existsSync(toolPath(tool)) &&
		existsSync(versionFile) &&
		readFileSync(versionFile, "utf8").trim() === TOOLS[tool].version
	);
}
