import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";
import { Page, PageHeader } from "@/components/page/page";
import { PageSection } from "@/components/page/page-section";
import { GUEST_LIFETIME_DAYS } from "@/lib/guests";
import { formatNumber } from "@/lib/i18n/intl";
import { m } from "@/paraglide/messages";
import { APPS, appPath, PRODUCTS } from "../lib/registry";

const card =
	"group flex h-full rounded-xl border bg-surface-1 outline-none transition-colors hover:bg-surface-2 focus-visible:ring-[3px] focus-visible:ring-ring/50";

/**
 * /apps (decisions 0187, 0322): every app to try without signing up. The products
 * (Taskline, Kharcha, Marquee, Chaal) first, each at its own address, then the small apps
 * inside this frame. A stripped layer's product leaves the registry, and its card with it.
 */
export function AppsGallery() {
	return (
		<Page
			// width: public, the gallery of the apps for visitors
			width="wide"
			data-testid="apps-gallery"
		>
			<PageHeader size="display" title={m.apps_title()} description={m.apps_description()} />
			{PRODUCTS.length > 0 ? (
				<PageSection title={m.apps_products_title()} data-testid="apps-products">
					<p className="-mt-2 max-w-prose text-muted-foreground text-sm">{m.apps_products_description()}</p>
					<ul className="grid gap-4 md:grid-cols-2">
						{PRODUCTS.map((product) => (
							<li key={product.id}>
								<Link
									{...product.link}
									className={`${card} items-start gap-4 p-4 sm:p-6`}
									data-testid={`apps-product-${product.id}`}
								>
									<img
										src={product.icon}
										alt=""
										width={48}
										height={48}
										className="size-10 shrink-0 rounded-md sm:size-12"
									/>
									<span className="flex min-w-0 flex-1 flex-col gap-1">
										<span className="font-semibold text-heading">{product.name}</span>
										<span className="text-muted-foreground text-sm">{product.description()}</span>
										<span className="mt-2 inline-flex items-center gap-1 font-medium text-sm">
											{m.apps_product_open({ name: product.name })}
											<ArrowRightIcon
												className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180"
												aria-hidden
											/>
										</span>
									</span>
								</Link>
							</li>
						))}
					</ul>
				</PageSection>
			) : null}
			<PageSection title={m.apps_small_title()} data-testid="apps-small">
				<p className="-mt-2 max-w-prose text-muted-foreground text-sm">{m.apps_small_description()}</p>
				<ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
					{APPS.map((app) => (
						<li key={app.slug}>
							<Link to={appPath(app.slug)} className={`${card} flex-col gap-3 p-5`}>
								<app.icon className="size-6 text-primary" aria-hidden />
								<span className="flex flex-col gap-1">
									<span className="font-semibold text-heading">{app.name()}</span>
									<span className="text-muted-foreground text-sm">{app.tagline()}</span>
								</span>
								<span className="mt-auto inline-flex items-center gap-1 font-medium text-sm">
									{m.apps_open()}
									<ArrowRightIcon
										className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180"
										aria-hidden
									/>
								</span>
							</Link>
						</li>
					))}
				</ul>
			</PageSection>
			<p className="max-w-prose text-muted-foreground text-sm">
				{m.apps_guest_note({ days: formatNumber(GUEST_LIFETIME_DAYS) })}
			</p>
		</Page>
	);
}
