import { crudCollection } from "@/lib/crud/collection";
import { exampleKeys } from "./keys";
import type { ExampleTask } from "./schema";

/**
 * The example tasks as a TanStack DB collection, the admin lists' kind (`crudCollection`,
 * decision 0294): it follows every cached task list, and the optimistic example's writes
 * (useCrudMutation, decision 0304) change it at once. Imported by the example's component
 * only, below `<DbScope>`.
 */
export const exampleTasksRows = crudCollection<ExampleTask>("examples:tasks", [...exampleKeys.tasks(), "list"]);
