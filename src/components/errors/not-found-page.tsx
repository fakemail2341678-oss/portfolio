import { StatusPage } from "./status-page";

/** The router's 404 (`notFoundComponent`, so it takes no props of its own): the "not-found" status page. */
export function NotFoundPage() {
	return <StatusPage variant="not-found" />;
}
