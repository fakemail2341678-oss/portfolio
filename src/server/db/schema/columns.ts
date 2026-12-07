import { is, SQL, sql } from "drizzle-orm";
import { type ExtraConfigColumn, index, jsonb } from "drizzle-orm/pg-core";

/**
 * A GIN trigram index (pg_trgm, migration 0069, decision 0377) on a column or an expression a list
 * searches: it serves `textSearch`'s "contains" and close spelling alike. An expression must be the
 * same SQL the repository searches (`sql`${table.title}->>'en'``), or the planner won't use it.
 * Every column a list's search ORs together needs one, or the search reads the table whole anyway.
 */
export const trigramIndex = (name: string, target: ExtraConfigColumn | SQL) =>
	index(name).using("gin", is(target, SQL) ? sql`(${target}) gin_trgm_ops` : target.op("gin_trgm_ops"));

/** Text in both languages, as LocalizedField edits it (src/lib/i18n/localized.ts; no imports here, for drizzle-kit). */
export type LocalizedJson = { en: string; ne: string };

/**
 * A `{ en, ne }` jsonb column (decision 0176): one column per localized field,
 * not one column per language, so a third language needs no migration. Nepali
 * may be empty; readers fall back to English.
 *
 *   title: localizedText().notNull(),
 */
export const localizedText = () => jsonb().$type<LocalizedJson>();

/** An empty localized value: a column default. */
export const EMPTY_LOCALIZED: LocalizedJson = { en: "", ne: "" };
