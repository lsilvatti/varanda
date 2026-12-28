# Development

You need Node 26 and pnpm 12.

```sh
pnpm install
pnpm dev
```

Open http://localhost:5173. Vite serves the web app and forwards `/api` to the server on port 3000. Development data is stored in `apps/server/data`.

On the first visit, copy the Setup Code from the server output.

## Checks

| Command          | Runs                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------- |
| `pnpm lint`      | Biome; `pnpm format` also applies fixes                                                       |
| `pnpm typecheck` | TypeScript in every package                                                                   |
| `pnpm test`      | Unit, API and UI tests                                                                        |
| `pnpm test:e2e`  | Playwright against a production build. Run `pnpm exec playwright install chromium` once first |

## Changing the database

1. Edit `apps/server/src/adapters/sqlite/schema.ts`.
2. Run `pnpm --filter @varanda/server db:generate --name <change>`.
3. Review the generated SQL and commit it together with the schema.

Never edit a migration that has been released: installations that already applied it will not run it again.

## Running the container

```sh
docker compose up --build
```

The Setup Code for the first visit is in the log:

```sh
docker compose logs varanda
```

To replace a forgotten password, which also logs out every session:

```sh
docker compose exec varanda node apps/server/src/reset-password.ts
```

## Server configuration

| Variable   | Default                         | Purpose                            |
| ---------- | ------------------------------- | ---------------------------------- |
| `PORT`     | `3000`                          | Port the server listens on         |
| `DATA_DIR` | `data`, or `/data` in the image | Holds the database and its backups |

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org), in English.
