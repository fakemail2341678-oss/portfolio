/**
 * One scheduled job, called from a Coolify scheduled task inside the container
 * (docs/guides/deployment.md, "Coolify"; decision 0344): `node cron.mjs marquee` sends
 * GET /api/cron/marquee to this container's own server with `Authorization: Bearer $CRON_SECRET`,
 * the request Vercel Cron used to send. Exits 1 when the job answers anything but 2xx.
 */
const job = process.argv[2];
if (!job || !/^[a-z-]+$/.test(job)) {
	process.stderr.write("usage: node cron.mjs <job>  (attachments, guests, taskline, marquee, chaal, kharcha)\n");
	process.exit(2);
}
const secret = process.env.CRON_SECRET;
if (!secret) {
	process.stderr.write("cron: CRON_SECRET is not set, so the cron routes answer 404\n");
	process.exit(1);
}

const port = process.env.PORT || "3000";
const response = await fetch(`http://127.0.0.1:${port}/api/cron/${job}`, {
	headers: { authorization: `Bearer ${secret}` },
	signal: AbortSignal.timeout(10 * 60_000),
});
const body = await response.text();
process.stdout.write(`cron ${job}: ${response.status} ${body.slice(0, 2000)}\n`);
if (!response.ok) process.exit(1);
