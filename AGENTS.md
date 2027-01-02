# AGENTS.md

Varanda is a self-hosted homepage for homelabs. Login, the Editing Password, Open Networks, Groups, Services (Tiles and sized Banners), their icons, Checks, ready-made and custom Integrations, Servers (Glances), Blocks, the Header, search, the weather, Themes and Surfaces, Custom Code, Settings, Export and Import, Theme Files and Integration Files all work. `docs/dev/architecture.md` records how they work and what remains out of scope.

## Where to look

- `GLOSSARY.md`: the project's vocabulary. Read it before naming anything in code, UI or docs, and use its terms exactly.
- **Developer and AI documentation (`docs/dev/`)**:
  - `docs/dev/architecture.md`: stack, runtime shape, security invariants, feature rules and scope. Read it before adding a dependency, a process or a feature.
  - `docs/dev/development.md`: commands, database changes and what each kind of server or frontend addition requires. Read it before running the project, changing the schema or adding a module, route or error.
  - `docs/dev/components.md`: the interface components, when to use each, layout rules and the rules for new ones. Read it before writing or changing anything in `apps/web`.
  - `docs/dev/testing.md`: what to test at which level, shared test setup and end-to-end pitfalls. Read it before writing or reviewing a test.
  - `docs/dev/documentation.md`: how the three documentation parts (`README.md`, `docs/wiki/`, `docs/dev/`) are separated, where each fact belongs, when to write an ADR and how to write. Read it before creating or editing any document.
  - `docs/dev/adr/`: decisions and their reasons. Read the relevant ones before changing configuration storage, access control, the server's structure, Integrations, the public names, the license or anything touching Docker.
- **User Wiki (`docs/wiki/`)**:
  - `docs/wiki/index.md` and its guides (`getting-started.md`, `page-and-blocks.md`, `services-and-checks.md`, `integrations.md`, `custom-integrations.md`, `servers.md`, `header-and-themes.md`, `access-and-proxies.md`, `backups.md`): product guides for Administrators, kept free of internal code details so they can power a standalone Wiki. Read `getting-started.md`, `access-and-proxies.md` and `backups.md` before changing anything a running installation depends on, and update the matching guide whenever a user-facing screen or behavior changes.
  - `docs/wiki/customization.md`: the public CSS variables, `varanda-` classes and `data-` attributes people build on (enforced by `customization.test.ts`). Read it before adding or changing any part of a screen, a color or a class starting with `varanda`.

## Conventions

- Write all code, comments, docs and commit messages in English, whatever language the conversation is in. Commits follow Conventional Commits.
- Apply dependency inversion throughout the server: core modules declare what they need in `ports.ts`, and `apps/server/src/adapters` implements it. Pass dependencies as arguments, and connect them only in the entry points. See ADR 0004.
- Define each API payload once as a Zod schema, derive its types from that schema, and validate every request against it.
- Keep all Configuration in SQLite. Environment variables cover only what the process needs in order to start.
- Style with the colors named in `apps/web/src/main.css`, never with fixed ones, and follow "Interface" and "Themes" in `docs/dev/architecture.md`. Ask the maintainer before changing the visual direction.
- Build screens from `apps/web/src/components` and `apps/web/src/shell`, imported through their `index.ts`. See `docs/dev/components.md`.
- Give each new part of the page a `varanda-` class, keep all CSS inside a layer, and list the class in `docs/wiki/customization.md`. See ADR 0007.
- Register new API routes below `requireAdministrator` in `apps/server/src/adapters/http/app.ts`, so they require login outside the Open Networks, and below `requireEditing`, so they also take the Editing Password. Only what the Page needs in order to be seen is listed there as readable without it. State the reason in the code when one is intentionally public.
- Treat the service URLs Varanda checks as private: keep them out of logs and the answers of routes that need no login.
- Whatever is added to the Configuration needs a new format of the Export. See "Adding to the server" in `docs/dev/development.md`.

## Gotchas

- Node runs the server's TypeScript directly, with no build step. Use only erasable syntax and write the `.ts` extension in imports.
- Biome enforces `noRestrictedImports` on every file inside a core server module folder, including `.test.ts` files. Keep pure core and schema tests in the module folder, and put adapter or JMESPath worker evaluation tests under `apps/server/src/adapters/`.
- `@media` and `@container` disagree at 200% text zoom (`rem` in `@media` stays at the browser's initial size). Use container queries whenever a layout break depends on room for text; see `docs/dev/components.md`.
- Every text shown in the UI needs an entry in both `en.json` and `pt.json`.
- Before finishing a change, run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm validate:integrations` (when Integrations or their schemas changed) and, when a user flow changed, `pnpm test:e2e`.

## Working style

- Build logic test-first (TDD): one failing test, the code that passes it, then refactor.
- Apply Clean Code and DRY pragmatically. Extract shared code when the copies represent the same rule and would change together; leave coincidental similarity alone.
- Prefer the simplest design that serves the current requirement.

## Documentation

Documentation is part of every change, because the next agent knows only what the repository says. Before calling a change finished, update the documents it affects across `README.md`, `docs/wiki/` and `docs/dev/`, following the checklist in `docs/dev/documentation.md`. Record each decision the maintainer makes in the same change, with its reason.
