import { describe, expect, it } from "vitest";
import { COVER_MOTIFS } from "@/features/portfolio/constants";
import { RIDGE_LAYOUT, RIDGE_LAYOUTS, ridges } from "@/features/portfolio/lib/terrain/ridges";

/** Every shape of a range, far crest first. */
const shapesOf = (model: ReturnType<typeof ridges>) => model.layers.flatMap((layer) => layer.shapes);

/** The numbers of a path, in order. */
const numbers = (d: string) => [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((match) => Number(match[0]));

/** The markup a range adds to the page: each shape's path and its attributes. */
const bytesOf = (model: ReturnType<typeof ridges>) =>
	shapesOf(model).reduce((sum, shape) => sum + shape.d.length + 80, 0);

/** Every y of the land's outlines. */
const landYs = (model: ReturnType<typeof ridges>) =>
	shapesOf(model)
		.filter((shape) => shape.kind === "land")
		.flatMap((shape) => numbers(shape.d).filter((_, index) => index % 2 === 1));

describe("ridges", () => {
	it("draws the same range from the same seed, and a different one from another", () => {
		expect(ridges("AS")).toEqual(ridges("AS"));
		expect(ridges("AK")).not.toEqual(ridges("AS"));
	});

	it("paints the far crest first and the near hills last, in three bands of depth", () => {
		const depths = ridges("AS").layers.map((layer) => layer.depth);
		expect(depths).toEqual([...depths].sort((a, b) => a - b));
		expect(new Set(depths)).toEqual(new Set([0, 1, 2]));
	});

	it("closes every shape, with every coordinate inside the drawing", () => {
		for (const shape of shapesOf(ridges("AS"))) {
			expect(shape.d).toMatch(/^M[\d\s.L-]+Z$/);
			const values = numbers(shape.d);
			expect(values.every(Number.isFinite)).toBe(true);
			expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
			expect(Math.max(...values)).toBeLessThanOrEqual(RIDGE_LAYOUT.width);
		}
	});

	it("keeps sky above the highest summit, so the frame never cuts a peak", () => {
		for (const seed of ["AS", "AK", "himal-pending", "x"]) {
			const land = shapesOf(ridges(seed)).filter((shape) => shape.kind === "land");
			const ys = land.flatMap((shape) => numbers(shape.d).filter((_, index) => index % 2 === 1));
			expect(Math.min(...ys)).toBeGreaterThan(RIDGE_LAYOUT.height * 0.1);
		}
	});

	it("puts snow on the far range and shade on every crest", () => {
		const model = ridges("AS");
		expect(model.layers[0]?.shapes.some((shape) => shape.kind === "snow")).toBe(true);
		for (const layer of model.layers) expect(layer.shapes.some((shape) => shape.kind === "shade")).toBe(true);
	});

	it("stays under 30 kB of markup, the first screen's budget for the picture", () => {
		expect(bytesOf(ridges("AS"))).toBeLessThan(30 * 1024);
	});
});

describe("ridges for covers (decision 0341)", () => {
	const presets = ["cover", "wide"] as const;

	it("draws every motif inside its frame's drawing, with sky above every summit, under 8 kB a cover", () => {
		for (const preset of presets) {
			const layout = RIDGE_LAYOUTS[preset];
			for (const motif of COVER_MOTIFS) {
				const model = ridges(motif, { layout, landform: motif });
				expect(model.width).toBe(layout.width);
				for (const shape of shapesOf(model)) {
					expect(shape.d).toMatch(/^M[\d\s.L-]+Z$/);
					const values = numbers(shape.d);
					expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
					expect(Math.max(...values)).toBeLessThanOrEqual(layout.width);
				}
				expect(Math.min(...landYs(model))).toBeGreaterThan(layout.height * 0.08);
				if (preset === "cover") expect(bytesOf(model)).toBeLessThan(8 * 1024);
			}
		}
	});

	it("gives each motif its own far crest: a lone peak has one summit, a pass two, terraces many", () => {
		const far = (landform: (typeof COVER_MOTIFS)[number]) =>
			ridges("seed", { layout: RIDGE_LAYOUTS.cover, landform }).peaks.length;
		expect(far("orbit")).toBe(1);
		expect(far("type")).toBe(1);
		expect(far("signal")).toBe(2);
		expect(far("terrain")).toBe(2);
		expect(far("grid")).toBeGreaterThan(far("blocks"));
	});

	it("keeps the hero's range as it was when no landform is given", () => {
		expect(ridges("AS", { landform: "range" })).toEqual(ridges("AS"));
	});
});

describe("ridges for the work index's board", () => {
	it("raises one named summit per project, left to right, each the highest land where its line falls", () => {
		const layout = RIDGE_LAYOUTS.board;
		for (const count of [1, 4, 7]) {
			const model = ridges("taskline kharcha chaal marquee", { layout, named: count });
			expect(model.peaks).toHaveLength(count);
			const xs = model.peaks.map((peak) => peak.x);
			expect(xs).toEqual([...xs].sort((a, b) => a - b));
			for (const peak of model.peaks) {
				expect(peak.x).toBeGreaterThan(0);
				expect(peak.x).toBeLessThan(1);
				expect(peak.y).toBeGreaterThan(0.08);
				expect(peak.y).toBeLessThan(0.5);
			}
		}
	});
});
