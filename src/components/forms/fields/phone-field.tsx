import { type CountryCode, getCountries, getCountryCallingCode, parsePhoneNumberFromString } from "libphonenumber-js";
import { ChevronsUpDownIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { m } from "@/paraglide/messages";
import { useFieldContext } from "../contexts";
import { type FieldBaseProps, FieldLabelText, FieldMessages } from "../field-shell";
import { useFieldA11y } from "../use-field-a11y";
import { OptionList } from "./choice-fields";

// Not registered on useAppForm: libphonenumber-js is about 29 kB gzip, which every form page carried
// while it was (Task 124). Import it where it is used and render it inside form.AppField.

/**
 * Region names come from Intl.DisplayNames in ENGLISH for both locales: desktop
 * Chrome ships no Nepali region names, so asking for "ne" would render different
 * text on the server (full ICU) and in the browser, i.e. a hydration mismatch.
 */
const regionNames = (() => {
	try {
		return new Intl.DisplayNames(["en"], { type: "region" });
	} catch {
		return undefined;
	}
})();

const COUNTRIES = getCountries()
	.map((code) => ({
		code,
		callingCode: getCountryCallingCode(code),
		name: regionNames?.of(code) ?? code,
	}))
	.sort((a, b) => a.name.localeCompare(b.name, "en"));

const digitsOnly = (value: string) =>
	value.replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966)).replace(/\D/g, "");

/**
 * E.164 for a country + national digits ("" when no digits). libphonenumber knows each country's
 * trunk prefix: Nepal's "01-4412345" drops its 0, Italy's "06 1234 5678" keeps it. A number it
 * can't read yet (still being typed) drops its leading zeros.
 */
const toE164 = (country: CountryCode, national: string) => {
	const digits = digitsOnly(national);
	const parsed = digits ? parsePhoneNumberFromString(digits, country) : undefined;
	if (parsed) return parsed.number;
	const rest = digits.replace(/^0+/, "");
	return rest ? `+${getCountryCallingCode(country)}${rest}` : "";
};

/** The country and the national number of a stored value; one of no country (+800) shows as stored. */
const fromE164 = (value: string | undefined, fallback: CountryCode) => {
	const parsed = value ? parsePhoneNumberFromString(value) : undefined;
	return parsed?.country
		? { country: parsed.country, national: parsed.formatNational() }
		: { country: fallback, national: value ?? "" };
};

/** What a PhoneField takes: the base props and the default country. */
export type PhoneFieldProps = FieldBaseProps & {
	/** Initial country when the value is empty. Defaults to Nepal (+977). */
	defaultCountry?: CountryCode;
};

/**
 * Country picker + national number. Stores E.164 ("+9779812345678"); validate
 * with phone() from src/lib/validation.ts (libphonenumber-js rules per country).
 * Accepts Devanagari digits, spaces and dashes; formats the number on blur.
 */
export function PhoneField({ label, description, optional, defaultCountry = "NP" }: PhoneFieldProps) {
	const field = useFieldContext<string>();
	const a11y = useFieldA11y(label);
	const value = field.state.value ?? "";
	const initial = useMemo(() => fromE164(value, defaultCountry), [value, defaultCountry]);
	const [country, setCountry] = useState<CountryCode>(initial.country);
	const [national, setNational] = useState(initial.national);
	const [open, setOpen] = useState(false);
	const latest = useRef({ country, national });
	latest.current = { country, national };

	// Resync from outside changes (reset, setFieldValue).
	useEffect(() => {
		if (toE164(latest.current.country, latest.current.national) !== value) {
			setCountry(initial.country);
			setNational(initial.national);
		}
	}, [value, initial]);

	const update = (nextCountry: CountryCode, nextNational: string) => {
		setCountry(nextCountry);
		setNational(nextNational);
		field.handleChange(toE164(nextCountry, nextNational));
	};

	const selected = COUNTRIES.find((entry) => entry.code === country);
	const describedBy = a11y.describedBy(Boolean(description));

	return (
		<Field data-invalid={a11y.invalid || undefined}>
			<FieldLabel htmlFor={a11y.id}>
				<FieldLabelText label={label} optional={optional} />
			</FieldLabel>
			<div className="flex gap-2">
				<Popover
					open={open}
					onOpenChange={(next) => {
						setOpen(next);
						if (!next) field.handleBlur();
					}}
				>
					<PopoverTrigger asChild>
						<Button
							type="button"
							variant="outline"
							role="combobox"
							aria-expanded={open}
							aria-controls={`${a11y.id}-countries`}
							aria-label={`${m.phone_country()}: ${selected?.name ?? country} +${selected?.callingCode ?? ""}`}
							className="shrink-0 font-normal"
						>
							{country} +{selected?.callingCode}
							<ChevronsUpDownIcon className="opacity-50" aria-hidden />
						</Button>
					</PopoverTrigger>
					<PopoverContent className="w-72 p-0" align="start">
						<OptionList
							listId={`${a11y.id}-countries`}
							options={COUNTRIES.map((entry) => ({
								value: entry.code,
								label: `${entry.name} (+${entry.callingCode})`,
							}))}
							isSelected={(code) => code === country}
							onSelect={(code) => {
								const next = COUNTRIES.find((entry) => entry.code === code)?.code ?? country;
								update(next, national);
								setOpen(false);
							}}
						/>
					</PopoverContent>
				</Popover>
				<Input
					id={a11y.id}
					name={field.name}
					type="tel"
					inputMode="tel"
					autoComplete="tel-national"
					value={national}
					aria-invalid={a11y.invalid || undefined}
					aria-describedby={describedBy}
					onChange={(event) => update(country, event.target.value)}
					onBlur={() => {
						const parsed = parsePhoneNumberFromString(toE164(country, national));
						if (parsed?.isValid()) setNational(parsed.formatNational());
						field.handleBlur();
					}}
				/>
			</div>
			<FieldMessages
				descriptionId={a11y.descriptionId}
				description={description}
				errorId={a11y.errorId}
				errors={a11y.errors}
			/>
		</Field>
	);
}
