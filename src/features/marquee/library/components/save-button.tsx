import { CheckIcon, HeartIcon, PlusIcon, ThumbsDownIcon, ThumbsUpIcon } from "lucide-react";
import { createContext, type ReactNode, useContext, useState } from "react";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { type CrudCollection, deleteRows, insertRows } from "@/lib/crud/collection";
import { cn } from "@/lib/utils";
import { m } from "@/paraglide/messages";
import { marqueeLibraryKeys } from "../../keys";
import { marqueeSavedRows } from "../collection";
import { useSaved } from "../hooks/use-saved";
import { useEnsureViewer, useWithViewer } from "../hooks/use-viewer-session";
import { type SavedRow, savedId, titleKey } from "../lib/rows";
import { marqueeLibraryMutations } from "../queries";
import type { LibraryMedia } from "../types";

/**
 * My List, ♥ and Like (PLAN Task 67, decisions 0240 and 0333): the buttons on cards, the
 * title page, a person's page and the player. Each reads what the profile saved (the layout
 * loaded it for a session) and writes through the write hook over the saved collection: the
 * change shows at once, a refusal takes it back with a toast, a lost answer is sent again.
 * With no session a Marquee guest starts first, as the marks do.
 */

type TitleRef = { media: LibraryMedia; id: number; title: string };

const INVALIDATE = [marqueeLibraryKeys.all];

/** An entry on (shown at once, first in its list) or off. */
const setRow = (rows: CrudCollection<SavedRow>, id: string, on: boolean) =>
	on ? insertRows(rows, [{ id }]) : deleteRows(rows, [id]);

function useListToggle(ref: TitleRef, kind: "watchlist" | "favourite", playerMounted?: boolean) {
	const saved = useSaved();
	const rows = useCrudCollection(marqueeSavedRows);
	const { starting, withViewer } = useWithViewer(playerMounted);
	const listed = useCrudMutation(marqueeLibraryMutations.setListed(), {
		invalidate: INVALIDATE,
		optimistic: (input) => setRow(rows, savedId(input.kind, titleKey(input)), input.on),
	});
	const on = saved[kind].includes(titleKey(ref));
	const toggle = () => withViewer(() => listed.mutate({ media: ref.media, id: ref.id, kind, on: !on }));
	return { on, pending: starting, toggle };
}

/** + My List as a labelled button (the title page). */
export function ListButton({ title, size = "lg" }: { title: TitleRef; size?: "sm" | "lg" }) {
	const { on, pending, toggle } = useListToggle(title, "watchlist");
	return (
		<Button variant="ghost" size={size} onClick={toggle} disabled={pending} aria-pressed={on} data-testid="list-toggle">
			{on ? <CheckIcon aria-hidden className="text-pd-action" /> : <PlusIcon aria-hidden />}
			{m.marquee_my_list()}
		</Button>
	);
}

/** An icon button with its name for screen readers (and the pointer's tooltip). */
function IconToggle({
	on,
	pending,
	onClick,
	label,
	icon,
	testId,
	className,
}: {
	on: boolean;
	pending: boolean;
	onClick: () => void;
	label: string;
	icon: ReactNode;
	testId: string;
	className?: string;
}) {
	return (
		<Button
			variant="ghost"
			size="icon"
			onClick={onClick}
			disabled={pending}
			aria-pressed={on}
			title={label}
			className={className}
			data-testid={testId}
		>
			{icon}
			<span className="sr-only">{label}</span>
		</Button>
	);
}

/** + My List as an icon (the player's bar). */
export function ListIconButton({ title, playerMounted }: { title: TitleRef; playerMounted?: boolean }) {
	const { on, pending, toggle } = useListToggle(title, "watchlist", playerMounted);
	return (
		<IconToggle
			on={on}
			pending={pending}
			onClick={toggle}
			label={on ? m.marquee_list_remove({ title: title.title }) : m.marquee_list_add({ title: title.title })}
			icon={on ? <CheckIcon aria-hidden className="text-pd-action" /> : <PlusIcon aria-hidden />}
			testId="list-toggle"
		/>
	);
}

