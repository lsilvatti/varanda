# Documentation

Much of Varanda is written by coding agents, and an agent starts every session knowing only what the repository tells it. A decision that lives in a conversation is lost when the conversation ends. Documentation is therefore part of the product: a change is finished only when the documents describe the project as it now is.

## Three parts, three audiences

Varanda's documentation is separated into three parts so that each reader gets what they need without wading through another audience's details:

1. **`README.md` (Product showcase + contributor hook)**: introduces Varanda to homelab owners who have never seen it, summarizes what they can do with it in plain non-technical words, shows how to start it, links to the User Wiki, and ends with a short entry point for contributors and developers. Keep framework names, database details and internal file lists out of it.
2. **User Wiki (`docs/wiki/`)**: self-contained guides for Administrators installing, configuring, backing up and customizing Varanda, designed to be mounted directly as a standalone Wiki site. Write for someone using Varanda in the browser and with Docker Compose:
   - Use the exact terms in `GLOSSARY.md` and the exact labels shown in the UI.
   - Keep links inside `docs/wiki/` relative to other Wiki pages (`./integrations.md`, `./backups.md`), never to source files in `apps/` or `packages/`.
   - Keep internal implementation details (Express, Drizzle, Zod schemas, React components, worker threads, SQLite table names) out of Wiki pages.
   - `docs/wiki/customization.md` is the public CSS and DOM contract for Custom Code; `apps/web/src/theme/customization.test.ts` checks every `--varanda-*` variable and `varanda-*` class against it.
3. **AI and Developer documentation (`AGENTS.md`, `GLOSSARY.md`, `docs/dev/`)**: technical architecture, security invariants, component rules, commands, testing rules and ADRs (`docs/dev/adr/`), written so developers and coding agents can change Varanda safely without guessing.

## Where each thing goes

Each fact has one home within its audience. Link to it instead of repeating it within the same tree.

| What changed or was decided                                          | Where it goes                      |
| -------------------------------------------------------------------- | ---------------------------------- |
| What Varanda offers to someone discovering the project               | `README.md`                        |
| A word the project uses with a specific meaning                      | `GLOSSARY.md`                      |
| Installing, updating, resetting passwords, logs or database rollback | `docs/wiki/getting-started.md`     |
| Editing the Page, the catalog, the 12-column grid or Blocks          | `docs/wiki/page-and-blocks.md`     |
| Banners, Tiles, Sizes, Dashboard Icons or Status Checks              | `docs/wiki/services-and-checks.md` |
| Using or authenticating any ready-made Integration                   | `docs/wiki/integrations.md`        |
| Creating custom Integrations, testing expressions or sharing files   | `docs/wiki/custom-integrations.md` |
| Setting up Glances or configuring Server Figures                     | `docs/wiki/servers.md`             |
| Configuring the Header, weather, Identity, Themes or Surfaces        | `docs/wiki/header-and-themes.md`   |
| Editing Password, Open Networks, HTTPS or reverse proxies            | `docs/wiki/access-and-proxies.md`  |
| Configuration Export/Import, Theme Files or Integration Files        | `docs/wiki/backups.md`             |
| Public `--varanda-*` variables, `varanda-*` classes or Custom Code   | `docs/wiki/customization.md`       |
| How the system works internally, its invariants, and why             | `docs/dev/architecture.md`         |
| A decision that meets the ADR test below                             | A new file in `docs/dev/adr/`      |
| Commands, database migrations, or steps to extend the code           | `docs/dev/development.md`          |
| Shared UI components, layout rules, or validation patterns           | `docs/dev/components.md`           |
| What to test, shared test setup, or E2E pitfalls                     | `docs/dev/testing.md`              |
| A rule every change must follow, or a trap that costs time           | `AGENTS.md`                        |
| Why a particular line of code is the way it is                       | A comment next to that line        |

