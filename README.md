# Varanda

A homepage for your homelab: your services on one page, with their status.

> **Early development.** You can organize links to your services in blocks that you drag and resize, with undo, give each its own color, transparency, border, corners and shadow, arrange the header the same way, search them, see their status and choose or create themes, and add your own CSS and JavaScript. Services show their icons, and servers how busy they are. The header can show the weather. Figures from services are planned.

## Features

- Links to your services, organized in groups
- Online/offline status and latency
- Icons found by name in [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons), or your own
- Processor, memory, GPU, disks and network of each server, through [Glances](https://glances.readthedocs.io)
- Weather of your city, from [Open-Meteo](https://open-meteo.com), without a key
- Private by default: the page opens without a password only on the networks you list, such as home or Tailscale
- Setup entirely in the browser
- Export and import of the whole configuration, in one file, or of a single theme to share
- Private, behind an administrator password
- One Docker container for `amd64` and `arm64`

## Documentation

- [Running Varanda](docs/operations.md)
- [Development](docs/development.md)
- [Customization](docs/customization.md)
- [Architecture](docs/architecture.md)
- [Glossary](GLOSSARY.md)
- [Decision records](docs/adr/)
- [Writing documentation](docs/documentation.md)

## License

[GNU General Public License v3.0](LICENSE) or later (`GPL-3.0-or-later`).
