# Backups, Export and Import

Varanda uses three distinct portable JSON files so you can back up an entire installation—or share a single Theme or Integration with someone else—without ever leaking passwords or API keys.

| File kind                  | Where to export & import                                               | Max size | Effect on import                                      | Contains private URLs or Custom JS?                | Contains passwords or API keys? |
| -------------------------- | ---------------------------------------------------------------------- | -------- | ----------------------------------------------------- | -------------------------------------------------- | ------------------------------- |
| **Export** _(full backup)_ | **Settings → Export and Import** (`/settings/export`)                  | `200 MB` | **Replaces** the entire Configuration at once         | **Yes** — keep private                             | **No**                          |
| **Theme File**             | **Settings → Theme** (`/settings/themes`, on custom Theme cards)       | `14 MB`  | **Adds** one new Theme without changing anything else | **No** _(check photo EXIF metadata on wallpapers)_ | **No**                          |
| **Integration File**       | **Settings → Integrations** (`/settings/integrations`, on custom rows) | `128 KB` | **Adds** one new Integration after a security review  | **No** _(check your own route queries/defaults)_   | **No**                          |

## Backing up and restoring everything (Export and Import)

Open **Menu → Settings → Export and Import** (`/settings/export`).

> [!NOTE]
> Save or discard any unsaved Settings changes first—Export and Import remain disabled while edits are pending so you never export stale data or lose unsaved work.

### Exporting a backup

Press **Export** to download a single `.json` file containing your entire Configuration:

- The Page layout, Header, Groups, Services, Servers and custom Integrations
- All Settings, Open Networks and Trusted Proxies
- Custom Themes, uploaded logos, favicons, Service icons and wallpapers (embedded right inside the file so restoring requires zero internet access)
- Custom CSS and Custom JavaScript

> [!IMPORTANT]
> Keep Export files private: they contain your internal Service and Server addresses, your weather city, and your Custom JavaScript.

### Importing a backup

Press **Import** and choose an Export `.json` file to open the review dialog before anything changes:

1. **Summary and safety warnings**: the dialog shows when the file was exported, how many Groups, Services, Servers and custom Integrations it contains, and highlights if the file includes **Custom JavaScript** (which runs with Administrator privileges once imported—only import full Exports you created or completely trust).
2. **One-click safety net**: press **Export current configuration first** inside the dialog to save a copy of what you have right now before replacing it. In addition, the server automatically copies `varanda.db` into `/data/backups` before applying any Import (see [Rolling back an update](./getting-started.md#rolling-back-an-update)).
3. **Keep or replace Open Networks**: when moving a backup from one network or machine to another, uncheck **Use the networks in the file** to keep the destination installation's current Open Networks intact. Everyone on those networks sees the page without login, so check them first. Files from versions with read-only visitors (format 9 or older) bring no Open Networks.
4. **Re-entering passwords and keys**: because Exports never store Glances passwords, Integration API keys or Integration session logins—and because an Import also clears previously stored credentials so they can never be sent to a changed address in the imported file—the dialog lists every Server and Service whose password or key you will re-enter in **Menu → Edit page** afterwards. Your **Administrator login password** and current login session remain unchanged.

### Version compatibility

Newer versions of Varanda automatically upgrade and import Export files created by older versions. An older version of Varanda refuses files created by a newer release rather than silently dropping newer settings—update Varanda first, then import.

## Sharing Themes (Theme Files)

To share a Theme without sharing your installation:

- **Export**: under **Settings → Theme → Your Themes**, press **Export** on any custom Theme card (to share a modified built-in Theme, press **Duplicate** on it first). The `.json` file bundles the Theme's palette, Surfaces and background image (up to `10 MB` raw / `14 MB` file) with zero addresses, settings or internal IDs. If your wallpaper is a personal photograph, strip camera GPS/EXIF metadata before sharing publicly.
- **Import**: press **Import a Theme** in the destination installation. Importing saves the new Theme immediately without replacing existing Themes or changing the active Theme.

## Sharing Integrations (Integration Files)

Under **Settings → Integrations → Your Integrations**, press **Export** on any custom Integration, or **Import Integration File** to review and add one shared by the community. See **[Creating and Sharing Integrations](./custom-integrations.md#sharing-and-importing-integration-files)** for full details on the mandatory route review dialog.

## Reverse-proxy upload size limits

Exports with high-resolution wallpapers can reach several megabytes (up to `200 MB`, or `14 MB` for a Theme File). Some reverse proxies reject large uploads by default—for example, plain Nginx defaults `client_max_body_size` to `1 MB`.

If importing fails through your reverse proxy, either raise the upload limit on the proxy (for example `client_max_body_size 200m;` in Nginx) or open Varanda directly by its local IP and port (`http://<server-ip>:3000/settings/export`) to perform the Import.
