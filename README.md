# Varanda

**English** | [Português (Brasil)](README.pt-BR.md)

**Your homelab on one private, visual homepage**—Services, live figures, and server health arranged directly in the browser, with zero YAML files to maintain.

_Varanda_ is Portuguese for _porch_: a calm, welcoming place at the entrance of your home network where you can see everything you run at a glance, check whether anything stopped, and open what you need in one click.

---

## Why Varanda

- **Configured 100% in the browser**: edit your page right where you view it. Drag and resize sections on a 12-column grid, see every color and layout change live, and undo or redo any step (`Ctrl+Z`).
- **Private by default, effortless at home**: locked behind your password everywhere on the internet, while needing no login to see it on the home Wi-Fi or Tailscale networks you choose (**Open Networks**). Editing always asks for a password.
- **Live figures without third-party plugins**: comes with **16 ready-made Service Integrations** and a built-in visual Integration editor so you can pull numbers and lists from any JSON API safely—without running arbitrary plugin code or giving Varanda access to your Docker socket.
- **Works offline & backs up in one file**: runs in a single container (`amd64` and `arm64`). Chosen icons and wallpapers live inside your installation, and one portable **Export** file backs up everything.

---

## What You Can Do

### Organize your Page visually

- Group your Services into resizable **Blocks** across a responsive 12-column layout (`Normal`, `Wide`, or `Full` width) that adapts cleanly down to phones.
- Mix compact square **Tiles** and rich **Banners** inside the same Group, with automatic or chosen Banner **Sizes** (_Small_, _Medium_, _Large_, _Wide_) that stack neatly without wasted space.
- Make busy Blocks **collapsible** per browser—collapsed sections still warn you whenever something inside goes offline.
- Pick adaptive light/dark icons by name from [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons), or upload your own images.
- Watch online/offline **Status** and response latency (shown as written text or a compact indicator dot), with optional internal **Check Addresses** and self-signed certificate support.

### See live figures from your Services

Attach an **Integration** to any Service Banner to display up to four live figures and an optional list (with progress bars for active streams and downloads), polled only while someone has the Page open:

- **Media & games**: Jellyfin, RomM, Seerr
- **Automation & downloads**: Radarr, Sonarr, Prowlarr, Bazarr, qBittorrent, Cleanuparr, Maintainerr, Recyclarr
- **Network & infrastructure**: Pi-hole, Nginx Proxy Manager, Portainer, Beszel, TeamSpeak 6
- **Any other JSON API**: duplicate a built-in Integration or create your own in the browser—test against a live URL or pasted JSON, click fields directly in an interactive **Answer Tree**, preview the Banner live, and share portable **Integration Files** with mandatory route review on import.

### Keep an eye on your Servers

- Display processor, memory, GPU (_NVIDIA, AMD, Intel_), disk usage, network speeds (`RX` / `TX`), temperatures and uptime from any machine running [Glances](https://glances.readthedocs.io)—on the same host or across your network, without mounting the Docker socket.
- Choose **Bars**, **Rings**, **Numbers**, or **5-minute History charts** (collected in memory so SD cards never wear out), customize layouts (_Grid_, _List_, _Compact_), and highlight disks or memory nearing capacity.

### Arrange the Header, Themes and Surfaces

- Customize the **Header** with your own logo and installation name, quick **Shortcuts**, instant accent-insensitive Service + web **Search**, a **Clock**, and key-free local **Weather** powered by [Open-Meteo](https://open-meteo.com).
- Pick from four built-in **Cobogó Themes** (_Morning_, _Afternoon light/dark_, _Night_), schedule automatic **time-of-day Theme changes**, or craft custom Themes with wallpapers, gradients, image dim overlays, and automatic contrast checks.
- Style the **Surface** (color, opacity, backdrop blur, borders, rounded corners, shadows and glow) of the Header, Groups, Services and Servers together or individually, share **Theme Files**, or go further with **Custom CSS and JavaScript**.
- Available in **English** and **Portuguese**.

---

## Quick Start

Clone the repository and start Varanda with Docker Compose:

```sh
git clone https://github.com/lsilvatti/varanda.git
cd varanda
docker compose up --build --detach
```

Open `http://localhost:3000` in your browser. On your first visit, Varanda asks for the one-time **Setup Code** printed in the container log so you can create your Administrator password:

```sh
docker compose logs varanda
```

From there, press the gear in the corner, type the password, and open **Menu → Edit page** to build your homepage, or **Menu → Settings** to configure themes, integrations, networks and backups.

---

## User Guide (Wiki)

Complete guides for installing, configuring and personalizing Varanda live in [`docs/wiki/`](docs/wiki/index.md):

- **[Wiki Home & Key Concepts](docs/wiki/index.md)**
- **[Installation, First Setup & Updates](docs/wiki/getting-started.md)**
- **[Editing Your Page & Blocks](docs/wiki/page-and-blocks.md)**
- **[Services, Icons & Status Checks](docs/wiki/services-and-checks.md)**
- **[Service Integrations (16 Ready-Made Guides)](docs/wiki/integrations.md)**
- **[Creating & Sharing Custom Integrations](docs/wiki/custom-integrations.md)**
- **[Monitoring Servers with Glances](docs/wiki/servers.md)**
- **[Header, Weather, Identity, Themes & Surfaces](docs/wiki/header-and-themes.md)**
- **[Access, Editing Password & Reverse Proxies](docs/wiki/access-and-proxies.md)**
- **[Backups, Export & Import](docs/wiki/backups.md)**
- **[Custom CSS & JavaScript Reference](docs/wiki/customization.md)**

---

## Contributing & Development

Want to help make Varanda better? There are two great ways to jump in:

- **Share a Service Integration (no code needed)**: if you built a custom Integration in Varanda for a self-hosted tool, export its **Integration File** in _Settings → Integrations_ and propose it through the [**Ready-made Integration** issue form](.github/ISSUE_TEMPLATE/integration.yml).
- **Work on the codebase**: read the technical documentation in [`docs/dev/`](docs/dev/development.md) to run Varanda locally, understand its architecture and conventions, and run the test suites:
  - **[Local Development & Extending Varanda](docs/dev/development.md)**
  - **[System Architecture & Design Rules](docs/dev/architecture.md)**
  - **[Interface Components](docs/dev/components.md)** and **[Testing](docs/dev/testing.md)**
  - **[Architecture Decision Records (ADRs)](docs/dev/adr/)** and **[Glossary](GLOSSARY.md)**
  - **[Documentation Guide](docs/dev/documentation.md)** and **[Agent Instructions](AGENTS.md)**

---

## License

[GNU General Public License v3.0](LICENSE) or later (`GPL-3.0-or-later`).
