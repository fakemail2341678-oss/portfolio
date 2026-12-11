import { sourceOf } from "../source.ts"; // @chaal
import type { ProjectRecord } from "../types.ts";

/** Chaal (Part 7): the numbers are decision 0276's, Lighthouse on a phone and the engine in desktop Chrome. */
export const chaal = {
	slug: "chaal",
	title: "Chaal",
	client: { en: "Own product", ne: "आफ्नै प्रोडक्ट" },
	year: 2026,
	disciplines: ["product", "frontend", "backend"],
	role: { en: "Design and engineering", ne: "डिजाइन र इन्जिनियरिङ" },
	duration: { en: "Built in 2026", ne: "२०२६ मा बनेको" },
	summary: {
		en: "A chess app on the Lichess API: play the computer or people online, puzzles, analysis with Stockfish running in the browser, and Lichess TV.",
		ne: "लिचेस एपीआईमा चेस एप: कम्प्युटर वा अनलाइन मानिससँग खेल, पजल, ब्राउजरमै चल्ने स्टकफिससँग विश्लेषण, र लिचेस टिभी।",
	},
	stack: ["TanStack Start", "React", "Lichess API", "Stockfish", "PostgreSQL", "Drizzle"],
	featured: true,
	cover: { motif: "signal", glyph: "C" },
	appSlug: "chaal", // @apps
	links: [],
	// chaal:start
	source: sourceOf(
		"src/features/chaal",
		"docs/guides/chaal.md",
		"docs/decisions/07-chaal.md#0254-chaal-is-a-layer-that-connects-lichess-to-a-session",
	),
	// chaal:end
	metrics: [
		{ value: 98, format: "number", label: { en: "Lighthouse on a phone, the home", ne: "फोनमा लाइटहाउस, गृह" } },
		{ value: 138, format: "ms", label: { en: "Until the engine is ready", ne: "इन्जिन तयार हुन लाग्ने समय" } },
		{
			value: 180,
			format: "ms",
			label: { en: "Stockfish to depth 16, from the start", ne: "सुरुको स्थितिबाट स्टकफिस गहिराइ १६ सम्म" },
		},
	],
	body: [
		{
			kind: "chapter",
			title: { en: "What it is", ne: "यो के हो" },
			body: [
				{
					en: "Chaal plays against Stockfish on your own device or over the board with a friend, and, once you connect a Lichess account, against people online. It has the daily puzzle and training by theme, an analysis board, players, broadcasts and Lichess TV.",
					ne: "चालले तपाईंकै डिभाइसमा स्टकफिससँग वा साथीसँग एउटै बोर्डमा खेलाउँछ, र लिचेस खाता जोडेपछि अनलाइन मानिससँग पनि। यसमा दैनिक पजल र विषयअनुसार अभ्यास, विश्लेषण बोर्ड, खेलाडी, प्रसारण र लिचेस टिभी छन्।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "How it is built", ne: "कसरी बनाइएको छ" },
			body: [
				{
					en: "Every call to Lichess goes through one client that queues calls per lane, shares a cooldown when Lichess asks it to wait, and checks every answer against a schema. A user's token is opened in one place, which checks the feature and its scopes first. Stockfish runs in a worker under the site's strict content security policy.",
					ne: "लिचेसमा हरेक कल एउटै क्लाइन्टबाट जान्छ, जसले लेनअनुसार कल लाइनमा राख्छ, लिचेसले पर्खन भन्दा साझा विश्राम लिन्छ, र हरेक जवाफ स्किमासँग जाँच्छ। प्रयोगकर्ताको टोकन एउटै ठाउँमा खोलिन्छ, जसले पहिले सुविधा र अनुमति जाँच्छ। स्टकफिस साइटको कडा सामग्री सुरक्षा नीतिभित्र वर्करमा चल्छ।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "The board first", ne: "पहिले बोर्ड" },
			body: [
				{
					en: "The six play pages share one layout. On a laptop the board takes the window's height, with the players, their clocks, the moves and labelled actions beside it. The play hub starts a game in one tap and remembers the last choices in the browser.",
					ne: "खेल्ने छवटै पेजको लेआउट एउटै छ। ल्यापटपमा बोर्डले झ्यालको पूरै उचाइ लिन्छ, र छेउमै खेलाडी, तिनका घडी, चालहरू र नाम लेखिएका बटनहरू हुन्छन्। खेल्ने हबले एकै ट्यापमा खेल सुरु गर्छ र पछिल्ला रोजाइ ब्राउजरमै सम्झन्छ।",
				},
			],
		},
		{
			kind: "chapter",
			title: { en: "Within Lichess's limits", ne: "लिचेसको सीमाभित्र" },
			body: [
				{
					en: "Only one tab opens Lichess's event stream for a token, and that tab also reads the games in progress, because the stream never says that a move was made. Public live data, such as Lichess TV and a game being played, the browser reads from Lichess itself, after a first paint the server read through its cache.",
					ne: "एउटा टोकनका लागि लिचेसको इभेन्ट स्ट्रिम एउटा ट्याबले मात्र खोल्छ, र त्यही ट्याबले चलिरहेका खेलहरू पनि पढ्छ, किनभने स्ट्रिमले चाल चलियो भनेर कहिल्यै भन्दैन। लिचेस टिभी र चलिरहेको खेलजस्ता सार्वजनिक लाइभ डाटा ब्राउजरले लिचेसबाटै पढ्छ, सर्भरले आफ्नो क्यासबाट पढेको पहिलो दृश्यपछि।",
				},
			],
		},
		{
			kind: "screens",
			shots: [
				{ screen: "chaal-home", caption: { en: "The home", ne: "गृह" } },
				{ screen: "chaal-puzzle", caption: { en: "The puzzle page", ne: "पजल पेज" } },
				{ screen: "chaal-analysis", caption: { en: "The analysis board, after 1. e4", ne: "विश्लेषण बोर्ड, १. e4 पछि" } },
			],
		},
	],
} satisfies ProjectRecord;
