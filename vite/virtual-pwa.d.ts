/** `virtual:pwa-build`: the client build's id and each installable section's shell, written by vite/pwa-build.ts (decision 0470). */
declare module "virtual:pwa-build" {
	const build: import("./pwa-build").PwaBuild;
	export default build;
}
