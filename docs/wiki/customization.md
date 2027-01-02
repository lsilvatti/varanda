# Customization

Varanda's look can be changed without changing its code. The names on this page are a public interface: they stay the same between versions, so that what people build on them keeps working. Anything not listed here, such as the other classes in the HTML, can change at any time.

Start with a [Theme](./header-and-themes.md), which covers colors, background, Surfaces and blur without any code. For anything else, **Menu → Settings → Custom code** (`/settings/code`) takes custom CSS and custom JavaScript, in as many pieces as you like. Each piece has a name and loads in the order of its list.

## Where custom code applies

| Screen          | CSS | JavaScript |
| --------------- | --- | ---------- |
| Page and editor | Yes | Yes        |
| Login and setup | Yes | No         |
| Settings        | No  | No         |

If your code hides or breaks the page, open `/settings` directly and correct it there. Neither that address nor any below it uses custom code, not even while asking for the passwords.

- The CSS can be seen by anyone who reaches the login screen, so keep secrets out of it.
- The JavaScript runs on the Page for whoever is logged in, and for everyone on an [Open Network](./access-and-proxies.md).
- The JavaScript can do anything you can do in Varanda while logged in. Use only code you trust.

## How the CSS is organized

- Everything Varanda ships is inside cascade layers. CSS outside a layer wins over it, so custom rules need no `!important`.
- Colors, font and wallpaper are variables. Setting one on `:root` changes the whole page, and setting it on an element changes only what is inside.
- Each piece of CSS loads after the one above it in the list, so between equal rules the last piece wins. A mistake in one does not spoil the others.
- Each part of the page has a class. Attributes tell apart parts of the same kind.

```css
/* The whole page */
:root {
  --varanda-font: Georgia, serif;
}

/* One Group */
.varanda-group[data-name="Media"] {
  --varanda-panel: #ffe9d6;
}

/* Every Service that is offline */
.varanda-service[data-status="offline"] {
  outline: 3px dashed currentColor;
}
```

## How the JavaScript runs

Each piece runs once, in the order of the list, as an ordinary script, when the Groups are already in the page. Varanda redraws parts of the page afterwards, for example when a search ends or a Status changes, and new elements come without what your code added. Watch for them when that matters:

```js
function markOffline() {
  const offline = document.querySelectorAll('.varanda-service[data-status="offline"]');
  document.title = offline.length > 0 ? `(${offline.length}) offline` : "Home";
}

new MutationObserver(markOffline).observe(document.querySelector("#root"), {
  subtree: true,
  childList: true,
  attributes: true,
  attributeFilter: ["data-status"],
});
markOffline();
```

An error in one piece does not stop the next. Errors appear in the browser console under the name of the piece: one called "Offline count" shows as `custom/Offline-count.js`.

Pieces share the same global names, as scripts of any page do. Two of them cannot both declare `const status`, for example, unless each keeps its code inside a block: `{ … }`.

## Variables

| Variable                   | Controls                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------- |
| `--varanda-background`     | Color behind everything                                                            |
| `--varanda-wallpaper`      | What covers that color, written like the CSS `background` property                 |
| `--varanda-wallpaper-blur` | Blur of the wallpaper, in `px`                                                     |
| `--varanda-primary`        | Main actions, and the bars of a server's figures                                   |
| `--varanda-on-primary`     | Text on the primary color                                                          |
| `--varanda-accent`         | Initials of Services, and the menu item under the pointer                          |
| `--varanda-on-accent`      | Text on the accent color                                                           |
| `--varanda-panel`          | Panels, Services and most buttons                                                  |
| `--varanda-field`          | Inside of form fields                                                              |
| `--varanda-ink`            | Text                                                                               |
| `--varanda-muted`          | Less important text                                                                |
| `--varanda-line`           | Dividing lines                                                                     |
| `--varanda-control`        | Borders of fields and buttons                                                      |
| `--varanda-error`          | Error messages, and the bar of what is almost full                                 |
| `--varanda-offline`        | Services and servers that are offline, and the button that confirms a deletion     |
| `--varanda-on-offline`     | Text on the offline color                                                          |
| `--varanda-online`         | The dot of a Service that is online                                                |
| `--varanda-font`           | Font of the whole page                                                             |
| `--varanda-width`          | Greatest width of the content, which follows the page width chosen in the editor   |
| `--varanda-gap`            | Space between panels                                                               |
| `--varanda-service-row`    | Least height of a row in the matrix of a Group. A Banner takes 1 to 4              |
| `--varanda-bar-height`     | Height of the top: name, search and the other parts                                |
| `--varanda-panel-radius`   | Corners of panels, Services, dialogs and the menu                                  |
| `--varanda-control-height` | Height of buttons and fields                                                       |
| `--varanda-control-radius` | Corners of buttons, fields and names of Groups                                     |
| `--varanda-menu-room`      | Space beside the content, or below it on a narrow window, kept for the menu button |
| `--varanda-motion-quick`   | Time of small answers, such as a button changing color                             |
| `--varanda-motion-normal`  | Time of what opens, closes or changes place                                        |
| `--varanda-motion-slow`    | Time of a Status changing color and of the bars of a server                        |

