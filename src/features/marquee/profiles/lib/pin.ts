import { latinDigits } from "@/lib/i18n/intl";

/** What a PIN's field keeps of what's typed: at most four digits, Nepali ones read as the same. */
export const pinDigits = (typed: string) => latinDigits(typed).replace(/\D/g, "").slice(0, 4);
