import { useEffect, useRef } from "react";
import { cn } from "../../lib/cn";
import type { Sky as SkyState } from "../../lib/daylight";
import { Ridges } from "./ridge-image";
import { Sky } from "./sky-image";

type HeroRangeProps = {
	/** The range is generated from this (the owner's initials: everyone's range is their own). */
	seed: string;
	sky: SkyState;
	className?: string | undefined;
};

/**
 * The hero's picture: the sky at this hour behind the range's ridgelines,
 * printed band by band on load; scrolling spreads the sheets apart, and the
 * cursor moves them by depth (drift.ts, loaded after hydration).
 */
export function HeroRange({ seed, sky, className }: HeroRangeProps) {
	const range = useRef<HTMLDivElement>(null);
	useEffect(() => {
		let stop: (() => void) | undefined;
		let cancelled = false;
		void import("../../lib/drift").then(({ startDrift }) => {
			if (!cancelled && range.current) stop = startDrift(range.current);
		});
		return () => {
			cancelled = true;
			stop?.();
		};
	}, []);

	return (
		<div
			ref={range}
			className={cn("hm-sky relative overflow-clip", className)}
			data-phase={sky.phase}
			data-glow={sky.alpenglow ? "" : undefined}
		>
			<Sky sky={sky} />
			<Ridges seed={seed} print />
		</div>
	);
}
