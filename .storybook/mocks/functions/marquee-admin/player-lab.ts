import { fn } from "storybook/test";
import type { LabPlayer, LabSource } from "../../../../src/features/marquee/admin/schema";

// Stand-ins for src/functions/marquee-admin/player-lab.ts.
const sampleSource: LabSource = {
	id: "00000000-0000-4000-8000-000000000001",
	name: { en: "Server 1", ne: "सर्भर १" },
	adapter: "marquee",
	enabled: true,
	sandbox: "none",
};

export const listMarqueeLabSources = fn(async (): Promise<LabSource[]> => [sampleSource]).mockName(
	"listMarqueeLabSources",
);
export const previewMarqueeLabPlayer = fn(
	async (): Promise<LabPlayer> => ({
		url: "/marquee/api/1/movie/550",
		origins: [],
		adapter: "marquee",
		sandbox: "none",
		name: sampleSource.name,
	}),
).mockName("previewMarqueeLabPlayer");
