/**
 * The largest request body the server reads (decision 0355): what Vercel allows a function,
 * so the app accepts the same on every host. Files never come through it (uploads go to
 * Cloudinary); the largest bodies are a CSV or PGN import.
 */
export const MAX_REQUEST_BYTES = 4.5 * 1024 * 1024;
