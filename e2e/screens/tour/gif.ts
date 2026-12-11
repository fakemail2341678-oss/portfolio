/**
 * The README's tour as a GIF (decision 0475): the frames Chrome's screencast sends, as PNG, put on
 * a steady clock and encoded with gifenc. Each frame after the first carries only the pixels that
 * changed, the rest transparent over the frame before (disposal 1), so a still screen costs nothing
 * and a cursor's move costs a few hundred pixels.
 */
import { inflateSync } from "node:zlib";
import gifenc from "gifenc";

// CommonJS whose names Node cannot see from an import: read them off the module.
const { GIFEncoder, quantize } = gifenc;

/** One screencast frame: its PNG and when Chrome painted it, in seconds. */
export type Frame = { png: Buffer; at: number };

type Pixels = { width: number; height: number; rgba: Uint8Array };

/** Paeth's predictor (the PNG specification, 9.4). */
function paeth(left: number, up: number, upLeft: number) {
	const p = left + up - upLeft;
	const toLeft = Math.abs(p - left);
	const toUp = Math.abs(p - up);
	const toUpLeft = Math.abs(p - upLeft);
	if (toLeft <= toUp && toLeft <= toUpLeft) return left;
	return toUp <= toUpLeft ? up : upLeft;
}

/** A PNG as Chrome writes it (8-bit RGB or RGBA, not interlaced) as RGBA pixels. */
export function decodePng(file: Buffer): Pixels {
	let offset = 8;
	let width = 0;
	let height = 0;
	let channels = 0;
	const data: Buffer[] = [];
	while (offset < file.length) {
		const length = file.readUInt32BE(offset);
		const type = file.toString("ascii", offset + 4, offset + 8);
		const body = file.subarray(offset + 8, offset + 8 + length);
		if (type === "IHDR") {
			width = body.readUInt32BE(0);
			height = body.readUInt32BE(4);
			const [depth, color, , , interlace] = [body[8], body[9], body[10], body[11], body[12]];
			if (depth !== 8 || interlace !== 0 || (color !== 2 && color !== 6)) {
				throw new Error(`PNG: depth ${depth}, colour type ${color}, interlace ${interlace} not handled`);
			}
			channels = color === 6 ? 4 : 3;
		} else if (type === "IDAT") data.push(body);
		else if (type === "IEND") break;
		offset += 12 + length;
	}
	const raw = inflateSync(Buffer.concat(data));
	const stride = width * channels;
	const lines = new Uint8Array(height * stride);
	for (let y = 0; y < height; y++) {
		const filter = raw[y * (stride + 1)];
		const from = y * (stride + 1) + 1;
		const row = y * stride;
		for (let x = 0; x < stride; x++) {
			const left = x >= channels ? (lines[row + x - channels] ?? 0) : 0;
			const up = y > 0 ? (lines[row - stride + x] ?? 0) : 0;
			const upLeft = y > 0 && x >= channels ? (lines[row - stride + x - channels] ?? 0) : 0;
			const value = raw[from + x] ?? 0;
			const predicted =
				filter === 1
					? left
					: filter === 2
						? up
						: filter === 3
							? (left + up) >> 1
							: filter === 4
								? paeth(left, up, upLeft)
								: 0;
			lines[row + x] = (value + predicted) & 0xff;
		}
	}
	if (channels === 4) return { width, height, rgba: lines };
	const rgba = new Uint8Array(width * height * 4);
	for (let pixel = 0; pixel < width * height; pixel++) {
		rgba[pixel * 4] = lines[pixel * 3] ?? 0;
		rgba[pixel * 4 + 1] = lines[pixel * 3 + 1] ?? 0;
		rgba[pixel * 4 + 2] = lines[pixel * 3 + 2] ?? 0;
		rgba[pixel * 4 + 3] = 255;
	}
	return { width, height, rgba };
}

/**
 * The frames on a clock of `tick` ms: each tick shows the newest frame painted by then, and
 * ticks that show the same frame become one GIF frame held that long.
 */
export function onClock(frames: ReadonlyArray<Frame>, tick: number, until: number) {
	const sorted = [...frames].sort((a, b) => a.at - b.at);
	const start = sorted[0]?.at ?? 0;
	const held: Array<{ frame: Frame; delay: number }> = [];
	let next = 0;
	for (let time = 0; time <= (until - start) * 1000; time += tick) {
		while (next + 1 < sorted.length && ((sorted[next + 1]?.at ?? 0) - start) * 1000 <= time) next++;
		const frame = sorted[next];
		if (!frame) break;
		const last = held.at(-1);
		if (last?.frame === frame) last.delay += tick;
		else held.push({ frame, delay: tick });
	}
	return held;
}

/**
 * How far a shown pixel may stay from its frame's when the page did not change there: its largest
 * channel difference. A palette's error over it (a faint ghost of a cursor gone) is repainted.
 */
const DRIFT = 16;

/** A pixel's largest channel difference between two RGBA images. */
function distance(a: Uint8Array, b: Uint8Array, at: number) {
	return Math.max(
		Math.abs((a[at] ?? 0) - (b[at] ?? 0)),
		Math.abs((a[at + 1] ?? 0) - (b[at + 1] ?? 0)),
		Math.abs((a[at + 2] ?? 0) - (b[at + 2] ?? 0)),
	);
}

