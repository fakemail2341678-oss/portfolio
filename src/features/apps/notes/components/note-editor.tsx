import { formOptions } from "@tanstack/react-form";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeftIcon, Globe2Icon, LockIcon, Trash2Icon } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { CrudForm, crudFormKey, useCrudForm } from "@/components/crud/use-crud-form";
import { useCrudMutation } from "@/components/crud/use-crud-mutation";
import { CopyButton } from "@/components/data-display/copy-button";
import { useConfirm } from "@/components/dialogs/use-confirm";
import { formValidators, useAppForm } from "@/components/forms";
import { FormSection, StickyFormBar } from "@/components/page/form-layout";
import { Page, PageHeader } from "@/components/page/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ImageGalleryField } from "@/features/attachments/components/image-gallery-field";
import { deleteRows } from "@/lib/crud/collection";
import { absoluteUrl } from "@/lib/seo";
import { m } from "@/paraglide/messages";
import { noteRows } from "../collection";
import { notesKeys } from "../keys";
import { NOTE_UPLOADS } from "../lib/uploads";
import { noteMutations, noteQueryOptions } from "../queries";
import { NOTE_TAG_LENGTH, NOTE_TAGS_MAX, NOTE_TITLE_MAX, type NoteFormValues, noteFormSchema } from "../schema";
import { NOTES_QUOTAS, type Note } from "../types";

const route = getRouteApi("/_apps/apps/notes/$noteId");

/** The public page of a shared note. */
export const sharedNotePath = (token: string) => `/apps/notes/s/${token}`;

/**
 * /apps/notes/$noteId (decision 0190): one note in the editor (title, rich text, tags,
 * images), saved against the version it opened at, and its sharing. A guest can write
 * but not share: sharing makes the note public, which needs an account (0186).
 */
export function NoteEditorPage() {
	const { noteId } = route.useParams();
	const { session } = route.useRouteContext();
	const userId = session.user.id;
	const { data: note } = useSuspenseQuery(noteQueryOptions(userId, noteId));
	return (
		<Page width="full" data-testid="note-editor">
			<Button asChild variant="ghost" size="sm" className="-ms-2 w-fit">
				<Link to="/apps/notes">
					<ArrowLeftIcon aria-hidden className="rtl:rotate-180" />
					{m.notes_back()}
				</Link>
			</Button>
			<PageHeader title={note.title} description={m.notes_editor_description()} />
			<NoteForm key={crudFormKey(note)} note={note} userId={userId} />
			<SharePanel note={note} userId={userId} isGuest={session.isAnonymous === true} />
			<DeleteNote note={note} userId={userId} />
		</Page>
	);
}

const toFormValues = (note: Note): NoteFormValues => ({
	title: note.title,
	body: note.body,
	tags: note.tags,
	images: note.images,
});

function NoteForm({ note, userId }: { note: Note; userId: string }) {
	const queryClient = useQueryClient();
	const uploading = useRef(false);
	const crud = useCrudForm({
		item: note,
		toInput: (values: NoteFormValues) => {
			const parsed = noteFormSchema.parse(values);
			return { ...parsed, images: parsed.images.map(({ id, alt }) => ({ id, alt })) };
		},
		update: noteMutations.save(queryClient, userId),
		invalidate: [notesKeys.list(userId), notesKeys.searches(userId)],
		reload: notesKeys.note(userId, note.id),
	});
	const form = useAppForm({
		...formOptions({ defaultValues: toFormValues(note), validators: formValidators(noteFormSchema) }),
		...crud.formProps,
	});
	return (
		<CrudForm form={form} crud={crud} data-testid="note-form">
			<form.AppField name="title">
				{(field) => <field.TextField label={m.notes_field_title()} maxLength={NOTE_TITLE_MAX} autoComplete="off" />}
			</form.AppField>
			<form.AppField name="body">
				{(field) => <field.RichTextField label={m.notes_field_body()} optional />}
			</form.AppField>
			<form.AppField name="tags">
				{(field) => (
					<field.TagsInputField
						label={m.notes_field_tags()}
						description={m.notes_field_tags_hint({ max: String(NOTE_TAGS_MAX), length: String(NOTE_TAG_LENGTH) })}
						optional
					/>
				)}
			</form.AppField>
			<form.AppField
				name="images"
				validators={{ onSubmit: () => (uploading.current ? m.attachments_field_wait() : undefined) }}
			>
				{() => (
					<ImageGalleryField
						label={m.notes_field_images()}
						scope="notes"
						max={NOTES_QUOTAS.imagesPerNote}
						transport={NOTE_UPLOADS}
						onBusyChange={(busy) => {
							uploading.current = busy;
						}}
					/>
				)}
			</form.AppField>
			<StickyFormBar submitLabel={m.crud_save()} pendingLabel={m.crud_saving()} />
		</CrudForm>
	);
}