/** ♥ on a title. */
export function HeartButton({ title, playerMounted }: { title: TitleRef; playerMounted?: boolean }) {
	const { on, pending, toggle } = useListToggle(title, "favourite", playerMounted);
	return (
		<IconToggle
			on={on}
			pending={pending}
			onClick={toggle}
			label={on ? m.marquee_favourite_remove({ title: title.title }) : m.marquee_favourite_add({ title: title.title })}
			icon={<HeartIcon aria-hidden className={on ? "fill-current text-pd-action" : undefined} />}
			testId="favourite-toggle"
		/>
	);
}

/** ♥ on a person (their page). */
export function PersonHeartButton({ id, name }: { id: number; name: string }) {
	const saved = useSaved();
	const rows = useCrudCollection(marqueeSavedRows);
	const { starting: pending, withViewer } = useWithViewer();
	const favourite = useCrudMutation(marqueeLibraryMutations.setPersonFavourite(), {
		invalidate: INVALIDATE,
		optimistic: (input) => setRow(rows, savedId("people", input.id), input.on),
	});
	const on = saved.people.includes(id);
	const toggle = () => withViewer(() => favourite.mutate({ id, on: !on }));
	return (
		<Button
			variant="outline"
			size="sm"
			onClick={toggle}
			disabled={pending}
			aria-pressed={on}
			className="self-start"
			data-testid="person-favourite"
		>
			<HeartIcon aria-hidden className={on ? "fill-current text-pd-action" : undefined} />
			{on ? m.marquee_person_favourite_on() : m.marquee_person_favourite({ name })}
		</Button>
	);
}

/** Like and Not for me: pressing the pressed one takes it back. */
export function RateButtons({ title }: { title: TitleRef }) {
	const saved = useSaved();
	const rows = useCrudCollection(marqueeSavedRows);
	const { starting: pending, withViewer } = useWithViewer();
	const rating = useCrudMutation(marqueeLibraryMutations.rate(), {
		invalidate: INVALIDATE,
		optimistic: (input) => {
			const key = titleKey(input);
			setRow(rows, savedId("likes", key), input.value === "like");
			setRow(rows, savedId("dislikes", key), input.value === "dislike");
		},
	});
	const key = titleKey(title);
	const current = saved.likes.includes(key) ? "like" : saved.dislikes.includes(key) ? "dislike" : null;
	const rate = (value: "like" | "dislike") =>
		withViewer(() => rating.mutate({ media: title.media, id: title.id, value: current === value ? null : value }));
	return (
		<span className="inline-flex items-center">
			<IconToggle
				on={current === "like"}
				pending={pending}
				onClick={() => rate("like")}
				label={m.marquee_rate_like()}
				icon={<ThumbsUpIcon aria-hidden className={current === "like" ? "fill-current text-pd-action" : undefined} />}
				testId="rate-like"
			/>
			<IconToggle
				on={current === "dislike"}
				pending={pending}
				onClick={() => rate("dislike")}
				label={m.marquee_rate_dislike()}
				icon={
					<ThumbsDownIcon aria-hidden className={current === "dislike" ? "fill-current text-pd-action" : undefined} />
				}
				testId="rate-dislike"
			/>
		</span>
	);
}

/** The cards' shared write: whether there is a session, and the save itself (a guest started first without one). */
type CardToggles = {
	signedIn: boolean;
	send: (title: TitleRef, kind: "watchlist" | "favourite", on: boolean) => Promise<void>;
};

const CardTogglesContext = createContext<CardToggles | null>(null);

/**
 * The write half of every card's + My List and ♥, once for the whole frame (Task 124). Each card
 * used to hold its own collection, write hook and guest starter: a home of 200 posters spent about
 * 50 ms of its server render and as much of its hydration on them. The write is the same (the
 * write hook over the saved collection); a card keeps only whether its own guest is starting.
 */
