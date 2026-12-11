/**
 * The demo content's shapes (`pnpm db:seed portfolio` writes it, decision 0176).
 * Written for people: case-study blocks without ids, article bodies as typed
 * prose blocks. scripts/seed/portfolio.ts turns them into the database's
 * shape (block ids, rich-text HTML per language). Type imports only: Node runs this.
 */
import type { PortfolioScreen } from "../../../src/features/portfolio/constants.ts";

/** A text in both languages. */
export type Localized = { en: string; ne: string };

/** A project's headline number with its label. */
export type MetricRecord = {
	value: number;
	format: "number" | "compact" | "percent" | "multiplier" | "plus" | "ms" | "seconds";
	label: Localized;
};

/** The portfolio's owner: name, roles, bio and links, in both locales. */
export type ProfileRecord = {
	name: Localized;
	initials: string;
	role: Localized;
	location: Localized;
	timezone: string;
	email: string;
	availability: { status: "open" | "limited" | "closed"; note: Localized };
	headline: Localized[];
	intro: Localized;
	manifesto: Localized;
	bio: Localized[];
	principles: Array<{ title: Localized; body: Localized }>;
	impact: MetricRecord[];
	socials: Array<{ network: string; handle: string; href: string }>;
	toolbox: string[];
	since: number;
	updated: number;
};

type CodeBlock = {
	kind: "code";
	language: "ts" | "tsx" | "sql" | "bash" | "css";
	caption?: Localized;
	code: string;
};
type QuoteBlock = { kind: "quote"; text: Localized; cite?: string };

/** One block of a case study's body. */
export type CaseStudyBlock =
	| { kind: "chapter"; title: Localized; body: Localized[] }
	| QuoteBlock
	| CodeBlock
	| {
			kind: "architecture";
			caption: Localized;
			nodes: Array<{ id: string; label: Localized; detail: string; tier: "client" | "edge" | "service" | "data" }>;
			edges: Array<[string, string]>;
	  }
	| { kind: "gallery"; captions: Localized[] }
	/** Screenshots of the products (pnpm portfolio:screens, decision 0342). */
	| { kind: "screens"; shots: Array<{ screen: PortfolioScreen; caption: Localized }> };

/** A case study's links into the public repository: https addresses, or empty where there is none. */
export type ProjectSource = { code: string; guide: string; decision: string };

/** A project (a case study) as the seed writes it. */
export type ProjectRecord = {
	slug: string;
	title: string;
	client: Localized;
	year: number;
	disciplines: Array<"product" | "frontend" | "backend" | "platform" | "ai">;
	role: Localized;
	duration: Localized;
	summary: Localized;
	stack: string[];
	featured: boolean;
	// apps:start
	/** The product the case study opens ("Try the app"): taskline, kharcha, chaal or marquee, or an /apps slug. */
	appSlug?: string;
	// apps:end
	cover: { motif: "grid" | "orbit" | "waves" | "blocks" | "type" | "terrain" | "signal"; glyph: string };
	links: Array<{ label: Localized; href: string }>;
	/** Where its code, guide and decision are (./source.ts); left out where its layer was stripped. */
	source?: ProjectSource;
	metrics: MetricRecord[];
	body: CaseStudyBlock[];
};

/** One block of a journal post's body. */
export type ProseBlock =
	| { kind: "paragraph"; text: Localized }
	| { kind: "heading"; text: Localized }
	| QuoteBlock
	| CodeBlock
	| { kind: "list"; items: Localized[] };

/** A journal post as the seed writes it. */
export type PostRecord = {
	slug: string;
	title: Localized;
	excerpt: Localized;
	/** YYYY-MM-DD. */
	publishedAt: string;
	tags: string[];
	body: ProseBlock[];
};

/** A job or role on the about page's timeline. */
export type ExperienceRecord = {
	id: string;
	company: string;
	role: Localized;
	/** YYYY-MM. */
	start: string;
	/** null: the current position. */
	end: string | null;
	location: Localized;
	summary: Localized;
};

/** A capability card: title, summary and skills. */
export type CapabilityRecord = { id: string; title: Localized; summary: Localized; skills: string[] };
/** A step of the working process with what it produces. */
export type ProcessStepRecord = { id: string; title: Localized; body: Localized; outputs: Localized[] };
/** A testimonial: the quote and who said it. */
export type TestimonialRecord = { id: string; quote: Localized; name: string; role: Localized; company: string };
