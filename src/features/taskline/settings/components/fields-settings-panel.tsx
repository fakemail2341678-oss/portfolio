import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { useCrudCollection, useLiveRows } from "@/components/crud/use-crud-collection";
import { FormSection } from "@/components/page/form-layout";
import { Badge } from "@/components/ui/badge";
import { compareOrderKeys } from "@/lib/fractional-index";
import { m } from "@/paraglide/messages";
import { type FieldEditing, FieldsEditor } from "../../custom-fields/components/fields-editor";
import { FIELD_TYPE_LABELS } from "../../labels";
import { projectTasksQueryOptions } from "../../queries";
import { projectFieldRows } from "../collection";
import { useFieldWrites } from "../hooks/use-field-writes";

const route = getRouteApi("/_taskline/app/taskline/_shell/$ws/p/$key/settings/fields");

/**
 * Custom fields (Task 55): the project's own (its lead's: new, edited, reordered,
 * archived, deleted) and, read-only here, the workspace's (the admin's). Every change shows
 * at once (`useFieldWrites`, decision 0325): a refused save opens its dialog again, a delete
 * has Undo.
 */
export function FieldsSettings() {
	const { session } = route.useRouteContext();
	const { ws, key } = route.useParams();
	const userId = session.user.id;
	const { data } = useSuspenseQuery(projectTasksQueryOptions(userId, ws, key));
	const fields = useLiveRows(useCrudCollection(projectFieldRows(userId, ws, key)), data.fields);
	const [editing, setEditing] = useState<FieldEditing>(null);
	const writes = useFieldWrites(userId, ws, key, data.project.id, setEditing);
	const own = fields
		.filter((field) => field.projectId !== null)
		.sort((a, b) => compareOrderKeys(a.position, b.position));
	const shared = fields.filter((field) => field.projectId === null && !field.archived);

	return (
		<FormSection title={m.taskline_settings_fields()} description={m.taskline_settings_fields_description()}>
			<FieldsEditor
				fields={own}
				data-testid="project-fields"
				editing={editing}
				onEditing={setEditing}
				writes={writes}
			/>
			{shared.length > 0 ? (
				<div className="flex flex-col gap-2 border-t pt-4">
					<h3 className="font-medium text-body">{m.taskline_fields_workspace()}</h3>
					<p className="text-muted-foreground text-sm">{m.taskline_fields_workspace_note()}</p>
					<ul className="flex flex-wrap gap-2">
						{shared.map((field) => (
							<li key={field.id} className="inline-flex items-center gap-1.5 rounded-full border px-2 text-caption">
								{field.name}
								<Badge variant="outline" className="h-4 px-1 text-[0.65rem]">
									{FIELD_TYPE_LABELS[field.type]()}
								</Badge>
							</li>
						))}
					</ul>
				</div>
			) : null}
		</FormSection>
	);
}
