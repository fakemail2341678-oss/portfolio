/** gifenc 1.0.3 ships no types: what gif.ts beside it uses of it (its README, "API"). */
declare module "gifenc" {
	/** A palette's colour: red, green, blue (and alpha with an `rgba*` format). */
	type Colour = number[];

	/** Options of one frame. */
	type FrameOptions = {
		palette?: Colour[];
		delay?: number;
		transparent?: boolean;
		transparentIndex?: number;
		repeat?: number;
		dispose?: number;
	};

	/** A streaming encoder: frames in, the file's bytes out after `finish`. */
	function GIFEncoder(): {
		writeFrame(index: Uint8Array, width: number, height: number, options?: FrameOptions): void;
		finish(): void;
		bytes(): Uint8Array;
	};

	/** A palette of at most `maxColors` for RGBA pixels. */
	function quantize(rgba: Uint8Array, maxColors: number): Colour[];

	/** The module (CommonJS: Node gives it as the default export). */
	const gifenc: { GIFEncoder: typeof GIFEncoder; quantize: typeof quantize };
	export default gifenc;
}
