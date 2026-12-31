# AGENTS.md

Varanda is a self-hosted homepage for homelabs. Login, Groups, Services, their icons, Servers, Blocks, the Header, Checks, search, the weather, Open Networks, Themes, settings, Export and Import work. `docs/architecture.md` lists what is planned next.

## Where to look

- `GLOSSARY.md`: the project's vocabulary. Read it before naming anything in code, UI or docs, and use its terms exactly.
- `docs/architecture.md`: stack, runtime shape and first-version scope. Read it before adding a dependency, a process or a feature.
- `docs/development.md`: commands, database changes and what each kind of server addition requires. Read it before running the project, changing the schema or adding a module, route or error.
- `docs/operations.md`: installing, HTTPS, backups and recovery. Read it before changing anything that a running installation depends on.
- `docs/customization.md`: the CSS variables, classes and attributes people build on. Read it before adding or changing any part of a screen, a color or a class starting with `varanda`.
- `docs/components.md`: the interface components, when to use each and the rules for new ones. Read it before writing or changing anything in `apps/web`.
- `docs/testing.md`: what to test at which level, and the shared test setup. Read it before writing or reviewing a test.
- `docs/documentation.md`: where each fact belongs, when to write an ADR and how to write. Read it before creating or editing any document.
- `docs/adr/`: decisions and their reasons. Read the relevant ones before changing configuration storage, access control, the server's structure, Integrations, the public names, the license or anything touching Docker.

## Conventions

- Write all code, comments, docs and commit messages in English, whatever language the conversation is in. Commits follow Conventional Commits.
- Apply dependency inversion throughout the server: core modules declare what they need in `ports.ts`, and `apps/server/src/adapters` implements it. Pass dependencies as arguments, and connect them only in the entry points. See ADR 0004.
- Define each API payload once as a Zod schema, derive its types from that schema, and validate every request against it.
- Keep all Configuration in SQLite. Environment variables cover only what the process needs in order to start.
- Style with the colors named in `apps/web/src/main.css`, never with fixed ones, and follow "Interface" and "Themes" in `docs/architecture.md`. Ask the maintainer before changing the visual direction.
- Build screens from `apps/web/src/components` and `apps/web/src/shell`, imported through their `index.ts`. See `docs/components.md`.
- Give each new part of the page a `varanda-` class, keep all CSS inside a layer, and list the class in `docs/customization.md`. See ADR 0007.
- Register new API routes below `requireAdministrator` in `apps/server/src/adapters/http/app.ts`, so they require login. State the reason in the code when one is intentionally public.
- Treat the service URLs Varanda checks as private: keep them out of logs and error responses sent to Visitors.
- Whatever is added to the Configuration needs a new format of the Export. See "Adding to the server" in `docs/development.md`.
- A Visitor receives only what `visitors/visitor-view.ts` builds. When a Block, the Header or the Settings gain a private value, empty it there and in `visitorPageSchema`.

## Gotchas

- Node runs the server's TypeScript directly, with no build step. Use only erasable syntax and write the `.ts` extension in imports.
- Every text shown in the UI needs an entry in both `en.json` and `pt.json`.
- Before finishing a change, run `pnpm lint`, `pnpm typecheck`, `pnpm test` and, when a user flow changed, `pnpm test:e2e`.

## Working style

- Build logic test-first (TDD): one failing test, the code that passes it, then refactor.
- Apply Clean Code and DRY pragmatically. Extract shared code when the copies represent the same rule and would change together; leave coincidental similarity alone.
- Prefer the simplest design that serves the current requirement.

## Documentation

Documentation is part of every change, because the next agent knows only what the repository says. Before calling a change finished, update the documents it affects and follow the checklist in `docs/documentation.md`. Record each decision the maintainer makes in the same change, with its reason.
