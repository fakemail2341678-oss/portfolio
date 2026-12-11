import "@tanstack/react-start/server-only";

/**
 * Marks an HTML page with the language it was rendered in (`Content-Language: ne` for a
 * `/ne/` page), the header's twin of `<html lang>` (decision 0496). Other responses (server
 * functions, files, JSON) pass as they are, and so does one that already names its language.
 * A response whose headers are fixed (a `Response.redirect`) is copied with the header added.
 */
export const withContentLanguage = (response: Response, locale: string): Response => {
	if (!response.headers.get("content-type")?.includes("text/html") || response.headers.has("content-language")) {
		return response;
	}
	try {
		response.headers.set("content-language", locale);
		return response;
	} catch {
		const headers = new Headers(response.headers);
		headers.set("content-language", locale);
		return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
	}
};
