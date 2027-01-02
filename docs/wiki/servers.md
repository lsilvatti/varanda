# Monitoring Servers (Glances)

A **Server** Block displays real-time processor, memory, GPU, disk and network speeds—plus temperatures and uptime—for any machine running [Glances](https://glances.readthedocs.io) (version 4 or 5) in web-server mode. Reading figures over Glances' HTTP API lets Varanda observe any machine on your network without needing host privileges or access to the Docker socket.

## Running Glances on a Server

On each machine you want to monitor, run Glances as a web server (`-w`) on port `61208`. With Docker Compose:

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

Then open Varanda (**Menu → Edit page → Add Block → Server (Glances)**), enter `http://<machine-ip>:61208`, and press **Test connection**.

> [!WARNING]
> Many third-party Glances examples mount `/var/run/docker.sock`. **Leave the Docker socket out**: Varanda never reads container lists from Glances, and mounting the Docker socket grants root-level control over the host machine.

### Same machine as Varanda

Inside Varanda's container, `localhost` refers to Varanda itself. When Glances runs on the same machine as Varanda, enter the machine's LAN IP address (for example `http://192.168.1.10:61208`) or, if both containers share a Docker network, `http://glances:61208`.

## Hardware and network setup tips

- **Extra disks and network shares**: inside a container, Glances only sees filesystems mounted into it. `/:/rootfs:ro` exposes the root disk and drives mounted before the container started. Mount separate drives explicitly (such as `/mnt/films:/rootfs/mnt/films:ro`). Glances hides network filesystems by default; enable them in a `glances.conf` file with `allow=nfs` under `[fs]`.
- **Intel and AMD GPUs**: read from the Linux kernel; pass `devices: ["/dev/dri:/dev/dri"]` to the Glances container when needed.
- **NVIDIA GPUs**: the default Alpine-based Glances image cannot load NVIDIA's management library. Use `image: nicolargo/glances:ubuntu-latest-full` together with the [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html) and `gpus: all`. Any metric a card does not report is omitted cleanly.
- **Host network adapters**: a bridged container only sees its own virtual interface. To monitor your server's real physical network adapters (`RX` and `TX` speeds), replace `ports:` with `network_mode: host`. Glances will then listen directly on port `61208` of the host IP rather than on an internal Docker network name.

## Protecting Glances with a password

Without authentication, anyone who can reach port `61208` can read your machine's metrics and process list. Always keep port `61208` closed to the internet, and consider enabling Glances' built-in password:

1. Generate a Glances password hash (in Glances 5, run `glances --set-password` and place the printed `password=` value under `[outputs]` in `glances.conf`).
2. In Varanda's Server panel, expand **Glances authentication**, enter the username (leave empty for Glances' default user) and password, and click **Test connection**.

Varanda stores that password in its private database so it can query Glances, never sends it back to the browser, strips it from [Exports](./backups.md), and refuses to send a stored password if you change the Glances address.

## Display styles, layouts and 5-minute history

In the Server's editor panel you can tailor how Figures appear:

- **Display style** (for the whole Block, or overridden per Figure):
  - **Bar**: horizontal usage meter.
  - **Ring**: circular gauge around the percentage.
  - **Number**: compact numeric readout alone.
  - **History**: column chart covering the **last 5 minutes** (with minimum and peak summary). Disks always keep a bar instead of a chart because disk occupancy rarely shifts over five minutes, and network speeds offer **History** or **Number**.
- **How polling adapts to History**: when a Server uses _Bar_, _Ring_ or _Number_, Varanda queries Glances **only while someone has the Page open** (once every 5 seconds, shared by all viewers). When any Figure on a Server uses **History**, Varanda polls that Server every **8 seconds** in the background even while nobody is looking, so the last 5 minutes are ready the moment you open the Page. Nothing is ever written to disk, protecting SD cards from wear.
- **Layout**: **Grid** places Figures side by side; **List** aligns labels, bars and numbers one per row; **Compact** tightens spacing around the Grid without hiding data.
- **Almost-full warnings**: memory and disks at or above `90%` (adjustable from `50%` to `99%`, or turned off per Server) show an exclamation mark and highlight their bar without turning the whole Block offline red.
- **Ordering, renaming and hiding**: reorder or hide Processor, Memory, GPU, Disks, Network and Uptime; customize labels or hide model names, temperatures and byte amounts; and rename or hide individual disks and network adapters discovered after testing the connection.
- **Optional heading link**: fill in **Link** on a Server to make its heading open a management interface such as Proxmox, TrueNAS or Cockpit.

## Units for temperatures, data sizes and speeds

Under **Menu → Settings → Page → Units**, two installation-wide choices govern Server figures (as well as Weather and Integrations):

- **Temperature**: **Celsius** _(default)_ or **Fahrenheit**.
- **Data sizes and speeds**:
  - **Automatic** _(default)_: counts memory in binary steps of `1024` (`GiB` / `MiB`) and disks and network speeds in decimal steps of `1000` (`GB` / `MB/s`).
  - **Decimal**: steps of `1000` everywhere (`MB`, `GB`).
  - **Binary**: steps of `1024` everywhere (`MiB`, `GiB`).
