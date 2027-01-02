# Varanda User Guide

Varanda is a self-hosted homepage for your homelab: one private page that organizes your Services, reads live figures from them, and shows how busy your Servers are—configured visually in the browser, with no configuration files to edit by hand.

## Key concepts

Varanda uses a small set of consistent names across its screens and these guides:

| Term                 | What it means                                                                                                                                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Administrator**    | You—the owner of the installation who logs in and changes the Configuration.                                                                                                                                                                           |
| **Open Network**     | A network you choose, such as home Wi-Fi or Tailscale, where nobody has to log in to see the page.                                                                                                                                                     |
| **Editing Password** | What unlocks editing and the Settings until the page is closed, everywhere. At first it is the password of the login.                                                                                                                                  |
| **Page**             | The single homepage of your installation, made of the **Header** at the top and **Blocks** on a 12-column grid below.                                                                                                                                  |
| **Block**            | Anything you place, reorder and resize on the Page grid: either a **Group** of Services or a **Server**.                                                                                                                                               |
| **Service**          | A link to something running on your homelab, shown either as a compact **Tile** or a larger **Banner**, optionally watched by **Checks** and enriched by an **Integration**.                                                                           |
| **Integration**      | A read-only definition that tells a Service **Banner** how to display up to four live figures and an optional list (such as active streams, downloads, or containers). Varanda ships 16 ready-made Integrations, and you can build or import your own. |
| **Server**           | A machine running Glances whose processor, memory, GPUs, disks, network speeds and uptime appear on the Page.                                                                                                                                          |
| **Theme & Surface**  | A **Theme** sets the background, color mode and palette of the whole installation. A **Surface** controls the fill, opacity, blur, border, corners and shadow of the Header, Groups, Services or Servers.                                              |

## Guides

### Setup and operations

- **[Installation and First Setup](./getting-started.md)** — Run Varanda with Docker Compose, claim your installation with the Setup Code, work offline, reset a forgotten password, and roll back updates.
- **[Access, Editing Password and Reverse Proxies](./access-and-proxies.md)** — Choose what protects editing, skip the login on home LAN or Tailscale (**Open Networks**), set up HTTPS, and publish safely through Cloudflare and Nginx Proxy Manager.
- **[Backups, Export and Import](./backups.md)** — Back up or migrate your whole installation in one JSON **Export**, share individual **Theme Files** and **Integration Files**, and handle reverse-proxy upload limits.

### Building your Page

- **[Editing Your Page and Blocks](./page-and-blocks.md)** — Use the live in-place editor, Undo/Redo, the two-step Block catalog, the 12-column grid, collapsible Blocks, and Page width options.
- **[Services, Icons and Status Checks](./services-and-checks.md)** — Choose between **Tiles** and sized **Banners**, pick adaptive icons from Dashboard Icons or upload your own, configure online/offline **Checks** (text or dot), and set internal **Check Addresses**.
- **[Service Integrations (Ready-Made)](./integrations.md)** — Connect any of the 16 built-in Integrations (_Jellyfin, RomM, Seerr, Radarr, Sonarr, Prowlarr, Bazarr, qBittorrent, Cleanuparr, Maintainerr, Recyclarr, Pi-hole, Nginx Proxy Manager, Portainer, Beszel, TeamSpeak_) with exact authentication notes for each program.
- **[Creating and Sharing Integrations](./custom-integrations.md)** — Connect any JSON API in `/settings/integrations` using live or pasted-JSON tests, the interactive Answer Tree picker, JMESPath expressions, live Banner previews, and shareable **Integration Files**.
- **[Monitoring Servers (Glances)](./servers.md)** — Run Glances 4 or 5 safely without exposing the Docker socket, include extra disks, GPUs and host network adapters, and choose bars, rings, numbers or 5-minute history charts.

### Appearance and customization

- **[Header, Weather, Identity, Themes and Surfaces](./header-and-themes.md)** — Arrange Header parts (logo, Shortcuts, search, clock, Open-Meteo weather), customize your installation's Identity, schedule Themes by time of day, and fine-tune Surfaces.
- **[Custom CSS and JavaScript Reference](./customization.md)** — Go beyond Themes with custom stylesheets and scripts built on Varanda's stable `--varanda-*` CSS variables, `varanda-*` classes and `data-*` attributes.
