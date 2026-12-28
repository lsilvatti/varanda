# Core logic owns its interfaces

The server applies dependency inversion so that its rules stay independent of Express, SQLite and any other tool. Core modules, such as `auth` and `page`, declare the interfaces they need in `ports.ts`, adapters implement them, and only the startup code (`start-server.ts`, `reset-password.ts`) connects the two. Biome rejects core code that imports an adapter or its libraries.

## Consequences

- Interfaces are asynchronous even though SQLite is not, so that another database could implement them.
- `PageStore.update` receives a function that changes the Page and must run it atomically. The rules stay out of the adapter without giving up transactions.
- Identifiers are UUIDs created by the core, not numbers assigned by the database.
- Core refusals carry a code. Turning it into an HTTP status is the HTTP adapter's job.
- Dependencies are passed as plain function arguments, without a container. An interface is added only for something outside the core: storage, network, time or a replaceable algorithm.
