# Editing Your Page and Blocks

You edit Varanda directly on the Page itself (**Menu → Edit page**), so you always see the real layout, colors and proportions while arranging your homelab.

## Draft editing and Undo / Redo

Everything you change in the editor happens on a **draft**:

- Nothing is sent to the server until you press **Save** in the top bar.
- **Cancel** (or navigating back and confirming) discards your unsaved edits cleanly.
- Every change—typing in a field, moving a Service, pulling a Block's width, or deleting an item—can be undone and redone with the **Undo** and **Redo** buttons in the top bar or with `Ctrl+Z` / `Ctrl+Shift+Z` (`Cmd+Z` / `Cmd+Shift+Z` on macOS).
- Deleting a Group, Service or Server takes effect immediately without a confirmation popup and shows a **"Deleted \<Name\>"** bar at the bottom of the screen with an **Undo** button focused and ready.

> [!NOTE]
> Only an empty Group can be deleted, so you never lose Services by accident when removing a Group.

## Adding Blocks and Services (The Catalog)

Press **Add Block** below the grid (or **Add Service** inside any Group) to open Varanda's two-step catalog:

1. **Choose what to add**:
   - **Structure** (from _Add Block_): a **Service Group** to hold links, Tiles and Banners, or a **Server (Glances)** to display machine figures.
   - **Plain Service** (from _Add Service_): a link with an icon and optional online Status Check.
   - **Ready-made and custom Integrations**: searchable and filtered by category (_Media and games_, _Automation and downloads_, _Network and infrastructure_, and _Your Integrations_).
2. **Configure and test**:
   - Picking an Integration pre-fills the Service name and matching icon automatically, lets you choose an existing Group (or create a new Group inline), and lets you press **Test connection** before adding it to the Page.

Once added, the floating **editor panel** opens beside the item so you can fine-tune its details, display style, or [Surface](./header-and-themes.md#surfaces-and-visual-inheritance).

### Working with the floating editor panel

- Clicking any Service, Group heading, Server heading, or Header part opens its fields in a floating panel on the opposite side of the screen so the Block you are editing stays unobstructed.
- If the panel covers another Block you want to inspect, press the **Move panel to the left / right** button in the panel header, click empty background space, or press `Escape` to close the panel without losing any edits.
- Closed expandable sections (**Disclosures**) display a small dot whenever you have customized an option inside them.

## The 12-column grid and Block widths

On desktop monitors (roughly `1200 px` wide and above), the Page is a **12-column grid**:

- Every **Group** and **Server** is a **Block** spanning between **3 columns** (a quarter of the page) and **12 columns** (the full width). New Blocks start at **4 columns** (three Blocks per row).
- Blocks fill each row from left to right and wrap to the next row when there is not enough room left.
- While editing on a wide screen, the 12 column guides appear behind the Page: pull the **right edge** of any Block to snap its width, or adjust the **Width** slider inside its panel (marked at `1/4`, `1/3`, `1/2`, `2/3`, `3/4`, and full width).
- On medium screens (such as tablets or narrow laptop windows), Blocks automatically adapt to half-width (or full-width for Blocks of 9+ columns). On phones, Blocks stack in a single column in the exact same order.

## Reordering Blocks and Services

Every item that can be reordered supports three ways to move, keeping visual, keyboard and pointer-only access in sync:

1. **Drag** the 6-dot handle (`:::`) on any Block, Service or list row. A line marks where the item will land without shifting other Blocks under your pointer while you drag.
2. **Keyboard arrows**: focus the 6-dot handle with `Tab` and press the arrow keys.
3. **Single-pointer buttons**: use **Move earlier** and **Move later** inside the panel of any Group, Server or Service (or the arrow buttons on Header and Figure rows). Moving a Service past the start or end of its Group moves it seamlessly into the neighboring Group.

## Collapsible Blocks

For dense Pages with many Groups or Servers, check **Can be collapsed** in a Block's panel:

- An arrow appears on the Block's heading row on the Page, and clicking anywhere on that heading slides the Block closed or open (except on a Server's optional heading link).
- **Per-browser memory**: whether a Block is collapsed is remembered locally in each browser—never in the server Configuration—so Visitors and family members can collapse sections on their own devices without affecting anyone else.
- **Offline alerts stay visible**: when a collapsed Block contains an offline Service (or an offline Server), its heading still displays an offline warning badge so problems never hide out of sight.
- **Search and Editor**: typing in the Page search box temporarily expands all Blocks so matching Services are always visible, and the Page Editor always keeps Blocks open for editing.

## Page width

In the editor's top bar, **Page width** sets how wide Varanda expands on large monitors across the Page, the editor and Settings:

- **Normal** (`1360 px`) — comfortable default for laptops and standard monitors.
- **Wide** (`1760 px`) — extra breathing room for multi-column dashboards on 1440p/4K displays.
- **Full** — stretches edge to edge across ultrawide displays, widening the 12 columns while keeping Tiles compact so more fit per row.
