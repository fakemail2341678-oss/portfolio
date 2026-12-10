/**
 * Your place in the course (decision 0451): the card to read next, from the cards marked read.
 * It is the first unread card after the one marked last, so a learner who skips ahead goes on
 * from there; with none unread after it, the first unread card from the start; with every card
 * read, none. With nothing read, the first card.
 *
 *     nextCard(["a", "b", "c", "d"], [{ id: "c", readAt: "…" }])            // "d"
 *     nextCard(["a", "b", "c"], [{ id: "c", readAt: "2" }, { id: "a", readAt: "1" }]) // "b"
 */
export function nextCard(
	order: ReadonlyArray<string>,
	read: ReadonlyArray<{ id: string; readAt: string }>,
): string | undefined {
	const done = new Set(read.map((mark) => mark.id));
	const last = read.reduce<{ id: string; readAt: string } | undefined>(
		(latest, mark) => (!latest || mark.readAt > latest.readAt ? mark : latest),
		undefined,
	);
	const from = last ? order.indexOf(last.id) + 1 : 0;
	return [...order.slice(from), ...order.slice(0, from)].find((slug) => !done.has(slug));
}