/**
 * The pixels to paint: every one at first; then each the page changed since the frame before,
 * and each whose shown colour is more than DRIFT off.
 */
function changedPixels(rgba: Uint8Array, before: Uint8Array | undefined, shown: Uint8Array | undefined) {
	const changed: number[] = [];
	for (let pixel = 0; pixel < rgba.length / 4; pixel++) {
		const at = pixel * 4;
		if (!before || !shown || distance(rgba, before, at) > 0 || distance(rgba, shown, at) > DRIFT) changed.push(pixel);
	}
	return changed;
}

/** A pixel's colour as one number. */
const rgbOf = (rgba: Uint8Array, at: number) =>
	((rgba[at] ?? 0) << 16) | ((rgba[at + 1] ?? 0) << 8) | (rgba[at + 2] ?? 0);

/**
 * At most this many of a frame's commonest colours go into its palette exactly. A screen is mostly
 * flat colours a few levels apart (a page's white, a card's, an empty heatmap cell's) that
 * gifenc's 5-6-5 bins would merge; only the smoothing at edges is left to its quantizer.
 */
const FLAT = 128;

/** A palette of at most `size` colours for the pixels, and each pixel's nearest, at full precision. */
function paletteFor(colours: Uint8Array, size: number) {
	const counts = new Map<number, number>();
	for (let at = 0; at < colours.length; at += 4) {
		const rgb = rgbOf(colours, at);
		counts.set(rgb, (counts.get(rgb) ?? 0) + 1);
	}
	const flat = [...counts]
		.filter(([, count]) => count >= 24)
		.sort((a, b) => b[1] - a[1])
		.slice(0, Math.min(FLAT, size - 1))
		.map(([rgb]) => rgb);
	const exact = new Set(flat);
	const palette = flat.map((rgb) => [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255]);
	const rest: number[] = [];
	for (let at = 0; at < colours.length; at += 4) if (!exact.has(rgbOf(colours, at))) rest.push(at);
	if (rest.length > 0) {
		const others = new Uint8Array(rest.length * 4);
		for (const [index, at] of rest.entries()) others.set(colours.subarray(at, at + 4), index * 4);
		palette.push(...quantize(others, size - palette.length));
	}
	const nearest = new Map<number, number>();
	const mapped = new Uint8Array(colours.length / 4);
	for (let at = 0; at < colours.length; at += 4) {
		const rgb = rgbOf(colours, at);
		let best = nearest.get(rgb);
		if (best === undefined) {
			let bestDistance = Number.POSITIVE_INFINITY;
			const [r, g, b] = [(rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255];
			for (const [index, [pr = 0, pg = 0, pb = 0]] of palette.entries()) {
				const distance = (pr - r) ** 2 + (pg - g) ** 2 + (pb - b) ** 2;
				if (distance < bestDistance) [best, bestDistance] = [index, distance];
			}
			nearest.set(rgb, best ?? 0);
		}
		mapped[at / 4] = best ?? 0;
	}
	return { palette, mapped };
}

/**
 * The held frames as one looping GIF. Each frame paints, with a palette of its own, only the
 * pixels changedPixels picks; a frame that needs none holds the one before longer.
 */
export function encodeGif(held: ReadonlyArray<{ frame: Frame; delay: number }>) {
	const out: Array<{ index: Uint8Array; width: number; height: number; palette: number[][]; delay: number }> = [];
	let shown: Uint8Array | undefined;
	let before: Uint8Array | undefined;
	for (const { frame, delay } of held) {
		const { width, height, rgba } = decodePng(frame.png);
		const changed = changedPixels(rgba, before, shown);
		before = rgba;
		const last = out.at(-1);
		if (last && changed.length === 0) {
			last.delay += delay;
			continue;
		}
		const colours = new Uint8Array(changed.length * 4);
		for (const [at, pixel] of changed.entries()) colours.set(rgba.subarray(pixel * 4, pixel * 4 + 4), at * 4);
		const { palette, mapped } = paletteFor(colours, shown ? 255 : 256);
		// After the first frame, the index past the palette's colours is transparent: "as before".
		const clear = palette.length;
		const index = new Uint8Array(width * height).fill(shown ? clear : 0);
		const next: Uint8Array = shown ?? new Uint8Array(rgba.length);
		for (const [at, pixel] of changed.entries()) {
			const colour = mapped[at] ?? 0;
			index[pixel] = colour;
			next.set((palette[colour] ?? [0, 0, 0]).slice(0, 3), pixel * 4);
		}
		out.push({ index, width, height, palette: shown ? [...palette, [0, 0, 0]] : palette, delay });
		shown = next;
	}
	const gif = GIFEncoder();
	for (const [step, { index, width, height, palette, delay }] of out.entries()) {
		gif.writeFrame(index, width, height, {
			palette,
			delay,
			dispose: 1,
			...(step === 0 ? {} : { transparent: true, transparentIndex: palette.length - 1 }),
		});
	}
	gif.finish();
	return Buffer.from(gif.bytes());
}
