import { lazy, Suspense, useState } from "react";
import { m } from "@/paraglide/messages";
import { SectionHeading } from "../primitives/section-header";
import { AskForm } from "./ask-form";

const loadThread = () => import("./ask-thread");
const AskThread = lazy(loadThread);

/**
 * "Ask about my work" (decision 0378), on the about page when the server has a Gemini key:
 * a question box whose answers an AI writes from the site's own content. Its chat (TanStack
 * AI) loads only when the visitor shows they may ask, so the page carries none of it. It
 * needs the page's script: without it, the note points to the contact page.
 */
export function AskSection({ name }: { name: string }) {
	const [first, setFirst] = useState<string | null>(null);
	const suggestions = [
		m.portfolio_ask_suggestion_projects(),
		m.portfolio_ask_suggestion_stack({ name }),
		m.portfolio_ask_suggestion_quality({ name }),
	];

	return (
		<section aria-labelledby="ask-title" className="hm-section">
			<div className="hm-container hm-grid gap-y-10">
				<SectionHeading
					id="ask-title"
					title={m.portfolio_ask_heading()}
					intro={m.portfolio_ask_intro()}
					className="col-span-4 md:col-span-5"
				/>
				<div className="col-span-4 md:col-span-7">
					<noscript>
						<p className="bg-hm-ground-2 px-4 py-3 text-hm-body">{m.portfolio_ask_needs_script()}</p>
					</noscript>
					{first === null ? (
						<AskForm busy={false} onAsk={setFirst} onIntent={loadThread} suggestions={suggestions} />
					) : (
						<Suspense fallback={<AskForm busy onAsk={() => {}} />}>
							<AskThread first={first} />
						</Suspense>
					)}
				</div>
			</div>
		</section>
	);
}
