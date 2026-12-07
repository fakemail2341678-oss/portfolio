import { mutationOptions, type QueryClient, queryOptions } from "@tanstack/react-query";
import {
	createNote,
	deleteNote,
	getNote,
	listNotes,
	searchNotes,
	setNoteFlags,
	shareNote,
	unshareNote,
	updateNote,
} from "@/functions/apps/notes";
import { getSharedNote } from "@/functions/apps/notes-public";
import { deletedAlready } from "@/lib/crud/write-endings";
import { notesKeys } from "./keys";
import type { CreateNoteInput, SetNoteFlagsInput, UpdateNoteInput } from "./schema";

export const notesListQueryOptions = (userId: string) =>
	queryOptions({ queryKey: notesKeys.list(userId), queryFn: () => listNotes() });

export const notesSearchQueryOptions = (userId: string, q: string) =>
	queryOptions({ queryKey: notesKeys.search(userId, q), queryFn: () => searchNotes({ data: { q } }) });

export const noteQueryOptions = (userId: string, id: string) =>
	queryOptions({ queryKey: notesKeys.note(userId, id), queryFn: () => getNote({ data: { id } }) });

export const sharedNoteQueryOptions = (token: string) =>
	queryOptions({ queryKey: notesKeys.shared(token), queryFn: () => getSharedNote({ data: { token } }) });

/**
 * Notes' writes, run by useCrudMutation over `noteRows` (./collection.ts, decision 0321).
 * Flags set fields and a delete whose note is gone has done its job, so both are safe to
 * send again. A new note, the editor's save and sharing wait for the server.
 */
export const noteMutations = {
	create: () =>
		mutationOptions({
			mutationKey: [...notesKeys.all, "create"],
			mutationFn: (input: CreateNoteInput) => createNote({ data: input }),
		}),
	/** The editor's save: the answer is the saved note, put in its query (the next save starts from its version). */
	save: (queryClient: QueryClient, userId: string) =>
		mutationOptions({
			mutationKey: [...notesKeys.all, "save"],
			mutationFn: (input: UpdateNoteInput) => updateNote({ data: input }),
			onSuccess: (note) => queryClient.setQueryData(notesKeys.note(userId, note.id), note),
		}),
	setFlags: () =>
		mutationOptions({
			mutationKey: [...notesKeys.all, "flags"],
			mutationFn: (input: SetNoteFlagsInput) => setNoteFlags({ data: input }),
		}),
	delete: () =>
		mutationOptions({
			mutationKey: [...notesKeys.all, "delete"],
			mutationFn: (id: string) => deleteNote({ data: { id } }).catch(deletedAlready),
		}),
	share: () =>
		mutationOptions({
			mutationKey: [...notesKeys.all, "share"],
			mutationFn: (id: string) => shareNote({ data: { id } }),
		}),
	unshare: () =>
		mutationOptions({
			mutationKey: [...notesKeys.all, "unshare"],
			mutationFn: (id: string) => unshareNote({ data: { id } }),
		}),
};
