import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { m } from "@/paraglide/messages";
import { withMarquee } from "../../../../../.storybook/mocks/marquee";
import { formatTmdbDate } from "../../kit/lib/dates";
import type { TitleProgressData } from "../../library/types";
import type { TitleFacts } from "../types";
import { TitleHero } from "./title-hero";

/**
 * The title page's hero (decision 0235): Play when the title is out and a source can play
 * it; on a title not out yet, "Coming soon" and its date in Play's place, with Trailer and
 * My List as ever (0504). Nobody is signed in to the workshop, so nothing shows as saved.
 */
const meta = {
	title: "Marquee/Title",
	decorators: [withMarquee],
	parameters: { layout: "fullscreen", app: { route: "/app/marquee" } },
} satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const RELEASE = "2027-03-18";

const TITLE: TitleFacts = {
	media: "movie",
	id: 11,
	slug: "frontier-radio",
	title: "Frontier Radio",
	year: 2027,
	poster: null,
	backdrop: null,
	overview: "A night operator keeps a dead station on the air.",
	genres: [18],
	rating: 0,
	tagline: "Broadcasting to nobody, for now.",
	runtime: 112,
	seasons: null,
	certification: null,
	originalTitle: "Frontier Radio",
	originalLanguage: "English",
	originalLanguageCode: "en",
	logo: null,
	votes: 0,
	status: "Post Production",
	releaseDate: RELEASE,
	lastAirDate: null,
	episodes: null,
	next: null,
	latest: null,
	spokenLanguages: ["English"],
	networks: [],
	companies: [],
	countries: [],
	budget: 0,
	revenue: 0,
	ratings: [],
	alternativeTitles: [],
	keywords: [],
	links: { imdb: null, wikidata: null, facebook: null, instagram: null, twitter: null, homepage: null },
	collection: null,
};
const PROGRESS: TitleProgressData = { cta: null, share: null, episodes: [] };
const VIDEOS = [{ key: "dQw4w9WgXcQ", name: "Official Trailer", type: "Trailer" }];

/** Out, with a source to play it: Play leads the actions. */
export const Released: Story = {
	render: () => (
		<TitleHero
			title={{ ...TITLE, year: 2024, releaseDate: "2024-05-02", status: "Released", rating: 7.4, votes: 812 }}
			imageBase="https://image.tmdb.org/t/p"
			released
			playable
			progress={PROGRESS}
			videos={VIDEOS}
		/>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByTestId("title-play")).toBeVisible();
		await expect(canvas.queryByTestId("title-coming")).toBeNull();
	},
};

/** Not out yet: "Coming soon · 18 Mar 2027" where Play would be; Trailer and My List stay. */
export const ComingSoon: Story = {
	render: () => (
		<TitleHero
			title={TITLE}
			imageBase="https://image.tmdb.org/t/p"
			released={false}
			playable={false}
			progress={PROGRESS}
			videos={VIDEOS}
		/>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.getByTestId("title-coming")).toHaveTextContent(
			m.marquee_coming_soon_on({ date: formatTmdbDate(RELEASE) }),
		);
		await expect(canvas.queryByTestId("title-play")).toBeNull();
		await expect(canvas.getByTestId("title-trailer")).toBeVisible();
		await expect(canvas.getByTestId("list-toggle")).toBeVisible();
	},
};

/** Not out and no date on TMDB: neither Play nor "Coming soon" (many old titles are undated too, 0505). */
export const Undated: Story = {
	render: () => (
		<TitleHero
			title={{ ...TITLE, year: null, releaseDate: null }}
			imageBase="https://image.tmdb.org/t/p"
			released={false}
			playable={false}
			progress={PROGRESS}
			videos={[]}
		/>
	),
	play: async ({ canvasElement }) => {
		const canvas = within(canvasElement);
		await expect(canvas.queryByTestId("title-coming")).toBeNull();
		await expect(canvas.queryByTestId("title-play")).toBeNull();
	},
};