The Theme sets the colors, except the offline ones, and the wallpaper. The others are the same in every Theme.

When a Theme dims its image, `--varanda-wallpaper` has two layers separated by a comma: the overlay, as a gradient of a single color, and then the image. Setting the variable replaces both.

The last three take a time in `ms` or `s`, and `0s` turns that motion off. They are already `0s` for whoever asks their system for less motion. A value of yours replaces that too, so set it only for the others:

```css
@media (prefers-reduced-motion: no-preference) {
  :root {
    --varanda-motion-normal: 400ms;
  }
}
```

## Parts

| Class                              | Part                                                                                                  | Attributes                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `varanda-screen`                   | A whole screen                                                                                        | `data-screen`                                                                       |
| `varanda-skip-link`                | Link that skips the top, in sight only while focused                                                  |                                                                                     |
| `varanda-header`                   | Top of the screen                                                                                     | `data-stays-at-top`                                                                 |
| `varanda-header-backdrop`          | Hides what scrolls behind the top                                                                     |                                                                                     |
| `varanda-header-frame`             | Row of its parts, with its background                                                                 | `data-background`                                                                   |
| `varanda-header-background`        | Background of a top that has one                                                                      |                                                                                     |
| `varanda-header-inner`             | Keeps the row as wide as the content                                                                  |                                                                                     |
| `varanda-header-row`               | The parts, from left to right                                                                         |                                                                                     |
| `varanda-header-part`              | One part of the top                                                                                   | `data-part`                                                                         |
| `varanda-brand`                    | Icon and name                                                                                         |                                                                                     |
| `varanda-brand-icon`               | Icon                                                                                                  |                                                                                     |
| `varanda-brand-name`               | Name                                                                                                  |                                                                                     |
| `varanda-search`                   | Search                                                                                                |                                                                                     |
| `varanda-clock`                    | Clock and date                                                                                        |                                                                                     |
| `varanda-clock-time`               | Time                                                                                                  |                                                                                     |
| `varanda-clock-date`               | Date                                                                                                  |                                                                                     |
| `varanda-weather`                  | Weather, a button that opens the details                                                              |                                                                                     |
| `varanda-weather-now`              | What the button holds                                                                                 |                                                                                     |
| `varanda-weather-icon`             | Drawing of the weather                                                                                |                                                                                     |
| `varanda-weather-temperature`      | Temperature                                                                                           |                                                                                     |
| `varanda-weather-city`             | Name of the city                                                                                      |                                                                                     |
| `varanda-weather-details`          | What opens                                                                                            |                                                                                     |
| `varanda-weather-place`            | City and region in it                                                                                 |                                                                                     |
| `varanda-weather-days`             | Table with one row for each day                                                                       |                                                                                     |
| `varanda-weather-source`           | Where the forecast comes from                                                                         |                                                                                     |
| `varanda-shortcuts`                | The Shortcuts                                                                                         |                                                                                     |
| `varanda-shortcut`                 | One of them                                                                                           | `data-name`, `data-status`                                                          |
| `varanda-menu-place`               | Corner of the window kept for the menu button, and a strip at the bottom on a narrow one              |                                                                                     |
| `varanda-menu-backdrop`            | What hides the Blocks that scroll behind that strip                                                   |                                                                                     |
| `varanda-menu-button`              | The gear, which asks for the Editing Password and then opens the menu                                 | `data-locked`, `data-hidden`                                                        |
| `varanda-menu`                     | Menu                                                                                                  |                                                                                     |
| `varanda-menu-item`                | One line of the menu                                                                                  |                                                                                     |
| `varanda-content`                  | Everything below the top                                                                              |                                                                                     |
| `varanda-groups`                   | All the Blocks                                                                                        |                                                                                     |
| `varanda-block`                    | One Block, which is a Group or a server                                                               | `data-id`, `data-name`, `data-columns`, `data-collapsed`                            |
| `varanda-block-heading`            | Name of a Block that can be collapsed, with its button. For a Group, also the background of the name  |                                                                                     |
| `varanda-block-content`            | What is below the name of a Block that can be collapsed, and slides                                   | `inert`                                                                             |
| `varanda-collapse`                 | The button, which covers that whole row                                                               | `aria-expanded`                                                                     |
| `varanda-collapse-problem`         | What is offline inside a collapsed Block                                                              |                                                                                     |
| `varanda-group`                    | One Group                                                                                             | `data-id`, `data-name`, `data-columns`, `data-has-background`, `data-has-bare-name` |
| `varanda-group-background`         | Background of a Group that has one                                                                    |                                                                                     |
| `varanda-group-name`               | Name of the Group                                                                                     |                                                                                     |
| `varanda-services`                 | The Services of a Group                                                                               |                                                                                     |
| `varanda-service`                  | One Service                                                                                           | `data-id`, `data-name`, `data-shown-as`, `data-size`, `data-status`, `data-has-dot` |
| `varanda-surface`                  | What a server, a Service, a part of the top, or the background of either the top or a Group stands on |                                                                                     |
| `varanda-service-icon`             | Icon of the Service, or its first letter                                                              | `data-has-background`                                                               |
| `varanda-service-image`            | Image inside it                                                                                       |                                                                                     |
| `varanda-service-name`             | Name of the Service, which is also its link                                                           |                                                                                     |
| `varanda-service-status`           | Text of its Status                                                                                    |                                                                                     |
| `varanda-service-dot`              | Dot with the color of its Status, when the Settings show it so                                        |                                                                                     |
| `varanda-service-integration`      | Figures and optional list of a Service's Integration, on a Banner                                     |                                                                                     |
| `varanda-service-note`             | Note on a Service Banner, such as while waiting for its first figures                                 |                                                                                     |
| `varanda-service-figures`          | Figures of a Service's Integration                                                                    |                                                                                     |
| `varanda-service-figure`           | One figure of a Service's Integration                                                                 |                                                                                     |
| `varanda-service-figure-name`      | Label of that figure                                                                                  |                                                                                     |
| `varanda-service-figure-value`     | Current value of that figure, or a dash when unavailable                                              |                                                                                     |
| `varanda-service-list-part`        | List of an Integration with its note, set apart from the figures                                      | `data-at`                                                                           |
| `varanda-service-list`             | List of items from a Service's Integration, one below the other                                       |                                                                                     |
| `varanda-service-list-row`         | One item of that list                                                                                 |                                                                                     |
| `varanda-service-list-line`        | Title, detail and percentage of an item, above its bar                                                |                                                                                     |
| `varanda-service-list-title`       | Title of that item                                                                                    |                                                                                     |
| `varanda-service-list-detail`      | Secondary detail of that item                                                                         |                                                                                     |
| `varanda-service-progress-bar`     | Semantic progress bar of an item                                                                      |                                                                                     |
| `varanda-service-progress-value`   | Numeric percentage beside the progress bar                                                            |                                                                                     |
| `varanda-service-list-more`        | Count of items beyond those shown in the list                                                         |                                                                                     |
| `varanda-server`                   | One server                                                                                            | `data-status`, `data-shown-as`, `data-layout`                                       |
| `varanda-server-name`              | Name of the server                                                                                    |                                                                                     |
| `varanda-figures`                  | Its figures                                                                                           |                                                                                     |
| `varanda-figure`                   | One of them                                                                                           | `data-kind`, `data-direction`, `data-shown-as`, `data-is-almost-full`               |
| `varanda-figure-name`              | What it measures                                                                                      |                                                                                     |
| `varanda-figure-value`             | How much is in use, or the speed of an adapter                                                        |                                                                                     |
| `varanda-figure-model`             | Model of the processor or of a GPU, or the name of a network adapter                                  |                                                                                     |
| `varanda-meter`                    | The bar that shows the same                                                                           |                                                                                     |
| `varanda-history`                  | Or the columns of the last minutes                                                                    |                                                                                     |
| `varanda-history-summary`          | Window, lowest and highest of those columns                                                           |                                                                                     |
| `varanda-ring`                     | Or the ring around the number                                                                         |                                                                                     |
| `varanda-figure-details`           | Amounts and temperature, in smaller text                                                              |                                                                                     |
| `varanda-server-note`              | Time since it started, or since when it does not answer                                               |                                                                                     |
| `varanda-group-tools`              | Editor: a Group's name and its buttons                                                                |                                                                                     |
| `varanda-server-tools`             | Editor: a server's name and its buttons                                                               |                                                                                     |
| `varanda-block-title`              | Editor: clickable name of a Group or server that opens its panel                                      |                                                                                     |
| `varanda-grip`                     | What a Block, a Service, a part of the top, a figure or a Theme change is dragged by                  |                                                                                     |
| `varanda-width`                    | Editor: width slider field of a Block                                                                 |                                                                                     |
| `varanda-width-value`              | Editor: current width beside its label                                                                |                                                                                     |
| `varanda-width-marks`              | Editor: fraction marks below the width slider                                                         |                                                                                     |
| `varanda-width-handle`             | Editor: right edge of a Block                                                                         |                                                                                     |
| `varanda-add`                      | Editor: button that adds something                                                                    |                                                                                     |
| `varanda-editor-tips`              | Editor: tips above the Blocks, closed at first                                                        | `open`                                                                              |
| `varanda-editor-tips-edge`         | Editor: the tip about the right edge of a Block, shown only where it can be pulled                    |                                                                                     |
| `varanda-editor-panel`             | Editor: panel with the fields of what is selected                                                     | `data-side`, `data-opens`                                                           |
| `varanda-editor-panel-footer`      | Editor: bottom bar of the panel, holding Delete and Done                                              |                                                                                     |
| `varanda-panel-summary`            | Editor: summary card at the top of a Block or Service panel                                           |                                                                                     |
| `varanda-panel-summary-head`       | Editor: icon, title and main action inside that summary card                                          |                                                                                     |
| `varanda-panel-chips`              | Editor: row of status badges inside that summary card                                                 |                                                                                     |
| `varanda-panel-chip`               | Editor: one status badge inside that summary card                                                     |                                                                                     |
| `varanda-panel-notice`             | Editor: inline callout inside the panel, such as switching a Tile with an Integration to a Banner     |                                                                                     |
| `varanda-panel-section`            | Editor: section heading inside a Block or Service panel                                               |                                                                                     |
| `varanda-catalog-dialog`           | Editor: two-step dialog for choosing and configuring a Block, Service or Integration                  |                                                                                     |
| `varanda-catalog-step`             | Editor: step indicator badge beside the dialog title                                                  |                                                                                     |
| `varanda-catalog-search`           | Editor: sticky search field at the top of the catalog                                                 |                                                                                     |
| `varanda-catalog-section`          | Editor: one category group inside the catalog                                                         |                                                                                     |
| `varanda-catalog-category`         | Editor: category heading and divider line inside the catalog                                          |                                                                                     |
| `varanda-catalog-list`             | Editor: list of options inside a catalog category                                                     |                                                                                     |
| `varanda-catalog-item`             | Editor: one clickable option in the catalog                                                           | `data-active`                                                                       |
| `varanda-catalog-icon`             | Editor: icon badge of a catalog option or panel summary                                               | `data-has-image`                                                                    |
| `varanda-catalog-icon-image`       | Editor: Dashboard Icon or Service icon image inside that badge                                        |                                                                                     |
| `varanda-catalog-item-text`        | Editor: name and description column of a catalog option                                               |                                                                                     |
| `varanda-catalog-item-head`        | Editor: name and optional origin badge of a catalog option                                            |                                                                                     |
| `varanda-catalog-item-name`        | Editor: name of a catalog option                                                                      |                                                                                     |
| `varanda-catalog-origin`           | Editor: origin badge on an Administrator-created or imported Integration in the catalog               |                                                                                     |
| `varanda-catalog-item-description` | Editor: one-line description or figures summary of a catalog option                                   |                                                                                     |
| `varanda-deleted`                  | Editor: what was just deleted, with its Undo                                                          |                                                                                     |
| `varanda-header-preview`           | Editor: the top as the page will show it                                                              |                                                                                     |
| `varanda-header-target`            | Editor: what selects one of its parts                                                                 | `data-selected`                                                                     |
| `varanda-header-preview-hint`      | Editor: text above it, saying that a part can be selected                                             |                                                                                     |
| `varanda-city-names`               | Editor: cities found                                                                                  |                                                                                     |
| `varanda-icon-names`               | Editor: icons found in the collection                                                                 |                                                                                     |
| `varanda-sections`                 | Settings: the menu and the open section, one at a time on narrow screens                              |                                                                                     |
| `varanda-settings-group`           | Settings: semantic group of fields inside a section panel                                             |                                                                                     |
| `varanda-settings-heading`         | Settings: uppercase heading of a group inside a section panel                                         |                                                                                     |
| `varanda-settings-pair`            | Settings: symmetric two-column pair of fields or cards inside a section                               |                                                                                     |
| `varanda-settings-card`            | Settings: framed sub-card for media uploads, monitoring intervals, or backup actions                  |                                                                                     |
| `varanda-settings-card-head`       | Settings: title and scope badge row inside a Settings card                                            |                                                                                     |
| `varanda-settings-card-title`      | Settings: title of a Settings card                                                                    |                                                                                     |
| `varanda-settings-scope`           | Settings: scope pill explaining when an interval runs                                                 |                                                                                     |
| `varanda-settings-badge`           | Settings: pill beside a section title indicating immediate saving                                     |                                                                                     |
| `varanda-settings-presets`         | Settings: quick interval preset buttons inside a monitoring card                                      |                                                                                     |
| `varanda-settings-callout`         | Settings: highlighted connection-status card in Access and editing                                    |                                                                                     |
| `varanda-settings-callout-body`    | Settings: icon and text column inside that status card                                                |                                                                                     |
| `varanda-settings-notice`          | Settings: banner pointing to unsaved sections in Export and Import                                    |                                                                                     |
| `varanda-settings-empty`           | Settings: dashed empty-state box inside a section                                                     |                                                                                     |
| `varanda-settings-toolbar`         | Settings: search and category filter toolbar above ready-made Integrations                            |                                                                                     |
| `varanda-settings-filters`         | Settings: category filter buttons inside that toolbar                                                 |                                                                                     |
| `varanda-preview-bar`              | Settings: strip above the Theme form on narrow screens, or the preview beside it                      | `data-expanded`                                                                     |
| `varanda-preview-target`           | Settings: part of the preview of a Theme that a click chooses                                         | `data-surface`, `data-selected`                                                     |
| `varanda-preview-placeholder`      | Settings: preview of an image background before an image is picked                                    |                                                                                     |
| `varanda-calculated-palette`       | Settings: read-only calculated colors and text contrast ratios in the Theme editor                    |                                                                                     |
| `varanda-gradient-strip`           | Settings: the gradient of a Theme as set                                                              |                                                                                     |
| `varanda-gradient-angles`          | Settings: buttons for the common angles of a gradient                                                 |                                                                                     |
| `varanda-import-summary`           | Settings: export date and counts in the Import dialog, or name and origin in the Integration review   |                                                                                     |
| `varanda-import-warnings`          | Settings: warnings callout in the Import dialog, or security notice in the Integration review         |                                                                                     |

