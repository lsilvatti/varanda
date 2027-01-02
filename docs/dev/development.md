# Development

To run Varanda in a container as an Administrator, see [Installation and first setup](../wiki/getting-started.md).

You need Node 26 and pnpm 12.

```sh
pnpm install
pnpm dev
```

Open http://localhost:5173. Vite serves the web app and forwards `/api` to the server on port 3000. Development data is stored in `apps/server/data`.

In development the page opens without a Setup Code or password, so that screens are quick to reach. For that reason this server only answers your own machine. Logging out leads to the login screen, and any password logs in again. The gear asks for the Editing Password as usual, and any password unlocks it too. To work on setup or login itself, run `pnpm dev:login` instead and copy the Setup Code from the server output on the first visit.

The bypass lives in `apps/server/src/dev.ts`, an entry point of its own. Keep it out of the environment variables and Settings, so that no installation can be opened by mistake.

## Checks

| Command                      | Runs                                                       |
| ---------------------------- | ---------------------------------------------------------- |
| `pnpm lint`                  | Biome; `pnpm format` also applies fixes                    |
| `pnpm typecheck`             | TypeScript in every package                                |
| `pnpm test`                  | Unit, API, UI and customization contract tests             |
| `pnpm validate:integrations` | Offline validation of ready-made Integrations and fixtures |
| `pnpm test:e2e`              | Playwright against a production build                      |

## Changing the database

1. Edit `apps/server/src/adapters/sqlite/schema.ts`.
2. Run `pnpm --filter @varanda/server db:generate --name <change>`.
3. Review the generated SQL, adding what is needed to keep existing data, and commit it together with the schema.
4. Restart `pnpm dev`. It notices the new schema but not the new migration, and answers with errors until then.

Never edit a migration that has been released: installations that already applied it will not run it again.

## Running the E2E tests

Install the browser once. This also installs the system libraries it needs, and works on Debian and Ubuntu:

```sh
pnpm exec playwright install --with-deps chromium
```

On other systems, such as Arch Linux or minimal Linux hosts lacking Chromium shared libraries (`libnspr4.so`), use the browser from Playwright's own container instead. Its version must match `@playwright/test`:

```sh
docker run --detach --rm --init --name varanda-browser --network host \
  --workdir /home/pwuser --user pwuser mcr.microsoft.com/playwright:v1.66.1-noble \
  npx -y playwright@1.66.1 run-server --port 3333 --host 127.0.0.1
```

```sh
PW_TEST_CONNECT_WS_ENDPOINT=ws://127.0.0.1:3333/ pnpm test:e2e
```

Stop it with `docker stop varanda-browser`. See [Testing](testing.md) for end-to-end pitfalls.

## Adding to the server

- **A core module**: declare what it needs in its own `ports.ts`, and add its folder to the `noRestrictedImports` override in `biome.json`. Without that, nothing stops it from importing an adapter. Biome applies `noRestrictedImports` to `.test.ts` files inside that folder too: keep pure rule and schema tests next to the module, and put tests that exercise an adapter or the JMESPath worker under `apps/server/src/adapters/`.
- **A route**: define its payloads in `packages/contract`, and register it below `requireAdministrator` in `adapters/http/app.ts`. It then requires login everywhere except on the Open Networks, and the Editing Password everywhere. When the Page needs it in order to be seen, add it to `readablePaths` in `editing-routes.ts`. In tests, `app` takes whoever sends the cookie of `logIn()` as unlocked, and `lockedApp` does not.
- **A password or key**: it must be left out of an Export and an Import, in `configuration/configuration.ts`. For the key and the login of an Integration, `mapSecrets` in the contract reaches all of them.
- **A login with a session**: only for a program without a key, because it is code for one kind of Service (see [ADR 0009](adr/0009-integrations-are-data-not-code.md)). Add its name to `sessionLogins` in the contract, how it talks to `adapters/session-logins.ts`, and its help to `integration.passwordHelp` in both languages. Try it with the real program, also with a token that ended and with one signed with other keys, and list what it answers in `refusals` or, when it says the same of other trouble, in `possibleRefusals`.
- **Anything in the Configuration**: Exports made before must still be accepted, and those made after must be refused by older versions.
  1. Raise `exportFormat` in `packages/contract` (currently `10`), once for each release.
  2. In `parseExport` (`upgradeExport`), accept the older formats and fill in what they lack, before validating the file.
  3. Add an `export-format-<n>.json` next to `configuration-routes.test.ts`, and keep the older ones, unchanged, in the test.
- **Anything in an Integration definition**: it travels in Integration Files too. Raise `integrationFormat` (currently `1`), accept the older ones in `parseIntegrationFile`, and add an `integration-file-format-<n>.json` next to `integration-file-routes.test.ts`, keeping the older ones in the test.
- **Anything in a Theme**: besides the above, Theme Files have a format of their own. Raise `themeFileFormat` (currently `1`), accept the older ones in `parseThemeFile`, and add a `theme-file-format-<n>.json` next to `theme-file-routes.test.ts`, keeping the older ones in the test.
- **A refusal**: add its code to `errorResponseSchema`. The type checker then asks for its HTTP status, but not for its text, so add it under `errors` in `en.json`. A text missing only from `pt.json` is caught.

## Adding to the web app

- Build screens from `apps/web/src/components` and `apps/web/src/shell` through their `index.ts`; see [Interface components](components.md).
- Give every new part of a screen a `varanda-` class inside a CSS cascade layer and record it in [Customization](../wiki/customization.md); `apps/web/src/theme/customization.test.ts` fails when the code and that guide disagree.
- Add every UI text to both `apps/web/src/locales/en.json` and `apps/web/src/locales/pt.json`.
- When adding a Settings section, register its address in `apps/web/src/settings-address.ts`, map its fields in `apps/web/src/settings/draft.ts`, and update the section count in `e2e/settings.spec.ts`.

## Trying Servers

Run Glances next to `pnpm dev`, and add a Block of type "Server (Glances)" with the address `http://localhost:61208`:

```sh
docker run --rm --name varanda-glances -p 127.0.0.1:61208:61208 -e GLANCES_OPT=-w \
  --pid host -v /:/rootfs:ro nicolargo/glances:latest-full
```

## Contributing a ready-made Integration

Contributors propose a new ready-made Integration (or an update to an existing one) using the GitHub issue form in `.github/ISSUE_TEMPLATE/integration.yml`, providing:

- the exported Integration File JSON,
- the tested version of the program, and
- sanitized example API answers for every route, with all secrets, hostnames, IP addresses and personal data removed.

Before merging, two checks happen:

1. **Automated offline validation**: `pnpm validate:integrations` (run in CI with `contents: read` and no secrets) checks every ready-made definition against the same rules as Integration File import (`parseIntegrationFile`, allowing `key.kind: "session"` only when `origin` is `"builtin"`), verifies `testedVersion`, and evaluates its JMESPath expressions against the checked-in fixtures under `apps/server/src/integrations/fixtures/<id>/`.
2. **Human route review**: schema rules cannot tell whether a `GET` endpoint triggers an action in a program (see [ADR 0009](adr/0009-integrations-are-data-not-code.md)). A maintainer reviews every `GET` route for side effects, confirms that the example answers contain no private data, adds a fallback line icon in `apps/web/src/page/block-catalog.ts`, and documents the Integration in [Architecture](architecture.md#integrations) and [Service Integrations](../wiki/integrations.md).

## Documentation

Every change includes the documents it affects across `README.md`, `docs/wiki/` and `docs/dev/`. See [Documentation](documentation.md).

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org), in English.
