import type { CoverMotif } from "../../constants";
import { round, seededRandom } from "../seeded-random";

/**
 * Himal's one way to draw a mountain (Task 120 for the hero, Task 121 for the
 * rest, decision 0341): five silhouettes from the far Himal to the near hills,
 * each a crest of sharp summits with a lit face and a shaded face, snow on the
 * high ones, flat like the blocks of a print. The hero, the pending page, every
 * project's cover and the work index's board draw with it; a cover's far crest
 * takes the shape of its motif, and the board's names one summit per project.
 * Exact arithmetic only, coordinates rounded: the same markup on the server
 * and in the browser.
 */

export type RidgeLayout = {
	width: number;
	height: number;
	/** Samples along each crest: more is finer, and more markup. */
	columns: number;
};

export const RIDGE_LAYOUT = { width: 1600, height: 300, columns: 160 } as const satisfies RidgeLayout;

/**
 * A drawing for each frame a cover sits in, at the frame's own shape so no
 * summit is cut: "cover" for the 3:2 frames (a 4:5 one crops its sides), "wide"
 * for the case study's 21:9 band, "board" for the work index's names.
 */
export const RIDGE_LAYOUTS = {
	hero: RIDGE_LAYOUT,
	cover: { width: 600, height: 400, columns: 56 },
	wide: { width: 1400, height: 600, columns: 150 },
	board: { width: 1600, height: 452, columns: 160 },
} as const satisfies Record<string, RidgeLayout>;

export type RidgePreset = keyof typeof RIDGE_LAYOUTS;

/** The far crest's shape: the hero's "range", or a project's motif. */
export type Landform = "range" | CoverMotif;

type FarCrest = {
	/** The summits' count, times the range's; or their places, as fractions of the width. */
	count?: number;
	places?: ReadonlyArray<number>;
	/** How high each summit stands, as a share of the crest's rise. */
	heights: readonly [number, number];
	/** Times the range's width of a summit, and its rise. */
	spread: number;
	rise: number;
};

/** What each motif does to the far crest (the admin's Motif field). */
const LANDFORMS: Record<Landform, FarCrest> = {
	range: { heights: [0.45, 1], spread: 1, rise: 1 },
	// Terraces: many even summits.
	grid: { count: 1.7, heights: [0.72, 0.86], spread: 0.75, rise: 0.85 },
	// A lone peak.
	orbit: { places: [0.55], heights: [1, 1], spread: 2.4, rise: 1 },
	// Foothills: low and many.
	waves: { count: 1.6, heights: [0.4, 0.7], spread: 1, rise: 0.62 },
	// A massif: broad and high all along.
	blocks: { heights: [0.88, 1], spread: 1.7, rise: 0.92 },
	// One sharp summit.
	type: { places: [0.46], heights: [1, 1], spread: 1.3, rise: 1.05 },
	// A glacier valley between two ridges.
	terrain: { places: [0.12, 0.88], heights: [0.86, 1], spread: 2.1, rise: 1 },
	// A pass between two summits.
	signal: { places: [0.28, 0.72], heights: [0.82, 1], spread: 1.5, rise: 1 },
};

/** A crest's place in the picture, as fractions of the height (0 is the top). */
type CrestSpec = {
	/** Where the crest's valleys lie. */
	base: number;
	/** How far its highest summit rises above `base`. */
	rise: number;
	/** How many summits, and how wide each one is as a share of the width. */
	summits: number;
	spread: readonly [number, number];
	/** Where the snow starts (above it every face is snow), or none. */
	snow?: number;
	/** The altitude colour (himal.css `--hm-alt-<n>`). */
	altitude: number;
	/** Which band of depth it moves with: 0 far, 2 near. */
	depth: 0 | 1 | 2;
};

const CRESTS: ReadonlyArray<CrestSpec> = [
	{ base: 0.56, rise: 0.43, summits: 6, spread: [0.08, 0.15], snow: 0.34, altitude: 5, depth: 0 },
	{ base: 0.69, rise: 0.27, summits: 8, spread: [0.06, 0.11], snow: 0.48, altitude: 4, depth: 1 },
	{ base: 0.8, rise: 0.16, summits: 9, spread: [0.05, 0.1], altitude: 3, depth: 1 },
	{ base: 0.9, rise: 0.1, summits: 10, spread: [0.05, 0.09], altitude: 1, depth: 2 },
	{ base: 0.98, rise: 0.07, summits: 11, spread: [0.04, 0.08], altitude: 0, depth: 2 },
];

