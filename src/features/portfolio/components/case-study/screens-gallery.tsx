import { CloudImage } from "@/features/attachments/components/cloud-image";
import type { ImageAsset } from "@/features/attachments/schema";
import { getLocale } from "@/paraglide/runtime";
import type { PortfolioScreen } from "../../constants";
import { cn } from "../../lib/cn";
import { SCREEN_SIZE, screenSource } from "../../lib/screens";
import type { Cover } from "../../types";
import { MountainFrame } from "../art/mountain-frame";
import { ProjectMountain } from "../art/project-mountain-image";

/** One picture of a Screens block: a product's screenshot, an uploaded image, or neither (a plate). */
export type Shot = { caption: string; screen?: PortfolioScreen | undefined; image?: ImageAsset | undefined };

type ScreensProps = {
	shots: ReadonlyArray<Shot>;
	/** The project's cover: a shot with no picture shows a plate of its landform instead. */
	cover: Cover;
};

/**
 * A product's screenshot in the page's language, the dark one under the dark theme (lazy: the hidden
 * one never loads). Its figure's caption names it, so the picture itself is `alt=""` (axe's
 * image-redundant-alt).
 */
function ProductScreen({ screen, sizes }: { screen: PortfolioScreen; sizes: string }) {
	const locale = getLocale();
	return (
		<>
			{(["light", "dark"] as const).map((theme) => (
				<img
					key={theme}
					{...screenSource(screen, locale, theme)}
					sizes={sizes}
					width={SCREEN_SIZE.width}
					height={SCREEN_SIZE.height}
					alt=""
					loading="lazy"
					decoding="async"
					className={cn(
						"absolute inset-0 size-full object-cover",
						theme === "light" ? "dark:hidden" : "hidden dark:block",
					)}
				/>
			))}
		</>
	);
}

/**
 * A case study's "Screens" and gallery blocks: each caption with its picture,
 * a screenshot of the product (decision 0342) or an image from the project's
 * gallery. Where neither is there, a plate of the project's landform (seeded
 * per shot) holds its place, so the layout is the same before and after.
 */
export function Screens({ shots, cover }: ScreensProps) {
	return (
		<ul className="grid grid-cols-1 gap-(--hm-gutter) md:grid-cols-2">
			{shots.map((shot, index) => {
				// An odd count's first shot spans both columns.
				const wide = shots.length % 2 === 1 && index === 0;
				const sizes = wide ? "(min-width: 48rem) 90vw, 100vw" : "(min-width: 48rem) 45vw, 100vw";
				return (
					<li key={`${shot.screen ?? ""}${shot.caption}`} className={cn(wide && "md:col-span-2")}>
						<figure className="flex flex-col gap-3">
							<MountainFrame aspect="landscape">
								{shot.screen ? (
									<ProductScreen screen={shot.screen} sizes={sizes} />
								) : shot.image ? (
									<CloudImage
										image={shot.image}
										variant="cover"
										sizes={sizes}
										loading="lazy"
										className="absolute inset-0 size-full object-cover"
									/>
								) : (
									<ProjectMountain cover={{ ...cover, seed: `${cover.seed}-${index + 1}`, glyph: "", image: null }} />
								)}
							</MountainFrame>
							<figcaption className="hm-meta">{shot.caption}</figcaption>
						</figure>
					</li>
				);
			})}
		</ul>
	);
}
