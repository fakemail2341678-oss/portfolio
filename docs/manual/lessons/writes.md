# Writes

One write hook: `useCrudMutation` over the feature's collection, or `useCrudForm` for a form. Writes are optimistic where it is safe (state.md, "Which writes are optimistic"): a create sends an id made on the client (`newId()`) and its repository inserts once, so sending it twice makes one row; a refusal rolls back and says why; an unknown failure keeps the change, marks it saving and retries; a delete offers Undo. Credentials, purges and what leaves the app wait for the server. Read `docs/guides/state.md`, "Writes"; `/dev/examples/optimistic` shows it.