- `data-screen` is `page`, `editor`, `settings`, `login`, `setup` or `loading`.
- `data-part` is `brand`, `shortcuts`, `search`, `clock`, `weather` or `menu`, and `title` in place of the search in the editor and the Settings. `data-background` is `panel` or `band`, and absent without a background. `data-stays-at-top` is absent when the top scrolls with the page.
- `data-columns` is the width of a Block, from 3 to 12. `data-shown-as` is `banner` or `tile` on a Service, and `meter`, `history`, `ring` or `number` on a server and on each of its figures. A figure can have a style of its own, so what depends on the style belongs to `.varanda-figure[data-shown-as="ring"]`, not to the server.
- `data-collapsed` marks a Block while only its name is in sight. What is below the name is still in the page, but hidden.
- `data-size` on a Service is `small`, `medium`, `large` or `wide`. A Tile has none.
- `data-at` names the widths of a Banner in which something is shown: `narrow`, `roomy` and `wide`, separated by spaces. Without it, it is shown in all of them.
- `varanda-services` is a grid, and each Service has its place in it calculated for the number of columns Varanda uses. CSS that changes `grid-template-columns` there must also set `grid-area: auto` on `.varanda-service`.
- `data-layout` is `grid`, `list` or `compact`: how a server arranges its figures. In `list` they share the columns of `varanda-figures`.
- In the editor, a Block or Service has `data-selected` while its panel is open, and `data-incomplete` while it lacks a name or a valid link. `data-side` is `left` or `right`. `data-opens` marks a panel that opened when there was none, instead of going on from something else.
- `data-surface` is `header`, `group`, `service` or `server`. The part whose look is being edited has `data-selected`. The Tiles view of the preview of a Theme also uses `varanda-service`, `varanda-service-icon`, `varanda-service-name`, `varanda-service-status`, `varanda-plate` and `varanda-group-background`, so a rule for them reaches it too.
- `data-has-background` marks a Group with a background of its own, or the icon of a Service with the colored square behind it. `data-has-bare-name` marks a Group without a background behind its name.
- The look chosen in the editor for the top, a Block or a Service reaches `varanda-surface` as variables, so a rule of yours for that class, `varanda-header-part`, `varanda-server` or `varanda-service`, wins over it.
- `data-status` is `online`, `offline` or `unknown`. It is absent when the Service is not checked.
- `data-has-dot` marks a Service whose Status is shown as a dot.
- `data-kind` is `processor`, `memory`, `gpu`, `disk` or `adapter`. An `adapter` also has `data-direction`, which is `received` or `sent`. `data-is-almost-full` marks memory or a disk from the use chosen for its server, 90% at first, and is never there when the marking is off.
- `data-id` never changes, while `data-name` follows the name.
- The `html` element has `data-width`, which is `normal`, `wide` or `full`, `data-scheme`, which is `light` or `dark`, and `data-theme`: `morning`, `afternoon-light`, `afternoon-dark`, `night`, or the identifier of a Theme the Administrator created.

