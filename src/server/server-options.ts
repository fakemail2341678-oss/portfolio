/**
 * Options of the Node server Nitro builds (`serverEntry` in vite.config.ts, decision 0355):
 * no request may send a body larger than MAX_REQUEST_BYTES, whatever reads it. Server
 * functions and Better Auth read their bodies themselves, and without a cap one request
 * could fill the server's memory. On Vercel the platform's own limit (4.5 MB) applies.
 */
import { MAX_REQUEST_BYTES } from "../lib/http/body-limit";

export default { maxRequestBodySize: MAX_REQUEST_BYTES };
