import { searchMarqueeTitles } from "@/functions/marquee-admin/curation";

/** The title picker's search (forms that pick a title). */
export const searchTitleOptions = (q: string) => searchMarqueeTitles({ data: { q } });
