import { m } from "@/paraglide/messages";
import { RIDGE_LAYOUT } from "../../lib/terrain/ridges";
import { Ridges } from "../art/ridge-image";

/**
 * The portfolio's pending page (decision 0201): while a page loads, a short panorama is
 * printed over and over, its three bands of depth rising out of the ground, the far
 * range first, holding, then sinking (`hm-printing`, himal.css). The hero's ridgelines
 * with a seed of its own (a range, not a project's mountain), in a frame of the drawing's own
 * shape on the page's own field, with the status in words under it. Under reduced
 * motion the range stands still.
 */
export function PortfolioPending() {
	return (
		<section className="hm-section" aria-busy="true" data-testid="portfolio-pending">
			<output className="hm-container flex flex-col items-center gap-6">
				<span
					className="relative block w-full max-w-xl overflow-hidden"
					style={{ aspectRatio: `${RIDGE_LAYOUT.width} / ${RIDGE_LAYOUT.height}` }}
				>
					<Ridges seed="himal-pending" fit="none" className="hm-printing" />
				</span>
				<span className="text-hm-small text-hm-muted">{m.portfolio_pending()}</span>
			</output>
		</section>
	);
}