Create a new document only when a subject has its own readers or its own moment of use. Add any new `docs/wiki/` page to `docs/wiki/index.md` (and `README.md` if top-level), and add any new `docs/dev/` document to `AGENTS.md`, saying what it holds and when to read it.

## Translations

The product documents an ordinary user reads, `README.md` and `docs/wiki/`, also exist in Brazilian Portuguese. Developer documents stay in English only.

- The README is `README.pt-BR.md`. Each Wiki page is `docs/wiki/pt-br/<same file name>.md`. This mirrors how Starlight, planned for the Wiki site, lays out locales: the default language at the root and each other language in a folder, with matching file names so the two versions share a slug.
- Change both languages in the same change.
- Link from a Portuguese document to the Portuguese version of a page. Anchors follow the translated headings.
- Use the labels in `apps/web/src/locales/pt.json` for anything on screen, and these words for the terms in `GLOSSARY.md`: Administrador (Administrator), Rede sem login (Open Network), Senha de edição (Editing Password), Página (Page), Bloco (Block), Serviço (Service), Grupo (Group), Servidor (Server), Números (Figures), Cabeçalho (Header), Atalho (Shortcut), Aparência (Surface), Banner, Mosaico (Tile), Tamanho (Size), Integração (Integration), Verificação (Check), Endereço de verificação (Check Address), Configuração (Configuration), Configurações (Settings), Tema (Theme), Identidade (Identity), Código personalizado (Custom Code), Código de instalação (Setup Code), Exportação (Export), Importação (Import), arquivo de integração (Integration File), arquivo de tema (Theme File).
- `apps/web/src/theme/customization.test.ts` checks only the English `customization.md`, so compare the names in the Portuguese one by hand.

## When to write an ADR

Write one in `docs/dev/adr/` when all three are true:

1. **Hard to reverse**: changing it later has a real cost.
2. **Surprising**: someone reading the code would ask why it is done this way.
3. **A trade-off**: there were real alternatives, and one was chosen for specific reasons.

When one of them is missing, a sentence in `docs/dev/architecture.md` is enough.

- Name the file with the next number and the decision itself, such as `0004-core-logic-owns-its-interfaces.md`.
- Start with one short paragraph: the context, the decision and the reason. Add "Considered Options" and "Consequences" only when they tell the reader something more.
- Record rejected options that someone is likely to suggest again.
- Correct wording freely, but never rewrite a decision. When it changes, write a new ADR and add `Superseded by ADR NNNN` at the top of the old one.

## How to write

- Write in English (translations aside, see "Translations"), in short sentences and plain words, using the terms in `GLOSSARY.md`.
- Give the reason along with the rule. A reader who knows why can handle the case the rule did not foresee.
- Describe the present. Mark anything not built yet as "Planned", and leave the history to Git.
- In `docs/dev/`, write down what the code cannot show: reasons, limits, traps and steps outside the repository. Leave out what is quicker to read in the code, such as exhaustive lists of internal files or dependencies.
- In `docs/wiki/`, explain what each option does and how to accomplish real homelab tasks step by step, using standard Markdown and GitHub-flavored tables and alerts (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`).
- Be concrete: name the command, the setting, the path and the value.
- Run every command and procedure before documenting it.
- Record only reasons that were actually given. When the reason is unknown, ask the maintainer or leave it out.

## Before finishing a change

1. Search `README.md`, `docs/wiki/` and `docs/dev/` for whatever you renamed, moved, added or removed, and correct each mention.
2. Go through the table above and update every row that applies—both the technical rule in `docs/dev/` and the user guide in `docs/wiki/` when user-visible behavior changed.
3. Turn "Planned" into a description of the present for whatever is now built, including the status at the top of `AGENTS.md` and `README.md`.
4. Follow every relative link and path you touched to confirm that it exists, and run `pnpm test` to verify `customization.test.ts`.

A change that needs none of this is fine. In that case, say so when presenting it.
