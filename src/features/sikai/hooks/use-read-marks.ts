import { useSuspenseQuery } from "@tanstack/react-query";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { useSession } from "@/hooks/use-session";
import { deleteRows, insertRows } from "@/lib/crud/collection";
import { sikaiReadRows } from "../collection";
import { sikaiKeys } from "../keys";
import { sikaiMutations, sikaiProgressQueryOptions } from "../queries";

/**
 * The learner's read cards (decision 0451), as the page shows them: the loader's answer, with a
 * card marked or unmarked a moment ago already in or out. `userId` is null signed out (no marks,
 * nothing to write). `setRead` marks a card read or unread at once; the server's refusal puts it
 * back, a lost answer is tried again.
 */
export function useReadMarks() {
	const session = useSession();
	const userId = session?.user.id ?? null;
	const { data } = useSuspenseQuery(sikaiProgressQueryOptions(userId));
	const rows = useCrudCollection(sikaiReadRows(userId ?? ""));
	const marks = useLiveRows(rows, data.read);
	const write = useCrudMutation(sikaiMutations.setRead(), {
		invalidate: [sikaiKeys.progress(userId ?? "")],
		optimistic: ({ lesson, read }) =>
			read ? insertRows(rows, [{ id: lesson, readAt: new Date().toISOString() }]) : deleteRows(rows, [lesson]),
	});
	const setRead = (lesson: string, read: boolean) => write.mutate({ lesson, read });
	return { userId, marks, setRead };
}
