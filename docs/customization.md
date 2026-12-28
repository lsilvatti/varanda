# Customization

Varanda's look can be changed without changing its code. The names on this page are a public interface: they stay the same between versions, so that what people build on them keeps working. Anything not listed here, such as the other classes in the HTML, can change at any time.

Planned: fields in the Settings for custom CSS and custom JavaScript. Until then, a Theme is the way to change the look, and these names prepare for the rest.

## How the CSS is organized

- Everything Varanda ships is inside cascade layers. CSS outside a layer wins over it, so custom rules need no `!important`.
- Colors, font and wallpaper are variables. Setting one on `:root` changes the whole page, and setting it on an element changes only what is inside.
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

## Variables

| Variable                   | Controls                                                           |
| -------------------------- | ------------------------------------------------------------------ |
| `--varanda-background`     | Color behind everything                                            |
| `--varanda-wallpaper`      | What covers that color, written like the CSS `background` property |
| `--varanda-wallpaper-blur` | Blur of the wallpaper, in `px`                                     |
| `--varanda-primary`        | Main actions                                                       |
| `--varanda-on-primary`     | Text on the primary color                                          |
| `--varanda-accent`         | Initials of Services, and the menu item under the pointer          |
| `--varanda-on-accent`      | Text on the accent color                                           |
| `--varanda-panel`          | Panels, Services and most buttons                                  |
| `--varanda-field`          | Inside of form fields                                              |
| `--varanda-ink`            | Text                                                               |
| `--varanda-muted`          | Less important text                                                |
| `--varanda-line`           | Dividing lines                                                     |
| `--varanda-control`        | Borders of fields and buttons                                      |
| `--varanda-error`          | Error messages                                                     |
| `--varanda-offline`        | Services that are offline, and the button that confirms a deletion |
| `--varanda-on-offline`     | Text on the offline color                                          |
| `--varanda-font`           | Font of the whole page                                             |

The Theme sets all of them except the offline colors and the font, which are the same in every Theme.

## Parts

| Class                    | Part                                        | Attributes                            |
| ------------------------ | ------------------------------------------- | ------------------------------------- |
| `varanda-screen`         | A whole screen                              | `data-screen`                         |
| `varanda-header`         | Top of the page                             |                                       |
| `varanda-brand`          | Icon and name                               |                                       |
| `varanda-brand-icon`     | Icon                                        |                                       |
| `varanda-brand-name`     | Name                                        |                                       |
| `varanda-search`         | Search                                      |                                       |
| `varanda-menu-button`    | Button that opens the menu                  |                                       |
| `varanda-menu`           | Menu                                        |                                       |
| `varanda-content`        | Everything below the top                    |                                       |
| `varanda-groups`         | All the Groups                              |                                       |
| `varanda-group`          | One Group                                   | `data-id`, `data-name`                |
| `varanda-group-name`     | Name of the Group                           |                                       |
| `varanda-service`        | One Service                                 | `data-id`, `data-name`, `data-status` |
| `varanda-service-icon`   | Icon of the Service                         |                                       |
| `varanda-service-name`   | Name of the Service, which is also its link |                                       |
| `varanda-service-status` | Text of its Status                          |                                       |
| `varanda-panel`          | Panel around a form                         |                                       |
| `varanda-dialog`         | Window that asks for a confirmation         |                                       |

- `data-screen` is `page`, `editor`, `settings`, `login`, `setup` or `loading`.
- `data-status` is `online`, `offline` or `unknown`. It is absent when the Service is not checked.
- `data-id` never changes, while `data-name` follows the name.
- The `html` element has `data-scheme`, which is `light` or `dark`, and `data-theme`: `morning`, `afternoon-light`, `afternoon-dark`, `night`, or the identifier of a Theme the Administrator created.

## Changing these names

Renaming or removing one breaks what people have built, so it needs a new major version. Adding one is always fine. `apps/web/src/theme/customization.test.ts` fails when the tables above and the code disagree.
