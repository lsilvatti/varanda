# Installation and First Setup

Varanda runs as a single Docker container (`amd64` and `arm64`) that serves the web interface, runs background Status Checks, and stores your entire Configuration—including uploaded icons and wallpapers—in one SQLite volume.

## Starting Varanda with Docker Compose

Clone the repository and build the container with Docker Compose:

```sh
git clone https://github.com/lsilvatti/varanda.git
cd varanda
docker compose up --build --detach
```

> [!NOTE]
> Once tagged releases are published to GitHub Container Registry (`ghcr.io`), you can replace `build: .` in `compose.yaml` with `image: ghcr.io/<owner>/varanda:<version>` to run prebuilt multi-architecture images without cloning the source repository.

A minimal `compose.yaml` mounts one persistent volume at `/data` and publishes port `3000`:

```yaml
services:
  varanda:
    build: .
    restart: unless-stopped
    ports:
      - "3000:3000"
    volumes:
      - varanda-data:/data

volumes:
  varanda-data:
```

## Claiming the installation (Setup Code)

Open `http://localhost:3000` (or `http://<your-server-ip>:3000`) in your browser.

On its first visit, Varanda asks for a **Setup Code** and a new Administrator password (at least 12 characters). Requiring the Setup Code ensures that nobody else on your network can claim a fresh installation before you do.

Read the Setup Code from the container log:

```sh
docker compose logs varanda
```

> [!TIP]
> The Setup Code lives only in memory and changes every time the container restarts. Always copy the latest code printed in the log.

Once you create your password, everything else is configured directly in the browser. Press the gear in the bottom right corner and type the password again to open the menu, with **Edit page** and **Settings**. See [Editing Password](./access-and-proxies.md#editing-password).

## Environment variables

Varanda keeps all product settings inside its database so there are no configuration files to synchronize. Only two process-level environment variables exist:

| Variable   | Default                | Purpose                                                  |
| ---------- | ---------------------- | -------------------------------------------------------- |
| `PORT`     | `3000`                 | TCP port the container listens on.                       |
| `DATA_DIR` | `/data` (in container) | Directory holding `varanda.db` and automatic `backups/`. |

## Working without internet access

Varanda works completely offline. The container connects to the internet **only** for two optional features, always over HTTPS from the server (never directly from your browser):

- **Service icons (`cdn.jsdelivr.net`)**: contacted only while editing the Page to download the [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons) catalog (cached for a week) and any icon you pick. Every chosen icon is saved inside Varanda's database, so existing icons keep working offline, and you can always upload your own PNG, JPEG, WebP or SVG files instead.
- **Weather (`api.open-meteo.com` and `geocoding-api.open-meteo.com`)**: off until you enable the Weather part of the Header and choose a city. Once configured, Varanda refreshes the forecast at most every 15 minutes—and only while someone has the Page open. If internet access drops, the last forecast remains visible for 2 hours before showing a dash.

## Resetting a forgotten password

If you lose the Administrator password, run the reset command inside the container. It prompts for a new password used for the login and for editing, and immediately logs out every active session:

```sh
docker compose exec varanda node apps/server/src/reset-password.ts
```

## Backups and updates

Whenever an update modifies the database schema—or right before you run a full Configuration **Import**—Varanda automatically saves a timestamped copy of `varanda.db` inside `/data/backups`.

> [!WARNING]
> Database copies in `/data/backups` are never deleted automatically and contain your password hash, Glances passwords, and Integration keys and logins. Keep the `/data` volume and its copies private.

For portable day-to-day backups that you can download from the browser, see **[Backups, Export and Import](./backups.md)**.

### Rolling back an update

If you ever need to revert to a previous version of Varanda after a database migration:

1. List the automatic database snapshots inside `/data/backups`:

   ```sh
   docker compose exec varanda ls /data/backups
   ```

2. Stop Varanda, move the current database files aside, and restore the snapshot made before the update:

   ```sh
   docker compose down
   docker compose run --rm --entrypoint sh varanda -c \
     "cd /data && mkdir -p replaced && mv varanda.db* replaced/ && cp backups/<backup-file> varanda.db"
   ```

3. Check out the previous version of Varanda and start the container again. Any changes made after the update remain untouched in `/data/replaced`.

## Container logs

Varanda writes structured JSON logs (one object per line) to standard output (`docker compose logs varanda`). Passwords, session cookies, Integration keys, weather coordinates, and the addresses of checked Services are intentionally omitted from logs. The initial **Setup Code** is the only secret ever printed, and only until the Administrator password is created.

## Next steps

- Arrange your first Groups and Services in **[Editing Your Page and Blocks](./page-and-blocks.md)**.
- Add HTTPS and password-free access at home in **[Access, Editing Password and Reverse Proxies](./access-and-proxies.md)**.