export type RidgeShape = {
	d: string;
	/** `land` and `snow` take an altitude colour; `shade` darkens what lies under it. */
	kind: "land" | "snow" | "shade";
	altitude: number;
};

export type RidgeLayer = { depth: 0 | 1 | 2; shapes: RidgeShape[] };

/** A named summit's point, as fractions of the drawing's width and height. */
export type RidgePeak = { x: number; y: number };

export type Ridges = { width: number; height: number; layers: RidgeLayer[]; peaks: RidgePeak[] };

type Summit = { x: number; height: number; left: number; right: number };

/** The narrowest snow cap drawn, in drawing units. */
const MIN_SNOW = 40;

const point = (x: number, y: number) => `${round(x)} ${round(y)}`;

/** The crest's height above its base at x, in [0, 1]: the highest summit's slope there, plus a little grain. */
function crestAt(x: number, summits: ReadonlyArray<Summit>, grain: (x: number) => number): number {
	let top = 0.12;
	for (const summit of summits) {
		const half = x < summit.x ? summit.left : summit.right;
		const slope = summit.height * (1 - Math.abs(x - summit.x) / half);
		if (slope > top) top = slope;
	}
	return Math.min(1, top + grain(x));
}

/** Midpoint displacement: a rough, angular line of `2^power + 1` values around 0, for the crest's grain. */
function grainLine(random: ReturnType<typeof seededRandom>, power: number): number[] {
	const size = 2 ** power;
	const values = new Array<number>(size + 1).fill(0);
	let amplitude = 1;
	for (let step = size; step > 1; step /= 2) {
		for (let start = 0; start < size; start += step) {
			const left = values[start] ?? 0;
			const right = values[start + step] ?? 0;
			values[start + step / 2] = (left + right) / 2 + random.between(-amplitude, amplitude);
		}
		amplitude *= 0.55;
	}
	return values;
}

/**
 * One crest. A drawing narrower than the hero's (by its width over its height)
 * holds fewer summits, each as wide against the height as the hero's, so a
 * cover reads like a crop of the range rather than a squeezed one. `far` shapes
 * the far crest by its landform; its summits' points come back in `peaks`.
 */
