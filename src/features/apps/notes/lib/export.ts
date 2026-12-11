import { formatDate } from "@/lib/i18n/intl";
import { localizedValue } from "@/lib/i18n/localized";
import { m } from "@/paraglide/messages";
import type { NoteExport } from "../types";

/** Text Markdown would read as syntax (the bodies come escaped from the server). */
const escapeMarkdown = (text: string) => text.replace(/[\\`*_[\]<>~|]/g, "\\$&");

/**
 * The Markdown file of Notes' export (Task 55, decision 0481): each note a `#` section (the
 * editor's headings are `##` and `###`, so they sit under it), a line of its tags, flags and
 * date, its body, then its images; a rule between notes. Call it at render time: the words
 * are the reader's language.
 */
export function notesMarkdown(notes: ReadonlyArray<NoteExport>): string {
	const sections = notes.map((note) => {
		const facts = [
			note.tags.length > 0 ? m.notes_export_tags({ tags: note.tags.map(escapeMarkdown).join(", ") }) : null,
			note.pinned ? m.notes_export_pinned() : null,
			note.archived ? m.notes_export_archived() : null,
			m.notes_export_updated({ date: formatDate(note.updatedAt) }),
		].filter(Boolean);
		const images = note.images.map((image) => `![${escapeMarkdown(localizedValue(image.alt))}](${image.url})`);
		return [
			`# ${escapeMarkdown(note.title.trim() || m.notes_untitled())}`,
			`*${facts.join(" · ")}*`,
			note.markdown,
			...images,
		]
			.filter(Boolean)
			.join("\n\n");
	});
	return `${sections.join("\n\n---\n\n")}\n`;
}
