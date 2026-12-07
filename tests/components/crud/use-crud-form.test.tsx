// @vitest-environment jsdom
import { DbProvider } from "@tanstack/react-db";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
	useRouter,
} from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useCrudCollection } from "@/components/crud/use-crud-collection";
import { CrudForm, useCrudForm } from "@/components/crud/use-crud-form";
import { useAppForm } from "@/components/forms";
import { crudCollection, insertRows } from "@/lib/crud/collection";
import { AppError } from "@/lib/errors";
import { createDbClient } from "@/lib/tanstack-db";

/**
 * useCrudForm's optimistic save (decision 0304): the row shows in the list and the form
 * closes at once; a refusal only the server can make (a slug taken since) opens the form
 * again, at the address it was submitted from, with the input and the error on its field.
 */

vi.mock("sonner", () => ({ toast: Object.assign(() => 0, { error: () => 0, success: () => 0, dismiss: () => {} }) }));

type Thing = { id: string; title: string; slug: string };
type Values = { title: string; slug: string };
const things = crudCollection<Thing>("things", ["things", "list"]);

function NewThing({ server }: { server: (input: Values & { id?: string }) => Promise<Thing> }) {
	const { history } = useRouter();
	const rows = useCrudCollection(things);
	const crud = useCrudForm({
		toInput: (values: Values) => values,
		create: { mutationFn: server },
		invalidate: [],
		optimistic: {
			create: (input) => insertRows(rows, [{ id: input.id, title: input.title, slug: input.slug }]),
			close: () => history.push("/list"),
		},
	});
	const form = useAppForm({ defaultValues: { title: "", slug: "" }, ...crud.formProps });
	return (
		<CrudForm form={form} crud={crud}>
			<form.AppField name="title">{(field) => <field.TextField label="Title" />}</form.AppField>
			<form.AppField name="slug">{(field) => <field.TextField label="Slug" />}</form.AppField>
			<form.SubmitButton>Create</form.SubmitButton>
		</CrudForm>
	);
}

const renderApp = async (server: (input: Values & { id?: string }) => Promise<Thing>) => {
	const queryClient = new QueryClient();
	queryClient.setQueryData(["things", "list", 1], { items: [], page: 1, pageCount: 1, pageSize: 20, total: 0 });
	const db = createDbClient(queryClient);
	const collection = db.collection(things);
	await collection.preload();
	const root = createRootRoute({ component: Outlet });
	const list = createRoute({ getParentRoute: () => root, path: "/list", component: () => <p>The list</p> });
	const create = createRoute({
		getParentRoute: () => root,
		path: "/new",
		component: () => <NewThing server={server} />,
	});
	const router = createRouter({
		routeTree: root.addChildren([list, create]),
		history: createMemoryHistory({ initialEntries: ["/new"] }),
	});
	render(
		<QueryClientProvider client={queryClient}>
			<DbProvider client={db}>
				<RouterProvider router={router} />
			</DbProvider>
		</QueryClientProvider>,
	);
	const user = userEvent.setup();
	await user.type(await screen.findByLabelText("Title"), "Hello");
	await user.type(screen.getByLabelText("Slug"), "hello");
	await user.click(screen.getByRole("button", { name: "Create" }));
	return { collection, router };
};

/** A server answer held until `open()`. */
const gate = () => {
	let open = () => {};
	const opened = new Promise<void>((resolve) => {
		open = resolve;
	});
	return { open, opened };
};

describe("useCrudForm, optimistic", () => {
	it("closes at once with the row in the list, and stays closed when the server agrees", async () => {
		const answer = gate();
		const server = vi.fn(async (input: Values & { id?: string }) => {
			await answer.opened;
			return { id: input.id ?? "", title: input.title, slug: input.slug };
		});
		const { collection, router } = await renderApp(server);
		expect(await screen.findByText("The list")).toBeInTheDocument();
		const [sent] = server.mock.calls[0] ?? [];
		expect(sent?.id).toMatch(/^[0-9a-f-]{36}$/);
		expect(collection.get(sent?.id ?? "")?.title).toBe("Hello");
		await act(async () => answer.open());
		await waitFor(() => expect(server).toHaveBeenCalledTimes(1));
		expect(router.state.location.pathname).toBe("/list");
	});

	it("a refusal opens the form again with the input and the error on its field", async () => {
		const answer = gate();
		const server = vi.fn(async (_input: Values & { id?: string }): Promise<Thing> => {
			await answer.opened;
			throw new AppError("CONFLICT", "taken", { fieldErrors: { slug: ["Already taken"] } });
		});
		const { collection, router } = await renderApp(server);
		expect(await screen.findByText("The list")).toBeInTheDocument();
		await act(async () => answer.open());
		await waitFor(() => expect(router.state.location.pathname).toBe("/new"));
		expect(await screen.findByLabelText("Title")).toHaveValue("Hello");
		expect(screen.getByLabelText("Slug")).toHaveValue("hello");
		expect(await screen.findByText("Already taken")).toBeInTheDocument();
		expect(collection.size).toBe(0);
	});
});