function crest(
	spec: CrestSpec,
	random: ReturnType<typeof seededRandom>,
	layout: RidgeLayout,
	far?: FarCrest,
): RidgeLayer & { peaks: RidgePeak[] } {
	const { width, height, columns } = layout;
	const scale = width / height / (RIDGE_LAYOUT.width / RIDGE_LAYOUT.height);
	// Drawing units in the hero's measure (its height is 300).
	const unit = height / RIDGE_LAYOUT.height;
	const count = far?.places?.length ?? Math.max(1, Math.round(spec.summits * scale * (far?.count ?? 1)));
	const rise = spec.rise * (far?.rise ?? 1);
	const [low, high] = far?.heights ?? [0.45, 1];
	const slot = width / count;
	const summits: Summit[] = Array.from({ length: count }, (_, index) => {
		const reach = (random.between(spec.spread[0], spec.spread[1]) * width * (far?.spread ?? 1)) / scale;
		const place = far?.places?.[index];
		const jitter = random.between(0.15, 0.85);
		return {
			// A placed summit keeps to its place, give or take a twentieth of the width.
			x: place === undefined ? (index + jitter) * slot : (place + (jitter - 0.5) / 7) * width,
			height: random.between(low, high),
			// Asymmetric slopes: one face steeper than the other, as real summits stand.
			left: reach * random.between(0.7, 1.3),
			right: reach * random.between(0.7, 1.3),
		};
	});
	const grainValues = grainLine(random, 7);
	const grain = (x: number) => {
		const at = (x / width) * (grainValues.length - 1);
		const low = Math.floor(at);
		const value = (grainValues[low] ?? 0) + ((grainValues[low + 1] ?? 0) - (grainValues[low] ?? 0)) * (at - low);
		return value * 0.05;
	};

	const xs = Array.from({ length: columns + 1 }, (_, index) => (index / columns) * width);
	// Every summit's own x too, so each peak is a sharp point rather than a cut corner.
	for (const summit of summits) if (summit.x > 0 && summit.x < width) xs.push(summit.x);
	xs.sort((a, b) => a - b);
	const yAt = (x: number) => (spec.base - rise * crestAt(x, summits, grain)) * height;
	const line = xs.map((x) => [x, yAt(x)] as const);

	const shapes: RidgeShape[] = [
		{
			kind: "land",
			altitude: spec.altitude,
			d: `M${point(0, height)} L${line.map(([x, y]) => point(x, y)).join(" L")} L${point(width, height)} Z`,
		},
	];

	if (spec.snow !== undefined) {
		// The snow's lower edge runs down the gullies: a zigzag around the snow line.
		const snowLine = spec.snow * height;
		const edge = (x: number) => snowLine + Math.abs(((x / (18 * unit)) % 2) - 1) * 9 * unit + grain(x) * height * 0.6;
		let run: Array<readonly [number, number]> = [];
		const flush = () => {
			// A cap narrower than this reads as a speck, not snow: it is dropped.
			const reach = (run.at(-1)?.[0] ?? 0) - (run[0]?.[0] ?? 0);
			if (run.length > 1 && reach >= MIN_SNOW * unit) {
				const top = run.map(([x, y]) => point(x, y)).join(" L");
				const bottom = [...run]
					.reverse()
					.map(([x]) => point(x, edge(x)))
					.join(" L");
				shapes.push({ kind: "snow", altitude: 8, d: `M${top} L${bottom} Z` });
			}
			run = [];
		};
		for (const [x, y] of line) {
			if (y < edge(x)) run.push([x, y]);
			else flush();
		}
		flush();
	}

	// The shaded face of each summit that stands on the crest: from its point down its right slope to the valley.
	for (const summit of summits) {
		const peakY = yAt(summit.x);
		if (Math.abs(peakY - (spec.base - rise * summit.height) * height) > 1) continue;
		const face = line.filter(([x]) => x >= summit.x && x <= summit.x + summit.right);
		let valley = face.length - 1;
		for (let index = 1; index < face.length; index++) {
			if ((face[index]?.[1] ?? 0) < (face[index - 1]?.[1] ?? 0)) {
				valley = index - 1;
				break;
			}
		}
		const slope = face.slice(0, valley + 1);
		const end = slope.at(-1);
		if (!end || slope.length < 2) continue;
		const foot = summit.x + (end[0] - summit.x) * 0.3;
		shapes.push({
			kind: "shade",
			altitude: spec.altitude,
			d: `M${slope.map(([x, y]) => point(x, y)).join(" L")} L${point(foot, height)} Z`,
		});
	}

	// Three places: a named summit's leader line lands within a tenth of a percent.
	const share = (value: number) => Math.round(value * 1000) / 1000;
	const peaks = summits.map((summit) => ({ x: share(summit.x / width), y: share(yAt(summit.x) / height) }));
	return { depth: spec.depth, shapes, peaks };
}

export type RidgeOptions = {
	layout?: RidgeLayout;
	/** The far crest's shape: a project's motif, or the hero's range. */
	landform?: Landform;
	/** Raise this many named summits along the far crest, evenly, for a board's names (`peaks`). */
	named?: number;
};

/** The range for a seed (the owner's initials, a project's art seed): far crest first, so nearer ones paint over it. */
export function ridges(seed: string, { layout = RIDGE_LAYOUT, landform = "range", named }: RidgeOptions = {}): Ridges {
	const random = seededRandom(`ridges:${seed}`);
	const far: FarCrest =
		named === undefined
			? LANDFORMS[landform]
			: {
					places: Array.from({ length: named }, (_, index) => (index + 0.5) / named),
					heights: [0.8, 1],
					spread: 1.2,
					rise: 1,
				};
	const crests = CRESTS.map((spec, index) => crest(spec, random, layout, index === 0 ? far : undefined));
	return {
		width: layout.width,
		height: layout.height,
		layers: crests.map(({ depth, shapes }) => ({ depth, shapes })),
		peaks: crests[0]?.peaks ?? [],
	};
}

const cache = new Map<string, Ridges>();

/** `ridges`, kept per seed and options: the hero, the covers and the board draw the same range on every render. */
export function cachedRidges(seed: string, options: RidgeOptions = {}): Ridges {
	const { layout = RIDGE_LAYOUT, landform = "range", named } = options;
	const key = `${seed}|${landform}|${layout.width}x${layout.height}x${layout.columns}|${named ?? ""}`;
	let model = cache.get(key);
	if (!model) {
		model = ridges(seed, options);
		cache.set(key, model);
	}
	return model;
}