## Components

The same pieces make up every screen, so changing one here changes it everywhere.

| Class                         | Component                                                                    | Attributes                                    |
| ----------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------- |
| `varanda-button`              | Button, or a link that looks like one                                        | `data-variant`, `data-shape`, `aria-disabled` |
| `varanda-field`               | A label, control, help and error                                             |                                               |
| `varanda-answer-picker`       | What a value chosen in an answer will fill, above the answers of a test      |                                               |
| `varanda-integration-choices` | What an Integration shows, in the editor, each beside the value a test found |                                               |
| `varanda-integration-form`    | Window that creates or edits an Integration                                  |                                               |
| `varanda-definition-row`      | One route, extra field or figure in it                                       | `data-dragged`                                |
| `varanda-integration-tester`  | Fields in it that try the Integration, which are never saved                 |                                               |
| `varanda-integration-reading` | Live Banner preview of what a test read                                      |                                               |
| `varanda-expression-feedback` | Live formatted result or error beside an expression field                    | `data-state`                                  |
| `varanda-syntax-help`         | Collapsed JMESPath syntax reference inside the Integration editor            | `open`                                        |
| `varanda-label`               | The label                                                                    |                                               |
| `varanda-input`               | The control: text, list, color, file and so on                               | `aria-invalid`                                |
| `varanda-color`               | Picker of a color, its `#RRGGBB` text and the swatches                       |                                               |
| `varanda-color-swatches`      | The row of colors one press away                                             |                                               |
| `varanda-color-swatch`        | One of them                                                                  |                                               |
| `varanda-file`                | File picker button, preview and chosen file name                             |                                               |
| `varanda-file-name`           | Name of the chosen file                                                      |                                               |
| `varanda-help`                | Text that explains something                                                 |                                               |
| `varanda-checkbox`            | A checkbox with its label                                                    |                                               |
| `varanda-choice`              | A few options side by side, of which one is chosen                           |                                               |
| `varanda-choice-option`       | One of them                                                                  |                                               |
| `varanda-choice-mark`         | Dot on an option that differs, as a changed Surface                          |                                               |
| `varanda-surface-group`       | Fill, Border, or Corners and shadow of a Surface                             |                                               |
| `varanda-surface-actions`     | Apply, copy and Undo for the Surfaces of a Theme                             |                                               |
| `varanda-disclosure`          | Fields that stay closed until they are needed                                | `open`                                        |
| `varanda-disclosure-label`    | What opens them                                                              |                                               |
| `varanda-disclosure-content`  | The fields                                                                   |                                               |
| `varanda-disclosure-mark`     | Dot on a closed one that has something set inside                            |                                               |
| `varanda-tree`                | Nested items to choose from, as the fields of an answer                      |                                               |
| `varanda-tree-item`           | One of them, with what is below it                                           | `aria-expanded`                               |
| `varanda-tree-row`            | Its own line                                                                 |                                               |
| `varanda-tree-toggle`         | Arrow that opens and closes it                                               |                                               |
| `varanda-tree-name`           | Name, value and mark, together                                               |                                               |
| `varanda-tree-label`          | The name                                                                     |                                               |
| `varanda-tree-value`          | The value                                                                    |                                               |
| `varanda-tree-mark`           | What else is known of it, as the array that is the list                      |                                               |
| `varanda-panel`               | Surface around related things                                                | `hidden`, `data-wide`                         |
| `varanda-panel-head`          | Header row of a panel with title, description and optional badge             |                                               |
| `varanda-panel-description`   | Subtitle beneath a panel title                                               |                                               |
| `varanda-plate`               | Small surface behind a short text, as a Group's name                         |                                               |
| `varanda-bar`                 | Strip at the top, with the search or a screen's title                        |                                               |
| `varanda-bar-note`            | Status and secondary action inside that strip                                | `data-empty`                                  |
| `varanda-bar-tools`           | Tools inside that strip, such as in the editor                               |                                               |
| `varanda-side-menu`           | Sections of the Settings: a list, or a menu beside them                      |                                               |
| `varanda-side-menu-group`     | One titled group of links in the side menu                                   |                                               |
| `varanda-side-menu-heading`   | Group heading inside the side menu                                           |                                               |
| `varanda-side-menu-icon`      | Leading icon of a side menu link                                             |                                               |
| `varanda-side-menu-label`     | Text label of a side menu link                                               |                                               |
| `varanda-side-menu-arrow`     | Narrow-screen trailing arrow of a side menu link                             |                                               |
| `varanda-side-menu-mark`      | Dot on a section with unsaved changes                                        |                                               |
| `varanda-tabs`                | Parts of a form, of which one is shown                                       |                                               |
| `varanda-tab-list`            | The row of their names                                                       |                                               |
| `varanda-tab`                 | One of the names                                                             | `aria-selected`                               |
| `varanda-tab-panel`           | One of the parts                                                             | `hidden`                                      |
| `varanda-title`               | Title of a screen, panel or form                                             | `data-size`                                   |
| `varanda-columns`             | Things side by side, in fewer columns in narrow places                       | `data-count`                                  |
| `varanda-actions`             | Buttons side by side                                                         |                                               |
| `varanda-list`                | List of named things                                                         |                                               |
| `varanda-list-row`            | One of them                                                                  | `data-one-line`                               |
| `varanda-list-name`           | Its name                                                                     |                                               |
| `varanda-dialog`              | Window above the screen                                                      | `data-size`                                   |
| `varanda-dialog-heading`      | Title of a dialog, with its tools beside it                                  |                                               |
| `varanda-dialog-tools`        | Actions on the whole dialog, such as Undo and Redo                           |                                               |
| `varanda-dialog-body`         | Scrollable content of a dialog with a footer                                 |                                               |
| `varanda-dialog-footer`       | Actions kept at the bottom of a dialog                                       |                                               |
| `varanda-icon`                | Line drawing in a button                                                     |                                               |
| `varanda-error`               | Error message                                                                |                                               |
| `varanda-loading`             | What appears while waiting, after a moment                                   |                                               |

- `data-variant` is `primary`, `secondary`, `danger`, `subtle-danger`, for a deletion that can be undone, or `quiet`. `data-shape` is `normal`, `square` or `round`.
- `data-size` is `small`, `large` or `wide` on a dialog, and `small` or `normal` on a title.
- `data-empty` marks a `varanda-bar-note` that has nothing to show yet.
- `hidden` is on a tab panel, or a section of the Settings, that is not the open one. It is also on the menu of the Settings while a section stands in its place. The link to the open section has `aria-current="page"`.
- `aria-disabled` is `true` on a button whose action is running, and absent otherwise. It looks disabled while keeping keyboard focus.
- `aria-invalid` is `true` on a control whose value is wrong, and absent otherwise.

```css
/* Square corners and tighter panels, everywhere */
:root {
  --varanda-panel-radius: 0;
  --varanda-control-radius: 0;
  --varanda-gap: 0.75rem;
}

/* Main actions in capitals */
.varanda-button[data-variant="primary"] {
  text-transform: uppercase;
}
```

## Stability guarantee

These variables, classes and attributes stay compatible across minor and patch updates, so custom stylesheets and scripts keep working when you update Varanda. Only a new major release may rename or remove a listed name.