function SharePanel({ note, userId, isGuest }: { note: Note; userId: string; isGuest: boolean }) {
	const confirm = useConfirm();
	// Both wait: the server makes the link, and a change of who can read the note shows only once it holds.
	const invalidate = [notesKeys.note(userId, note.id), notesKeys.list(userId), notesKeys.searches(userId)];
	const share = useCrudMutation(noteMutations.share(), { invalidate });
	const unshare = useCrudMutation(noteMutations.unshare(), { invalidate });
	const url = note.shareToken ? absoluteUrl(sharedNotePath(note.shareToken)) : null;

	const start = () => share.mutate(note.id, { onSuccess: () => toast.success(m.notes_toast_shared()) });
	const stop = async () => {
		const confirmed = await confirm({
			title: m.notes_unshare_title(),
			description: m.notes_unshare_body(),
			confirmLabel: m.notes_unshare(),
			destructive: true,
		});
		if (!confirmed) return;
		unshare.mutate(note.id, { onSuccess: () => toast.success(m.notes_toast_unshared()) });
	};

	return (
		<div data-testid="note-share">
			<FormSection title={m.notes_share_title()} description={m.notes_share_description()}>
				{isGuest ? (
					<p className="flex items-start gap-2 text-muted-foreground text-sm">
						<LockIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
						<span>
							{m.notes_share_guest()}{" "}
							<Link to="/upgrade" className="font-medium text-foreground underline underline-offset-4">
								{m.guest_create_account()}
							</Link>
						</span>
					</p>
				) : url ? (
					<div className="flex flex-col gap-3">
						<p className="flex items-center gap-2 text-sm">
							<Globe2Icon className="size-4 text-success" aria-hidden />
							{m.notes_share_on()}
						</p>
						<div className="flex gap-2">
							<label htmlFor="note-share-url" className="sr-only">
								{m.notes_share_link()}
							</label>
							<Input
								id="note-share-url"
								value={url}
								readOnly
								className="font-mono text-sm"
								data-testid="note-share-url"
							/>
							<CopyButton value={url} label={m.notes_share_copy()} />
						</div>
						<Button variant="outline" className="w-fit" onClick={() => void stop()} disabled={unshare.isPending}>
							{m.notes_unshare()}
						</Button>
					</div>
				) : (
					<Button
						variant="outline"
						className="w-fit"
						onClick={start}
						disabled={share.isPending}
						data-testid="note-share-start"
					>
						<Globe2Icon aria-hidden />
						{m.notes_share()}
					</Button>
				)}
			</FormSection>
		</div>
	);
}

function DeleteNote({ note, userId }: { note: Note; userId: string }) {
	const navigate = useNavigate();
	const rows = useCrudCollection(noteRows(userId));
	const remove = useCrudMutation(noteMutations.delete(), {
		// The lists only: this page, still on screen, would be read again as a 404.
		invalidate: [notesKeys.list(userId), notesKeys.searches(userId)],
		optimistic: (id) => deleteRows(rows, [id]),
		// Back to the list at once, where the Undo toast is.
		onChange: () => void navigate({ to: "/apps/notes" }),
		undo: () => m.crud_toast_deleted({ label: note.title }),
	});
	const run = () => remove.mutate(note.id);
	return (
		<div className="flex justify-end border-t pt-6">
			<Button variant="ghost" className="text-destructive" onClick={run} disabled={remove.isPending}>
				<Trash2Icon aria-hidden />
				{m.notes_delete()}
			</Button>
		</div>
	);
}
