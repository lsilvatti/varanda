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

## Access without login

Everybody logs in until you list networks under "Access without login" in the Settings. People on those networks then see the page without the password, and still need it to change anything. That panel shows the address Varanda sees you at and offers to add its network.

| Network            | What to list                                                  |
| ------------------ | ------------------------------------------------------------- |
| Home               | Usually `192.168.1.0/24`, with the numbers your router gives  |
| Tailscale          | `100.64.0.0/10`, or the addresses of your devices, one by one |
| VPN on your router | The range it gives its clients                                |

Open Varanda by its IP address or by a name without dots or ending in `.local`, `.lan`, `.home`, `.internal`, `.home.arpa` or `.ts.net`. By any other name it requires login, unless it comes through a trusted proxy.

If the panel says that the gateway hides who is behind it, Docker is not passing on the real address. That is normal when you open Varanda on the machine that runs it. If it happens from other devices too, as with Docker Desktop or rootless Docker, Varanda cannot tell them apart and everybody logs in.

### Cloudflare and Nginx Proxy Manager

To reach Varanda from the internet, point a proxy host of Nginx Proxy Manager at it, and Cloudflare at Nginx Proxy Manager. Nothing else is needed: whatever comes through Cloudflare always requires login.

To also skip the login at home when using that same name:

1. Make the name lead to Nginx Proxy Manager inside your network, with a DNS server of your own such as Pi-hole. Otherwise even visits from home go through Cloudflare.
2. Add the address of Nginx Proxy Manager to "Trusted proxies". On a shared Docker network, give its container a fixed address.

- If somebody keeps guessing the password from the internet, logging in through Cloudflare can be refused for a minute at a time. Log in at home or through Tailscale, where attempts are counted apart. Logging in at home by the name of the proxy counts apart only when the proxy and the network are both on the lists.
- Keep port 3000 closed on the router. Only the proxy should be reachable from the internet.
- A proxy inside an allowed network that does not send `X-Forwarded-For` opens the page to everyone it serves, because Varanda cannot tell it from a person. Nginx Proxy Manager, Traefik and Caddy send it. Plain Nginx only does with `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`.

## Checking Services from the container

Checks leave from inside the container, where `localhost` is the container itself. To reach a Service on the same machine, use the machine's network address or, on a shared Docker network, the name of the Service's container. When people open the Service at another address, enter the internal one as its Check Address.

## Figures of a Server

Varanda shows the figures of each machine that runs [Glances](https://glances.readthedocs.io), version 4 or 5, as a web server. With Docker Compose, on the machine to be observed:

```yaml
services:
  glances:
    image: nicolargo/glances:latest-full
    restart: unless-stopped
    pid: host
    ports:
      - "61208:61208"
    environment:
      GLANCES_OPT: -w
    volumes:
      - /:/rootfs:ro
```

Then edit the Page, choose "Add Block", pick "Server (Glances)", and enter `http://<machine>:61208`.

- **Disks**: Glances only sees what is mounted into its container. `/:/rootfs:ro` shows the system disk and those mounted when the container starts. To add one by itself, mount it too, such as `/mnt/films:/rootfs/mnt/films:ro`. Glances leaves out some types of file system, such as those of network shares. Its configuration file adds them, with `allow=nfs` under `[fs]`, for example.
- **GPU**: AMD and Intel are read from the system, and an Intel or AMD card may need `devices: ["/dev/dri:/dev/dri"]`. NVIDIA needs the image `nicolargo/glances:ubuntu-latest-full`, because the usual one is based on Alpine and cannot load NVIDIA's library, together with the [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html) and `gpus: all`. A figure the card does not give is left out.
- **Network**: inside a container, Glances only sees the adapter of that container. To show those of the machine, replace `ports:` with `network_mode: host`. Glances then answers on port 61208 of the machine directly, and no longer by its name in a Docker network. The adapters are found on their own, and can be named or hidden in the panel of the Server. Servers added before Varanda showed the network have it hidden, under "What to show".
- **Docker**: examples of Glances often mount the Docker socket. Leave it out: Varanda does not use it, and it gives control over the whole machine.
- **Access**: without a password, anyone on the network can read the figures and the list of processes. Keep the port closed to the internet. Glances can ask for a password, which goes in the panel of the Server. In version 5, `glances --set-password` prints the line's value for `password=` under `[outputs]` in its configuration file.
- **Chart of the last 5 minutes**: while a Server shows one, Varanda asks its Glances every 8 seconds, even when nobody has the Page open. With the other styles it asks only while someone looks.
- **Same machine as Varanda**: `localhost` is Varanda's own container. Use the machine's network address or, on a shared Docker network, `http://glances:61208`.

Varanda stores that password in its database as it is, because it has to send it. Keep the database and its copies private.

## Internet access

Varanda works without internet access. The server uses it only for Service icons and the weather, always over HTTPS. For icons it connects to `cdn.jsdelivr.net` when someone edits the Page. Without it, icons already chosen are still shown, and an image can be uploaded instead.

The weather is off until a city is chosen. From then on the server connects to `api.open-meteo.com` at most every 15 minutes, and only while someone has the Page open. Searching for a city connects to `geocoding-api.open-meteo.com`. Without internet access the last forecast stays for 2 hours.

## Forgotten password

This replaces the password and logs out every session:

```sh
docker compose exec varanda node apps/server/src/reset-password.ts
```

## Export and Import

"Export", at the end of the Settings, saves the whole configuration in one JSON file. "Import" replaces everything with such a file, in the same installation or in another.

- Keep the file private: it has your addresses, your city and your custom JavaScript.
- Passwords, and the keys and logins of Integrations, are not in it. After an import, type those of Glances and of each service again. The dialog names them. The one you log in with stays as it is.
- Before replacing anything, the dialog offers to export the current configuration. To undo an import, import that file.
- The server also copies the database to `/data/backups` before each import. To put a copy back, follow the steps below.
- A file may have up to 200 MB. A proxy in front of Varanda can have a lower limit, such as `client_max_body_size` in plain Nginx, which is 1 MB unless changed. In that case, open Varanda directly to import.
- A file from a newer version is refused. Update Varanda first.

To share only a Theme, use the "Export" button on its card in the Settings, and "Import a Theme" in the other installation. The file has the Theme and its image, without addresses or other settings. A photo may still say where it was taken. Importing adds a Theme and replaces nothing. The file may have up to 14 MB, so the limit of a proxy applies here too.

## Backups and updates

When an update changes the database, the server first saves a copy in `/data/backups`. An import does the same. These copies are never deleted automatically. They contain the whole database, including the password hash, the passwords for Glances, and the keys and logins of Integrations, so keep them private.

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

The server writes one JSON object per line to the standard output. Passwords, keys, cookies and the addresses of checked Services are left out. The Setup Code is the one secret written on purpose, and only until the installation is set up.