export function CardTogglesProvider({ children }: { children: ReactNode }) {
	const rows = useCrudCollection(marqueeSavedRows);
	const session = useSession();
	const ensureViewer = useEnsureViewer();
	const listed = useCrudMutation(marqueeLibraryMutations.setListed(), {
		invalidate: INVALIDATE,
		optimistic: (input) => setRow(rows, savedId(input.kind, titleKey(input)), input.on),
	});
	const send = async (title: TitleRef, kind: "watchlist" | "favourite", on: boolean) => {
		if (!session && !(await ensureViewer())) return;
		listed.mutate({ media: title.media, id: title.id, kind, on });
	};
	return <CardTogglesContext value={{ signedIn: Boolean(session), send }}>{children}</CardTogglesContext>;
}

/** What a poster's toggle takes: the title, and which list it toggles. */
type CardListToggleProps = {
	title: TitleRef;
	/** ♥'s grid toggles ♥ instead. */
	kind?: "watchlist" | "favourite";
};

/**
 * + My List on a poster: over the picture's corner, like Continue watching's *Remove*.
 * A fine pointer sees it on the card's hover or focus; touch always; a listed title
 * always shows its tick. Inside Marquee's frame it writes through CardTogglesProvider;
 * elsewhere (a story) through hooks of its own.
 */
export function CardListToggle(props: CardListToggleProps) {
	const shared = useContext(CardTogglesContext);
	return shared ? <SharedCardListToggle {...props} shared={shared} /> : <OwnCardListToggle {...props} />;
}

function SharedCardListToggle({ title, kind = "watchlist", shared }: CardListToggleProps & { shared: CardToggles }) {
	const saved = useSaved();
	const [starting, setStarting] = useState(false);
	const on = saved[kind].includes(titleKey(title));
	const toggle = () => {
		if (shared.signedIn) {
			void shared.send(title, kind, !on);
			return;
		}
		setStarting(true);
		void shared.send(title, kind, !on).finally(() => setStarting(false));
	};
	return <CardToggleButton title={title} kind={kind} on={on} pending={starting} toggle={toggle} />;
}

function OwnCardListToggle({ title, kind = "watchlist" }: CardListToggleProps) {
	const { on, pending, toggle } = useListToggle(title, kind);
	return <CardToggleButton title={title} kind={kind} on={on} pending={pending} toggle={toggle} />;
}

function CardToggleButton({
	title,
	kind,
	on,
	pending,
	toggle,
}: {
	title: TitleRef;
	kind: "watchlist" | "favourite";
	on: boolean;
	pending: boolean;
	toggle: () => void;
}) {
	const label =
		kind === "favourite"
			? on
				? m.marquee_favourite_remove({ title: title.title })
				: m.marquee_favourite_add({ title: title.title })
			: on
				? m.marquee_list_remove({ title: title.title })
				: m.marquee_list_add({ title: title.title });
	return (
		<Button
			variant="ghost"
			size="icon"
			onClick={toggle}
			disabled={pending}
			aria-pressed={on}
			title={label}
			className={cn(
				"size-8 rounded-none bg-black/60 text-pd-on-picture hover:bg-black/80 hover:text-pd-on-picture",
				on
					? null
					: "opacity-0 focus-visible:opacity-100 group-focus-within/card:opacity-100 group-hover/card:opacity-100 pointer-coarse:opacity-100",
			)}
			data-testid={kind === "favourite" ? "card-favourite-toggle" : "card-list-toggle"}
		>
			{kind === "favourite" ? (
				<HeartIcon aria-hidden className={on ? "fill-current text-pd-action" : undefined} />
			) : on ? (
				<CheckIcon aria-hidden className="text-pd-action" />
			) : (
				<PlusIcon aria-hidden />
			)}
			<span className="sr-only">{label}</span>
		</Button>
	);
}
