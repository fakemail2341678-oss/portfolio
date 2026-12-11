import { afterEach, describe, expect, it, vi } from "vitest";
import { absoluteUrl, defaultOgImage, ogImageType, pageTitle, seo } from "@/lib/seo";
import { overwriteGetLocale } from "@/paraglide/runtime";

afterEach(() => {
	overwriteGetLocale(() => "en");
});

const linkHref = (tags: ReturnType<typeof seo>, rel: string, hrefLang?: string) =>
	tags.links.find(
		(link) => link.rel === rel && (hrefLang === undefined || ("hrefLang" in link && link.hrefLang === hrefLang)),
	)?.href;
const metaContent = (tags: ReturnType<typeof seo>, key: string) =>
	tags.meta.find((meta) => meta.property === key || meta.name === key)?.content;
const jsonLd = (tags: ReturnType<typeof seo>) =>
	tags.meta.flatMap((meta) => ("script:ld+json" in meta ? [(meta as Record<string, unknown>)["script:ld+json"]] : []));

describe("seo()", () => {
	it("builds absolute canonical, hreflang and Open Graph tags for English", () => {
		const tags = seo({
			title: "Items",
			description: "All items",
			path: "/test-crud?page=2",
			image: { url: "https://res.cloudinary.com/demo/x.jpg", width: 1200, height: 630, alt: "A plate" },
		});
		expect(tags.meta[0]).toEqual({ title: pageTitle("Items") });
		expect(linkHref(tags, "canonical")).toBe("http://localhost:3000/test-crud?page=2");
		expect(linkHref(tags, "alternate", "en")).toBe("http://localhost:3000/test-crud?page=2");
		expect(linkHref(tags, "alternate", "ne")).toBe("http://localhost:3000/ne/test-crud?page=2");
		expect(linkHref(tags, "alternate", "x-default")).toBe("http://localhost:3000/test-crud?page=2");
		expect(metaContent(tags, "og:url")).toBe("http://localhost:3000/test-crud?page=2");
		expect(metaContent(tags, "og:locale")).toBe("en_US");
		expect(metaContent(tags, "og:locale:alternate")).toBe("ne_NP");
		expect(metaContent(tags, "og:image")).toBe("https://res.cloudinary.com/demo/x.jpg");
		expect(metaContent(tags, "og:image:alt")).toBe("A plate");
		expect(metaContent(tags, "twitter:image")).toBe("https://res.cloudinary.com/demo/x.jpg");
		expect(metaContent(tags, "twitter:card")).toBe("summary_large_image");
		expect(metaContent(tags, "robots")).toBe("index, follow, max-image-preview:large");
		expect(jsonLd(tags)).toEqual([]);
	});

	it("uses the Nepali URL as canonical on Nepali pages, keeping English as x-default", () => {
		overwriteGetLocale(() => "ne");
		const tags = seo({ title: "वस्तुहरू", description: "…", path: "/test-crud/momo", type: "article", noindex: true });
		expect(linkHref(tags, "canonical")).toBe("http://localhost:3000/ne/test-crud/momo");
		expect(linkHref(tags, "alternate", "x-default")).toBe("http://localhost:3000/test-crud/momo");
		expect(metaContent(tags, "og:locale")).toBe("ne_NP");
		expect(metaContent(tags, "og:type")).toBe("article");
		// No image of its own: the site default (public/og-default.png).
		expect(metaContent(tags, "og:image")).toBe("http://localhost:3000/og-default.png");
		expect(metaContent(tags, "og:image:width")).toBe("1200");
		expect(metaContent(tags, "robots")).toBe("noindex, follow");
	});

	it("a page written in English only has no hreflang, and its Nepali URL's canonical is English (decision 0493)", () => {
		const input = { title: "Momo", description: "…", path: "/work/momo", written: ["en"] as const };
		const english = seo(input);
		expect(linkHref(english, "canonical")).toBe("http://localhost:3000/work/momo");
		expect(english.links.filter((link) => link.rel === "alternate")).toEqual([]);
		expect(metaContent(english, "og:locale:alternate")).toBeUndefined();
		overwriteGetLocale(() => "ne");
		const nepali = seo(input);
		expect(linkHref(nepali, "canonical")).toBe("http://localhost:3000/work/momo");
		expect(metaContent(nepali, "og:url")).toBe("http://localhost:3000/work/momo");
		expect(metaContent(nepali, "og:locale")).toBe("en_US");
		expect(nepali.links.filter((link) => link.rel === "alternate")).toEqual([]);
		// Still indexable: the canonical, not noindex, folds it into the English page.
		expect(metaContent(nepali, "robots")).toBe("index, follow, max-image-preview:large");
	});

	it("a page written in both languages keeps every alternate", () => {
		overwriteGetLocale(() => "ne");
		const tags = seo({ description: "…", path: "/work/momo", written: ["en", "ne"] });
		expect(linkHref(tags, "canonical")).toBe("http://localhost:3000/ne/work/momo");
		expect(linkHref(tags, "alternate", "en")).toBe("http://localhost:3000/work/momo");
		expect(linkHref(tags, "alternate", "x-default")).toBe("http://localhost:3000/work/momo");
	});

	it("the home page title is the site name alone", () => {
		const tags = seo({ description: "Home", path: "/" });
		expect(tags.meta[0]).toEqual({ title: pageTitle() });
		expect(metaContent(tags, "og:title")).toBe(pageTitle());
		expect(linkHref(tags, "alternate", "ne")).toBe("http://localhost:3000/ne/");
	});

	it("emits JSON-LD entries with the schema.org context", () => {
		const tags = seo({
			title: "A",
			description: "B",
			path: "/a",
			jsonLd: [
				{ "@type": "Thing", name: "x" },
				{ "@type": "Thing", name: "y" },
			],
		});
		expect(jsonLd(tags)).toEqual([
			{ "@context": "https://schema.org", "@type": "Thing", name: "x" },
			{ "@context": "https://schema.org", "@type": "Thing", name: "y" },
		]);
	});

	it("absoluteUrl resolves site paths against VITE_SITE_URL", () => {
		expect(absoluteUrl("/a?b=1")).toBe("http://localhost:3000/a?b=1");
	});
});

