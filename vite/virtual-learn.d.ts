/** `virtual:learn`: the Learn page's data, built from the source by vite/learn-plugin.ts (decision 0316). */
declare module "virtual:learn" {
	const learn: import("../src/features/learn/schema").Learn;
	export default learn;
}

/** `virtual:learn-pages`: every route for the devtools' "This page", built by vite/learn-plugin.ts (decision 0317). */
declare module "virtual:learn-pages" {
	const pages: ReadonlyArray<import("../src/features/learn/schema").LearnRoutePage>;
	export default pages;
}

/** `virtual:sikai`: Sikai's course (`docs/course/`, /dev/learn), built from the source by vite/learn-plugin.ts (decision 0449). */
declare module "virtual:sikai" {
	const sikai: import("../src/features/sikai/schema").SikaiData;
	export default sikai;
}
