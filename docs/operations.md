# Running Varanda

No image has been published yet, so for now it is built from the source code with Docker Compose.

```sh
docker compose up --build --detach
```

Open http://localhost:3000. The first visit asks for the Setup Code, which is in the log:

```sh
docker compose logs varanda
```

The code changes whenever the server restarts, so use the latest one.

## Server configuration

| Variable   | Default                         | Purpose                            |
| ---------- | ------------------------------- | ---------------------------------- |
| `PORT`     | `3000`                          | Port the server listens on         |
| `DATA_DIR` | `data`, or `/data` in the image | Holds the database and its backups |

Everything else is set in the browser.

## HTTPS

Varanda answers plain HTTP, which leaves the password readable on the network. To use HTTPS, put a reverse proxy in front of it. The proxy must send the `X-Forwarded-Proto: https` header, so that the session cookie is restricted to HTTPS.

## Checking Services from the container

Checks leave from inside the container, where `localhost` is the container itself. To reach a Service on the same machine, use the machine's network address or, on a shared Docker network, the name of the Service's container. When people open the Service at another address, enter the internal one as its Check Address.

## Internet access

Varanda works without internet access. The server uses it only for Service icons, connecting to `cdn.jsdelivr.net` over HTTPS when someone edits the Page. Without it, icons already chosen are still shown, and an image can be uploaded instead.

## Forgotten password

This replaces the password and logs out every session:

```sh
docker compose exec varanda node apps/server/src/reset-password.ts
```

## Backups and updates

When an update changes the database, the server first saves a copy in `/data/backups`. These copies are never deleted automatically. They contain the whole database, including the password hash, so keep them private.

To undo an update:

1. Find the copy made by the update:

   ```sh
   docker compose exec varanda ls /data/backups
   ```

2. Stop Varanda, set the current database aside and put the copy in its place:

   ```sh
   docker compose down
   docker compose run --rm --entrypoint sh varanda -c \
     "cd /data && mkdir replaced && mv varanda.db* replaced/ && cp backups/<copy> varanda.db"
   ```

3. Go back to the previous version of the source code and start it again.

Changes made after the update stay only in `/data/replaced`.

## Logs

The server writes one JSON object per line to the standard output. Passwords, cookies and the addresses of checked Services are left out. The Setup Code is the one secret written on purpose, and only until the installation is set up.
