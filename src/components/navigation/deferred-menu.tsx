import { Slot } from "radix-ui";
import { type ComponentType, type KeyboardEvent, type PointerEvent, type ReactElement, useState } from "react";

/** What a deferred menu's component receives besides its own props: the trigger to wrap, and whether it opens at once. */
export type DeferredMenuProps = { trigger: ReactElement; defaultOpen: boolean };

type MenuLoader<P> = () => Promise<ComponentType<P & DeferredMenuProps>>;

const loaded = new WeakMap<MenuLoader<never>, ComponentType<never>>();
const pending = new WeakMap<MenuLoader<never>, Promise<ComponentType<never>>>();

const fetchMenu = <P,>(load: MenuLoader<P>): Promise<ComponentType<P & DeferredMenuProps>> => {
	const key = load as MenuLoader<never>;
	let promise = pending.get(key) as Promise<ComponentType<P & DeferredMenuProps>> | undefined;
	if (!promise) {
		promise = load().then((menu) => {
			loaded.set(key, menu as ComponentType<never>);
			return menu;
		});
		// A failed download is tried again on the next press.
		promise.catch(() => pending.delete(key));
		pending.set(key, promise as Promise<ComponentType<never>>);
	}
	return promise;
};

/** The keys that open a Radix dropdown from its trigger. */
const OPEN_KEYS = new Set(["Enter", " ", "ArrowDown"]);

/**
 * A dropdown menu whose code loads on first use (Task 19). Until then it renders only `trigger`,
 * marked as a menu button, so the Radix menu stack (about 25 kB gzip) is not in the JavaScript of
 * every page that shows a theme toggle or a user menu. Hovering or focusing the trigger fetches the
 * menu; pressing it (a primary pointer, Enter, Space or ArrowDown, as Radix's trigger) mounts the
 * real menu, open. Once loaded, the menu renders at once wherever it appears again.
 *
 * `load` must be a module-level function (it keys the cache), resolving to a component that renders
 * `<DropdownMenu defaultOpen={defaultOpen}>` with `<DropdownMenuTrigger asChild>{trigger}</…>`.
 */
export function DeferredMenu<P extends object>({
	trigger,
	load,
	props,
}: {
	trigger: ReactElement;
	load: MenuLoader<P>;
	props: P;
}) {
	const [Menu, setMenu] = useState(() => loaded.get(load as MenuLoader<never>) as ComponentType<P & DeferredMenuProps>);
	const [open, setOpen] = useState(false);

	if (Menu) return <Menu {...props} trigger={trigger} defaultOpen={open} />;

	const prefetch = () => void fetchMenu(load).catch(() => {});
	const activate = () => {
		setOpen(true);
		fetchMenu(load).then(
			(menu) => setMenu(() => menu),
			() => setOpen(false),
		);
	};
	return (
		<Slot.Root
			aria-haspopup="menu"
			aria-expanded={false}
			data-state="closed"
			onPointerEnter={prefetch}
			onFocus={prefetch}
			onPointerDown={(event: PointerEvent) => {
				if (event.button !== 0 || event.ctrlKey) return;
				event.preventDefault();
				activate();
			}}
			// keys: the same keys as Radix's trigger, which this element stands in for.
			onKeyDown={(event: KeyboardEvent) => {
				if (!OPEN_KEYS.has(event.key)) return;
				event.preventDefault();
				activate();
			}}
		>
			{trigger}
		</Slot.Root>
	);
}
