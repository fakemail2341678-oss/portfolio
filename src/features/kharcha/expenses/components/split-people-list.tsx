import type { ReactNode } from "react";
import { m } from "@/paraglide/messages";
import { PersonAvatar } from "../../kit/components/person-avatar";
import type { KharchaPerson } from "../../types";

/**
 * One row per person, ruled under each, as the comp draws them: their plate, their name (the
 * caller's own under "You", "paid" under a payer), a control, and at the end their share or
 * their part of the total.
 */
export function SplitPeopleList({
	people,
	everyone,
	nameOf,
	payers = [],
	render,
	end,
}: {
	people: ReadonlyArray<string>;
	everyone: ReadonlyArray<KharchaPerson>;
	nameOf: (personId: string) => string;
	payers?: ReadonlyArray<string>;
	render?: (personId: string) => ReactNode;
	end?: ((personId: string) => ReactNode) | undefined;
}) {
	return (
		<ul className="flex flex-col divide-y divide-kh-rule border-kh-rule border-y">
			{people.map((personId) => {
				const person = everyone.find((each) => each.id === personId);
				const under = person?.isMe ? person.name : payers.includes(personId) ? m.kharcha_split_row_paid() : null;
				return (
					<li
						key={personId}
						className="grid min-h-15 grid-cols-[auto_minmax(0,1fr)_auto_minmax(3.5rem,auto)] items-center gap-3 px-4 py-2 sm:px-6"
						data-testid="kharcha-split-person"
					>
						{person ? <PersonAvatar name={person.name} color={person.color} /> : <span className="size-8" />}
						<span className="flex min-w-0 flex-col">
							<span className="truncate font-medium text-sm">{nameOf(personId)}</span>
							{under ? <span className="truncate text-caption text-kh-muted">{under}</span> : null}
						</span>
						{render ? render(personId) : <span />}
						<span className="text-end">{end ? end(personId) : null}</span>
					</li>
				);
			})}
		</ul>
	);
}
