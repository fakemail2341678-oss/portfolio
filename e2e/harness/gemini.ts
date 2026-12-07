/**
 * Stands in for Google Gemini in e2e (G41, decision 0408): the app's GEMINI_API_BASE points
 * here, so the AI features are on in the suite and their calls are answered without the
 * network. `POST /gemini/v1beta/models/<model>:generateContent` answers one candidate,
 * `:streamGenerateContent` the same as one server-sent event. An answer asked for as JSON
 * (a response schema) is a value that fits the schema; any other is `GEMINI_ANSWER`.
 */
import type { IncomingMessage, ServerResponse } from "node:http";

/** The fake's text: a string in a structured answer, or the whole of a plain one. */
export const GEMINI_ANSWER = "The fake Gemini's answer.";

type Schema = {
	type?: string | string[];
	enum?: unknown[];
	format?: string;
	properties?: Record<string, Schema>;
	items?: Schema;
	anyOf?: Schema[];
	oneOf?: Schema[];
	minItems?: number;
};

/** A value that fits `schema`: the first enum value, today's date, one item of an array. */
const sample = (schema: Schema): unknown => {
	const choice = (schema.anyOf ?? schema.oneOf)?.find((option) => String(option.type).toLowerCase() !== "null");
	if (choice) return sample(choice);
	if (schema.enum?.length) return schema.enum[0];
	const types = (Array.isArray(schema.type) ? schema.type : [schema.type ?? "string"]).map((type) =>
		String(type).toLowerCase(),
	);
	const type = types.find((name) => name !== "null") ?? "null";
	if (type === "object")
		return Object.fromEntries(Object.entries(schema.properties ?? {}).map(([key, value]) => [key, sample(value)]));
	if (type === "array")
		return Array.from({ length: Math.max(1, schema.minItems ?? 1) }, () => sample(schema.items ?? {}));
	if (type === "integer" || type === "number") return 1;
	if (type === "boolean") return false;
	if (type === "null") return null;
	if (schema.format === "date") return new Date().toISOString().slice(0, 10);
	return GEMINI_ANSWER;
};

const readBody = async (request: IncomingMessage): Promise<string> => {
	const chunks: Buffer[] = [];
	for await (const chunk of request) chunks.push(chunk as Buffer);
	return Buffer.concat(chunks).toString("utf8");
};

/** Answers a stand-in request; false when the URL isn't one. */
export async function serveGemini(url: URL, request: IncomingMessage, response: ServerResponse): Promise<boolean> {
	if (!url.pathname.startsWith("/gemini/")) return false;
	const call = /\/models\/([^/:]+):(generateContent|streamGenerateContent)$/.exec(url.pathname);
	if (request.method !== "POST" || !call) {
		response.writeHead(404, { "content-type": "application/json" });
		response.end('{"error":{"code":404,"message":"no such Gemini call"}}');
		return true;
	}
	const body = JSON.parse((await readBody(request)) || "{}") as {
		generationConfig?: { responseSchema?: Schema; responseJsonSchema?: Schema };
	};
	const schema = body.generationConfig?.responseJsonSchema ?? body.generationConfig?.responseSchema;
	const answer = {
		candidates: [
			{
				content: { role: "model", parts: [{ text: schema ? JSON.stringify(sample(schema)) : GEMINI_ANSWER }] },
				finishReason: "STOP",
				index: 0,
			},
		],
		usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 },
		modelVersion: call[1],
	};
	if (call[2] === "generateContent") {
		response.writeHead(200, { "content-type": "application/json" });
		response.end(JSON.stringify(answer));
	} else {
		response.writeHead(200, { "content-type": "text/event-stream" });
		response.end(`data: ${JSON.stringify(answer)}\r\n\r\n`);
	}
	return true;
}
