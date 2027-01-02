# Interface components

Every screen is made of the same pieces, so that the look stays consistent and one change reaches all of them. Use what exists before writing markup, and add to it when a second place needs the same thing.

## Where things live

| Folder                                      | Holds                                                                          | May import                |
| ------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------- |
| `apps/web/src/components`                   | Generic pieces: buttons, fields, panels, dialogs. They know nothing of Varanda | Only each other           |
| `apps/web/src/shell`                        | What every screen shares: frame, menu, bars, confirmations, error messages     | `components`, data, texts |
| `entry`, `page`, `settings`, `integrations` | The screens and feature panels                                                 | `components`, `shell`     |

`components`, `shell` and `entry` each have an `index.ts`, which is the only way in: `import { Button } from "../components/index.ts"`. The files behind it can then be split, joined or renamed without touching a screen. Biome refuses other imports, and refuses a component that reaches outside its folder.

## Choosing a component

| Need                                        | Use                                                                                                                                                                                           |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An action                                   | `Button`. One `primary` per screen or dialog, `danger` to confirm what cannot be undone, `isBusy` while its action runs so keyboard focus stays on it                                         |
| A way to another screen                     | `LinkButton`                                                                                                                                                                                  |
| A form control                              | `InputField`, `SelectField`, `TextAreaField`, `CheckboxField`, `FileField`                                                                                                                    |
| A color                                     | `ColorField`: picker, hex text and swatches. For a color of a Theme, `ThemeColorField` in `surface`                                                                                           |
| An action that starts by choosing a file    | `FileButton`, for a file that is used at once. `FileField` when it is the value of a form                                                                                                     |
| A label around any other control            | `Field`, which hands the control the attributes that connect them                                                                                                                             |
| A surface around related things             | `Panel`, with a `title` when it is a section                                                                                                                                                  |
| Parts of a screen, one at a time            | `SideMenu`, with an address for each part. A `mark` sets a link apart, also when read. See [Parts of a screen](#parts-of-a-screen)                                                            |
| A short text that stands on the wallpaper   | `Plate`                                                                                                                                                                                       |
| Fields side by side                         | `Columns`, inside a container. See [Columns](#columns)                                                                                                                                        |
| Buttons side by side                        | `Actions`, with the main one last                                                                                                                                                             |
| Named things with actions for each          | `ItemList` and `ItemRow`, with `keepsOneLine` when the row has a single small button                                                                                                          |
| A short list ordered by dragging            | `useReorder`: handle and arrow keys. Add buttons too, with `moveWithButton`, which keeps the focus                                                                                            |
| Buttons that move what the editor shows     | `MoveButtons` in `page`: words in a panel, icons with a `name` in a list                                                                                                                      |
| A window                                    | `Dialog` (`footer` and `tools` stay in sight, `onDismiss` guards Escape); `ConfirmDialog` before a loss, with `children` when the title cannot say what will be lost                          |
| A draft that can be undone                  | `useHistory` in `use-history.ts`, with `HistoryButtons` and `settlingWith` on the form. Mark a box outside the draft with `ownUndo`                                                           |
| Several of the same thing, each with fields | `DefinitionRows` in `integrations`: adds, removes and keeps the focus, up to a limit                                                                                                          |
| A deletion                                  | `DeleteButton`, which asks first                                                                                                                                                              |
| A deletion that can be undone               | A `subtle-danger` `Button` that does not ask, followed by a way back, as `DeletedStatus` in `page`                                                                                            |
| Parts of a long form, one at a time         | `Tabs`. All stay on the page, so nothing typed is lost. `openId` lets something else open one                                                                                                 |
| One of a few options, all in sight          | `ChoiceField`. With more than four, `SelectField`, unless each has a `picture` to choose by: two rows are then in sight, and the others scroll. A `mark` sets an option apart, also when read |
| A list of networks                          | `NetworkList` in `settings`, with a field that adds only what the server accepts                                                                                                              |
| Nested things to choose from                | `Tree`: one stop for Tab, arrow keys, Home and End. See [Tree](#tree)                                                                                                                         |
| Fields most people never need               | `Disclosure`, closed at first. A `mark` says that something is set inside, also when read                                                                                                     |
| Whether a Block can be collapsed            | `CollapsibleField` in `page`, for the fields of both kinds                                                                                                                                    |
| Fields for a Surface                        | `SurfaceFields` in `surface`, for the editor and the Theme form                                                                                                                               |
| A name or an address in the editor          | `NameField` and `AddressField` in `page`, which say what is missing                                                                                                                           |
| Fields for what is selected on the Page     | `EditorPanel` in `page`, which leaves the Page in sight                                                                                                                                       |
| A whole screen                              | `Screen` with a `Bar` or `TitleBar`, or `EntryScreen` before login                                                                                                                            |

## Rules for a component

- It accepts every attribute of the element it renders, `className` and `ref` included, and passes them on.
- Its look is one block in `components.css` or `shell.css`, under a class that starts with `varanda-`. Variants are `data-` attributes, never more classes. The class and its attributes are public, so list them in [Customization](../wiki/customization.md).
- Sizes, corners and colors that repeat come from the variables. A Tailwind class given by a screen wins over the component, so use one for what belongs to that place alone, such as a margin.
- A duration is always `--varanda-motion-quick`, `--varanda-motion-normal` or `--varanda-motion-slow`, which are zero for whoever wants less motion. Animate `opacity`, `translate` and colors only, as the others make the browser lay out the page again at each step. What reacts to the pointer goes inside `@media (hover: hover)`. See [Motion](architecture.md#motion). What CSS cannot do alone, as `SlidingBlocks` in `page`, takes its time from `motionTime`.
- Text comes from outside as properties. Only `shell` reads the translations.

## Columns

`Columns` follows the width of the nearest container around it, not of the window, because a menu can take part of the window. Declare one with `@container` on the element that has that width: without it, everything stays in one column.

| Width of the container | `count={2}` | `count={3}` | `count={4}` |
| ---------------------- | ----------- | ----------- | ----------- |
| Below 35rem            | One         | One         | One         |
| From 35rem             | Two         | Two         | Two         |
| From 48rem             | Two         | Two         | Three       |
| From 57rem             | Two         | Three       | Four        |

The Settings declare theirs on the column beside the menu, which holds every section. Anything else that changes with the width of a section asks the same container, as `NetworkList` does to put its button below the field or beside it. Four in a line start at 57rem because a card of a Theme needs 12.5rem for its four buttons. On a laptop 1280 pixels wide the room kept for the menu button leaves less than that, so three stand in a line there.

A layout that follows the window keeps Tailwind classes of its own, such as the preview beside the fields of the Theme dialog, whose width comes from the window.

## Dialog sizes and focus

`Dialog` is `small` unless told otherwise, and `large` for long text, as custom code. `wide` is for an editor with a preview beside its fields. It also keeps the same height, so that changing tabs moves neither the tabs nor the buttons.

A child's `useEffect` runs before `Dialog` calls `showModal()`, so a control inside a dialog that focuses itself on mount loses focus when the dialog opens. Focus the initial control from an effect of the component that renders the `Dialog`.

## Field errors

`Field`, `InputField`, `SelectField`, `TextAreaField` and `FileField` take an optional `error`, a text saying what is wrong with the value. It appears under the control, is read aloud as it appears, sets `aria-invalid`, which gives the control the error color, and joins the help in `aria-describedby`. It also makes the control invalid to its form, so the form does not submit and the browser leads to the control. Leave its submit button clickable. Inside `Tabs`, the tab that holds the control opens first, and in the Settings the section, because the browser cannot lead to a hidden one; this needs the browser's own validation, so not a form with `noValidate`. Put an error on the field that holds the value, not at the end of its panel, and say what is expected.

In the editor, use `NameField` and `AddressField` from `page/checked-fields.tsx`, which know what the server accepts. They show their error once the field was left or `EditorPanel` complains, and only after a press ends: an error pushes what is below it, and a button that moves while pressed is not clicked. The panel has `noValidate`, so another kind of field that can be wrong needs an `error` of its own.

`CheckedInput` and `CheckedTextArea` in `integrations` do the same in a form that the browser validates, as inside `Tabs`: the `problem` keeps the form from being sent from the start, and is shown once the field was left or the form was tried. Live expression evaluation feedback (`ExpressionFeedback`) renders outside `Field`'s `error` prop so that `setCustomValidity` does not block saving a definition tested against incomplete or offline example answers.

A field that adds to a list shows its error only after an attempt to add or to save, as `NetworkList` does. It still gives the message to `setCustomValidity` from the start, so that text left in it is not saved in silence.

When one message is about several fields, as two Theme changes at the same time, show a single `ErrorText` with an `id` and give each of those controls `aria-invalid` and `aria-describedby`, and the message to `setCustomValidity`. The fields keep what a screen adds to them.

An action that saves several sections, one request after the other, passes `unsaved` to `ErrorMessage`, or to `Screen` for an error at the top. The message then names the sections that failed and those still to be saved. When an action did part of its work before failing, and that part has no section, `done` tells it before the error.

## Tree

`Tree` takes `nodes`, each with a `label`, an optional `value` and `mark`, and `children` as a function, asked only once the branch is open, so that a large answer costs little. The first node starts open. Only one item is in the order of Tab; the arrow keys, Home and End move, open and close, as in any tree. Click, Enter and Space call the `onActivate` of a node, and open or close one that has none. A branch with `onActivate` is opened by the arrow keys and by its arrow. It knows nothing of what it shows: `AnswerTree` in `integrations` builds the nodes from a JSON answer.

## Parts of a screen

`SideMenu` only links to the parts and says which is open. Below 64rem each link has an arrow, because there the menu is a list that gives its place to the part chosen. The Settings, its one user, show how to do the rest:

- Every part stays on the page, the others with `hidden`, so that they keep what was typed and take part in the validation of the form.
- The address says which part is open, and `useOpenSection` in `settings` changes it. It also tells which layout is in use, with the same width as the styles, and what each move does to the history.
- On narrow screens, `TitleBar` takes the name of the part as its `title`, and `parent`, which leads its arrow to the list instead of the Page. The title of the `Panel` is then only read aloud. Its `show` has the part in sight before it returns (`flushSync`), which leading the focus into it needs.
- `LeaveGuard` takes `staysAt`, the addresses of the same screen, or it would ask at each move between parts. Going back to one of them while a dialog is open closes the dialog instead.
- `Panel` takes `titleId` when the screen leads the focus to its title.
- A part is never hidden while a dialog is open. The dialog would vanish with it and still keep the rest of the screen from being used.

## The frame and 200% text zoom

`Screen` gives the Page, the editor and the Settings the same frame, with everything at the top as tall as `--varanda-bar-height`. Its `top` is one of two things: `parts`, which the Page passes and which go where the Administrator put them, or a `bar`, which always stands after the name, so that Save never moves. Both take the look of the Header. On a phone, a screen with a `bar` lets the name scroll away while the bar stays at the top, and `TitleBar` moves its `note` or `tools` to a strip below the title and main action on narrow screens so that long titles and actions stay whole. A title with a `note` may take two lines there, which fit in the height of the bar. `e2e/layout.spec.ts` compares the positions between screens, on a computer and on a phone, with real scrollbars.

A new part of the Header needs its kind in `headerPartKinds`, its content in `page-screen.tsx` and `header-preview.tsx`, its name in both languages, and a migration that adds it to the saved Header, which must list every part.

`Screen` also places the menu button. `--varanda-menu-room` is the space kept for it: beside the content from 79rem, taken from the content only when the window leaves none, and a strip at the bottom below that, so that it never costs the 12 columns of the Page. Anything fixed to the bottom of the window must leave it free, as the panel of the editor and "Deleted" do.

- Its greatest width is `--varanda-width`, which follows the page width chosen in the editor. A layout inside it must therefore ask how wide its container is (`@container`), not the window.
- **`@media` and `@container` disagree at 200% text zoom**: when font size is scaled on `html`, `rem` in `@media` stays at the browser's initial size, whereas `rem` in `@container` follows `html`. At `640px` and `200%`, `@media (width >= 40rem)` still matches the wide layout. Use a container query for anything that depends on room for text.
- **Paired `33rem` / `38rem` header threshold in `shell.css`**: `.varanda-header-inner` is the container `varanda-header`; below `33rem` (which leaves room for a visible scrollbar at `640px` and `100%` text), `TitleBar` drops to a line below the name. Because the sticky `.varanda-header` cannot query a container inside itself, its `top` compares `100vw` against `38rem` (`33rem` plus `2.5rem` of side padding on each side). Change the threshold and that padding together, and test scroll behavior by stretching `.varanda-screen` rather than `body`.
- The window is what scrolls, on every screen. Browsers paint only a color behind its scrollbar, which cuts the wallpaper, so no room is reserved for it on a screen that does not scroll. Header, content, wallpaper and menu button measure the whole window (`100vw`) instead, and a scrollbar only takes from the space at the side. Otherwise a long screen would stand further left than a short one.
- While the top stays in sight, `varanda-header-backdrop` draws the wallpaper again behind it, so the content fades away there instead of meeting a band.
- Nothing announces a wait that is over at once: `LoadingText` appears only after a moment.
