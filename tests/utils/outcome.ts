import { isAppError } from "@/lib/errors";

/**
 * How a call ends, for the access matrices and the refusals tests (decision 0312: the
 * products' and the apps' server tests each copied these). Anything but an `AppError`
 * is a bug and fails the test.
 */

/** The refusal's code (`NOT_FOUND`, `FORBIDDEN`, …), or "ok". */
export const code = async (promise: Promise<unknown>): Promise<string> => {
	try {
		await promise;
		return "ok";
	} catch (error) {
		if (isAppError(error)) return error.code;
		throw error;
	}
};

/** The localized reason a refusal carries (its form error, else its code), or "ok". */
export const reason = async (promise: Promise<unknown>): Promise<string> => {
	try {
		await promise;
	} catch (error) {
		// Intl puts a no-break space between a code and its amount.
		if (isAppError(error)) return (error.fieldErrors?._form?.[0] ?? error.code).replace(/\s/g, " ");
		throw error;
	}
	return "ok";
};
