import { REGEXP_ONLY_DIGITS } from "input-otp";
import { Field, FieldLabel } from "@/components/ui/field";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useFieldContext } from "../contexts";
import { type FieldBaseProps, FieldLabelText, FieldMessages } from "../field-shell";
import { useFieldA11y } from "../use-field-a11y";

/**
 * Six-digit code boxes backed by a single real input (input-otp): pasting a whole
 * code fills every box, and autocomplete="one-time-code" lets phones offer the
 * code from an SMS/email.
 */
export function OtpField({ label, description, optional, length = 6 }: FieldBaseProps & { length?: number }) {
	const field = useFieldContext<string>();
	const a11y = useFieldA11y(label);
	return (
		<Field data-invalid={a11y.invalid || undefined}>
			<FieldLabel htmlFor={a11y.id}>
				<FieldLabelText label={label} optional={optional} />
			</FieldLabel>
			<InputOTP
				id={a11y.id}
				name={field.name}
				maxLength={length}
				pattern={REGEXP_ONLY_DIGITS}
				inputMode="numeric"
				autoComplete="one-time-code"
				value={field.state.value ?? ""}
				onChange={(value) => field.handleChange(value)}
				onBlur={field.handleBlur}
				aria-invalid={a11y.invalid || undefined}
				aria-describedby={a11y.describedBy(Boolean(description))}
			>
				<InputOTPGroup>
					{Array.from({ length }, (_, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: slots are positional (one per digit).
						<InputOTPSlot key={index} index={index} aria-invalid={a11y.invalid || undefined} />
					))}
				</InputOTPGroup>
			</InputOTP>
			<FieldMessages
				descriptionId={a11y.descriptionId}
				description={description}
				errorId={a11y.errorId}
				errors={a11y.errors}
			/>
		</Field>
	);
}
