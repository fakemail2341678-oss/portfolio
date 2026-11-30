import { cn } from "../../lib/cn";
import { cssVars } from "../../lib/css-vars";
import {
	cachedRidges,
	type Landform,
	RIDGE_LAYOUTS,
	type RidgePreset,
	type RidgeShape,
	type Ridges as RidgesModel,
} from "../../lib/terrain/ridges";

/** How far each band starts lowered before it is printed in, as a share of the frame: the far range rises furthest. */
const LIFT = ["24%", "16%", "10%"] as const;

function Shape({ shape }: { shape: RidgeShape }) {
	if (shape.kind === "shade") return <path className="hm-shade" d={shape.d} />;
	return (
		<path
			className="hm-layer"
			d={shape.d}
			data-summit={shape.kind === "snow" ? "" : undefined}
			style={cssVars({ "--hm-fill": `var(--hm-alt-${shape.altitude})` })}
		/>
	);
}

type RidgesProps = (
	| {
			/** The range is generated from this (the owner's initials, a project's art seed). */
			seed: string;
			/** The far crest's shape (a project's motif); the hero's range by default. */
			landform?: Landform;
			/** The drawing's shape, matched to its frame (lib/terrain/ridges, RIDGE_LAYOUTS). */
			preset?: RidgePreset;
			model?: never;
	  }
	/** A range drawn elsewhere (the work index's board). */
	| { model: RidgesModel; seed?: never; landform?: never; preset?: never }
) & {
	/** Print the bands in on load (himal.css, `hm-lift`). */
	print?: boolean;
	/** "slice" fills the frame and crops the sides; "none" stretches to a frame of the drawing's own shape. */
	fit?: "slice" | "none";
	className?: string | undefined;
};

/**
 * The range as ridgelines (lib/terrain/ridges): five crests from the far Himal
 * to the near hills, in three bands of depth that the motion moves on their
 * own compositor layers (the print on load, the scroll's spread, the cursor's
 * drift), far first. Decorative, coloured by the altitude tokens so it follows
 * the theme and the hour, and the same markup on the server and in the browser.
 */
export function Ridges({ print = false, fit = "slice", className, ...source }: RidgesProps) {
	const model: RidgesModel =
		source.model === undefined
			? cachedRidges(source.seed, { landform: source.landform, layout: RIDGE_LAYOUTS[source.preset ?? "hero"] })
			: source.model;
	const viewBox = `0 0 ${model.width} ${model.height}`;
	return (
		<div
			aria-hidden
			className={cn("hm-relief absolute inset-0", className)}
			data-print={print ? "" : undefined}
			style={cssVars({ "--hm-spread": "1.5rem" })}
		>
			{LIFT.map((lift, depth) => (
				<div
					key={lift}
					className="hm-relief-band absolute inset-0"
					style={cssVars({ "--hm-lift": lift, "--hm-depth": depth })}
				>
					<svg
						viewBox={viewBox}
						preserveAspectRatio={fit === "none" ? "none" : "xMidYMax slice"}
						aria-hidden="true"
						focusable="false"
						className="hm-relief-depth absolute inset-0 size-full"
					>
						{model.layers
							.filter((layer) => layer.depth === depth)
							.flatMap((layer) => layer.shapes)
							.map((shape) => (
								<Shape key={shape.d} shape={shape} />
							))}
					</svg>
				</div>
			))}
		</div>
	);
}
