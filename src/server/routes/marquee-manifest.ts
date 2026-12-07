/**
 * GET /app/marquee/manifest.webmanifest and /ne/app/marquee/manifest.webmanifest
 * (vite.config.ts, nitro.routes): Marquee's manifest in that language
 * (src/server/marquee/manifest.ts). A Nitro route for the reason ./manifest.ts gives.
 */
import { defineApiRoute } from "../http/api-route";
import { marqueeManifest } from "../marquee/manifest";
import { manifestResponse } from "../seo/manifest";

export default defineApiRoute({
	name: "marquee-manifest",
	methods: ["GET"],
	handler: ({ locale }) => manifestResponse(marqueeManifest(locale)),
}).nitro;
