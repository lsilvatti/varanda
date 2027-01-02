# Services, Icons and Status Checks

Every **Service** belongs to a **Group** and opens an `http://` or `https://` link when clicked. Beyond its link, you choose how much room it takes, which icon represents it, and whether Varanda checks if it is online.

## Banners vs. Tiles

In a Service's panel, **Show as** switches between two layouts—and a single Group can mix both in any order:

- **Banner**: a wider horizontal card showing the Service's icon, name, online Status and latency, plus live figures and an optional list when an [Integration](./integrations.md) is attached.
- **Tile**: a compact square with the icon and name underneath, ideal for packing many quick links into a Group. Because room is tight, a Tile writes out its Status in words only when **offline** (or shows a colored corner indicator when Status dots are enabled).

> [!TIP]
> Switching a Service from Banner to Tile keeps its Integration settings saved in the background, so you can switch back to Banner at any time without re-entering its key.

## Banner Sizes and the Group matrix

Within each Group, Banners arrange themselves in a clean multi-row matrix where stacked cards align cleanly at the bottom. You can leave **Size** on **Automatic** or pick one explicitly:

| Size                      | Space in the Group matrix           | What it shows                                                                                                                                            |
| ------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Automatic** _(default)_ | Adapts to what the Service displays | **Small** without an Integration; **Medium** with figures only; **Large** while an Integration's list has items and **Medium** while that list is empty. |
| **Small**                 | 1 column, 1 thin row                | Icon, name and Status only. Integration figures are not requested while Small is chosen.                                                                 |
| **Medium**                | 1 column, 2 rows (or 3 with a list) | Figures, plus the first items of an Integration list when present.                                                                                       |
| **Large**                 | 1 column, 4 rows                    | Figures and up to three visible list rows (with a `+ N more` counter when more exist).                                                                   |
| **Wide**                  | 2 columns, 3 rows                   | Figures on one side beside the list on the other, across two Banner columns in wide Groups.                                                              |

- Two **Small** Banners stacked together match the height of one **Medium** Banner with figures, and a **Medium** Banner plus two **Small** Banners match one **Large** Banner—so mixed columns finish evenly without stretched blank boxes.
- When a Service goes **offline**, its Banner keeps its last Size and displays a calm note where the figures were, preventing your layout from jumping right when something needs attention.

## Service icons

A Service uses the same icon on its Banner, its Tile, and its Header [Shortcut](./header-and-themes.md#the-header). Without an icon, Varanda displays the first letter of the Service's name on a colored square.

- **Automatic matching and collection search**: typing a Service name (or picking an Integration from the catalog) matches icons from [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons). You can search alternative names directly in the **Icon** section of the panel.
- **Light and dark adaptation**: many Dashboard Icons include separate light and dark variants. Varanda saves both inside its database and automatically picks whichever contrasts best against the actual Surface color behind that Service.
- **Custom image upload**: upload your own PNG, JPEG, WebP or SVG file (up to `10 MB`).
- **Colored square behind the icon**: off by default when an icon image is present; turn it on if a monochrome logo needs extra framing (offline Services always add a backing square automatically so the icon never vanishes against the red offline fill).

## Status Checks

When **Show whether it is online** is checked on a Service, Varanda periodically sends an HTTP or HTTPS request from the server container and measures response latency:

- **What counts as online**: any HTTP status code below `500` (including `3xx` redirects, `401 Unauthorized` or `404 Not Found`) proves the program is reachable and counts as **Online**. Redirects are not followed.
- **No false alarms on brief hiccups**: a Service is marked **Offline** (turning bright red with _"Offline since \<time\>"_) only after **2 consecutive failed Checks**. Each Check times out after `10 seconds`.
- **Check interval**: defaults to **60 seconds** (adjustable between `10` and `3600` seconds for the whole installation under **Menu → Settings → Page → Monitoring & refresh**).
- **SD-card friendly**: individual check latencies stay in memory; SQLite only writes to disk when a Service actually changes between online and offline.

### Status as Text vs. Dot

Under **Menu → Settings → Page → Services**, choose how Status appears across the entire Page:

- **Text** _(default)_: Banners write `"Online, 12 ms"`, and Tiles show text only when offline.
- **Dot**: adds a green indicator dot with the latency in milliseconds (`"12 ms"`) on both Banners and Tiles. Offline Services still keep their unmistakable red fill, white dot, and written _"Offline"_ text so status never relies on color alone.

## Internal Check Address and Docker `localhost`

Checks and Integration requests leave from **inside the Varanda container**, where `localhost` (`127.0.0.1`) refers to Varanda's own container—not your Docker host!

Use the optional **Check Address** field whenever Varanda must reach a Service at a different URL than the link you click in your browser:

- **Public link, private check**: set **Link** to `https://jellyfin.example.com` (what your browser opens) and **Check Address** to `http://192.168.1.20:8096` or `http://jellyfin:8096` on a shared Docker network.
- **Privacy**: Check Addresses are never written to container logs and are stripped from the data sent to [Visitors on Open Networks](./access-and-proxies.md).

## Self-signed certificates

Homelab devices such as Proxmox, routers, or internal HTTPS ports often use self-signed TLS certificates. Check **Accept an invalid certificate, such as a self-signed one** on that individual Service (or Server) so Checks and Integrations trust its HTTPS connection without weakening certificate verification elsewhere.

## Opening links in a new tab

By default, clicking a Service opens it in the current tab (ideal when Varanda is your browser's new-tab homepage). To open Services and Server heading links in a new browser tab instead—including results opened with `Enter` from the search box—enable **Open Services in a new tab** under **Menu → Settings → Page**.
