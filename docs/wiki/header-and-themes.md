# Header, Weather, Identity, Themes and Surfaces

Varanda derives its visual identity from the **cobogó**—the pierced architectural block that lets breeze and sunlight filter into Brazilian porches—while giving you full control over your installation's branding, Header layout, daily Themes, and element Surfaces.

## Installation Identity and language

Open **Menu → Settings → General** (`/settings/general`) to personalize how your installation introduces itself on the Page, the login screen, and browser tabs:

- **Installation name**: replaces _"Varanda"_ in the Header, login screen and page title (up to 40 characters).
- **Language**: follows each visitor's browser language by default (**Same as the browser**), or pins the entire installation—login screen included—to **English** or **Português**.
- **Logo and Favicon**: upload custom PNG, JPEG, WebP or SVG images (up to `10 MB`). Without a separate Favicon, browser tabs automatically reuse your Logo. Without a Logo, Varanda's symbol appears in both, in the cobogó pattern of the current Theme.

## The Header

In **Menu → Edit page**, press **Header** in the top bar (or click any part of the Header preview) to arrange the top of your Page as part of the same undoable draft:

| Header part        | Default visibility | What it does                                                                                                                                                                                                                                                                               |
| ------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Logo and name**  | Shown              | Displays your installation Logo and name.                                                                                                                                                                                                                                                  |
| **Shortcuts**      | Hidden             | Compact icon links to Services you marked as Shortcuts, keeping them one click away at the top while they also remain in their Groups. Offline Shortcuts turn red with an exclamation mark.                                                                                                |
| **Search**         | Shown              | Filters Services instantly as you type (ignoring case and accents) and temporarily opens collapsed Blocks. Pressing `Enter` opens the first matching Service—or searches the web using the engine chosen in **Settings → Page** (_Google_, _DuckDuckGo_, _Bing_, _Brave_, or _Startpage_). |
| **Clock and date** | Hidden             | Current local time and date (compact time-only on phones).                                                                                                                                                                                                                                 |
| **Weather**        | Hidden             | Current icon, temperature and optional city name; clicking opens apparent temperature, rain probability, and a 5-day high/low forecast.                                                                                                                                                    |

- **Stick to top while scrolling**: keeps the Header anchored while scrolling long Pages (can be turned off for the Page; the editor and Settings always keep their top bar in sight so **Save** is never out of reach).
- **Header background**: on from the start with the built-in Themes, as an opaque content-width **Panel** on which only the search has a fill of its own. Choose **Edge to edge** for a band across the window, or turn it off so each part stands on its own Surface over the wallpaper. With your own Themes it starts off. A Page saved by an earlier version keeps the Header it had.

### Setting up Weather

1. In the Header editor, enable **Weather** and click its edit button.
2. Search for your city by name and pick the matching region and country.
3. Choose whether to show the city name beside the temperature (temperature units follow **Settings → Page → Units**).

Weather data comes from [Open-Meteo](https://open-meteo.com) without an API key. Only the Varanda container contacts Open-Meteo (at most once every 15 minutes while someone has the Page open), so Open-Meteo never sees who is viewing your Page.

## Themes and time-of-day scheduling

Open **Menu → Settings → Theme** (`/settings/themes`) to choose or build the look of your installation.

### Built-in Themes and automatic daily schedule

Varanda includes four built-in Cobogó Themes:

- **Morning** _(light)_ — sand wall opening onto sky, sea and beach.
- **Afternoon, light** and **Afternoon, dark** — warm sunset tones.
- **Night** _(dark)_ — deep moonlight palette.

You can use a single Theme all day, or check **Change with the time of day** to schedule **2 to 4 automatic transitions** across a 24-hour cycle (following the viewer's clock, wrapping seamlessly past midnight). Press **Save** at the top of Settings when changing the active Theme or schedule.

### Creating custom Themes

Below the theme selector, press **Create a Theme** (or **Duplicate** on any built-in or custom card) to open the live Theme editor dialog, complete with **Undo / Redo** and a live **Banners / Tiles** preview:

- **Palette tab**: pick **Light** or **Dark** color mode, **Primary** and **Accent** colors, and inspect the automatically calculated panel/text palette and **WCAG AA contrast checks**.
- **Background tab**:
  - **Cobogó wall**: choose the **Pattern** of the blocks (_Flower_, _Leaves_, _Arabela_, _Four points_, _Arabic_, _Catanella_, _Chinese parquet_, _Woven_, _Sixteen holes_, _Munich_, _Florence_, _Berlin_, _Copenhagen_, _Palm Springs_, _Orleans_, _Las Vegas_, _Arizona_ or _California_), and customize the wall color and optional top, middle and bottom opening colors.
  - **Plain color** or **Gradient** (linear with angle presets or radial, 2 to 4 colors with one-click reorder and reverse).
  - **Image**: upload a wallpaper up to `10 MB`, choose its fill mode (_Cover_, _Contain_, _Stretch_, _Repeat_, or _Center_), and optionally enable **Dim the image** (an adjustable color overlay up to `80%` opacity so text stays legible over busy photos) plus **Background blur** (`0–40 px`).
- **Surfaces tab**: style the **Header**, **Groups**, **Services** and **Servers** independently, with one-click **Apply to all Surfaces** or **Copy from…** helpers.

> [!NOTE]
> Creating, importing, editing or deleting a Theme in **Your Themes** saves immediately on its own. When creating a new single Theme, **Save & use now** both saves the Theme and activates it in one click.

To share a custom Theme with another installation without exposing any of your Services or settings, press **Export** on its card to download a **Theme File** (see **[Backups, Export and Import](./backups.md)**).

## Surfaces and visual inheritance

Every **Surface** combines three groups of controls:

1. **Fill**: color (_Panel_, _Primary_, _Accent_, or any custom `#RRGGBB` hex color), **Opacity** (`0–100%`), and **Blur behind** (`0–100%` backdrop blur, shown whenever opacity is below `100%`).
2. **Border**: width (`0–8 px`), style (_Solid_, _Dashed_, _Dotted_), color, and border opacity.
3. **Corners and shadow**: corner radius (`0–40 px`, where `40 px` rounds Banner ends into pills) and shadow (_None_, _Soft_, _Medium_, _Strong_, or colored _Glow_).

Surfaces inherit cleanly from general to specific:

- The active **Theme** sets the baseline Surface for the **Header**, **Groups**, **Services** and **Servers**.
- In the Page Editor, a **Group** can optionally add a background behind its whole area, toggle the plate behind its name, and customize **Look of its Services** for every Service inside that Group.
- Any individual **Service**, **Server**, or **Header part** can override any Surface property of its own—and press **Back to the default** whenever you want it to follow its parent again.
- Text color adjusts automatically for readability against translucent Surfaces, and any **Offline** Service temporarily overrides its custom fill with Varanda's high-contrast red alert color so outages always stand out.