describe("the preview image's type and the X handle (decision 0496)", () => {
	const image = (url: string, type?: string) => ({
		url,
		width: 1200,
		height: 630,
		alt: "A plate",
		...(type ? { type } : {}),
	});

	it("og:image:type comes from the image's own type, else its extension, else is left out", () => {
		expect(ogImageType(image("/portfolio/og/work/en.png"))).toBe("image/png");
		expect(ogImageType(image("https://image.tmdb.org/t/p/w1280/x.JPG?v=1"))).toBe("image/jpeg");
		expect(ogImageType(image("https://res.cloudinary.com/demo/image/upload/f_jpg/v1/cover", "image/jpeg"))).toBe(
			"image/jpeg",
		);
		expect(ogImageType(image("https://res.cloudinary.com/demo/image/upload/v1/cover"))).toBeUndefined();
		const tags = seo({ description: "…", path: "/", image: image("https://cdn.test/a.webp") });
		expect(metaContent(tags, "og:image:type")).toBe("image/webp");
		const none = seo({ description: "…", path: "/", image: image("https://cdn.test/a") });
		expect(none.meta.some((meta) => meta.property === "og:image:type")).toBe(false);
	});

	it("the default image is a PNG whose alt describes it, not the bare site name", () => {
		const tags = seo({ description: "…", path: "/" });
		expect(metaContent(tags, "og:image:type")).toBe("image/png");
		expect(metaContent(tags, "og:image:alt")).toBe(defaultOgImage().alt);
		expect(defaultOgImage().alt).not.toBe(pageTitle());
		expect(defaultOgImage().alt).toContain(pageTitle());
	});

	it("names no X account without VITE_X_HANDLE", () => {
		const tags = seo({ description: "…", path: "/" });
		expect(metaContent(tags, "twitter:site")).toBeUndefined();
		expect(metaContent(tags, "twitter:creator")).toBeUndefined();
	});

	it("names VITE_X_HANDLE as the card's site and creator when it is set", async () => {
		vi.stubEnv("VITE_X_HANDLE", "@someone");
		vi.resetModules();
		try {
			const fresh = await import("@/lib/seo");
			const tags = fresh.seo({ description: "…", path: "/" });
			expect(metaContent(tags, "twitter:site")).toBe("@someone");
			expect(metaContent(tags, "twitter:creator")).toBe("@someone");
		} finally {
			vi.unstubAllEnvs();
			vi.resetModules();
		}
	});
});
