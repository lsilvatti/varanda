# UX & Accessibility Audit — Varanda Blocks & Page Editor (`/` Edit Mode)

- **Application:** Varanda
- **Scope:** Page Editor (`EditorScreen`, `PageEditor`, `EditorPanel`), Block management (`AddBlock`, `GroupBlock`, `GroupFields`, `ServiceItem`, `ServiceFields`, `ServerBlock`, `ServerFields`), layout/drag/resize controls (`Grip`, `WidthHandle`, `WidthSlider`, `PageFields`), Header editor (`HeaderPreview`, `HeaderFields`, `HeaderPartFields`, `WeatherFields`, `ShortcutFields`), Icon picker (`IconField`), empty-page onboarding (`Invitation`), and Block rendering on the Page (`PageView`).
- **Date:** 2026-12-29
- **Companion report:** `ux-audit-settings.md` (Settings `/settings` audit)
- **Methodology:**
  1. Static codebase review of `apps/web/src/page/*`, `apps/web/src/servers/*`, `apps/web/src/icons/*`, `apps/web/src/weather/*`, `apps/web/src/surface/*`, `apps/web/src/locales/{en,pt}.json`, and `packages/contract/src/index.ts`.
  2. Live browser inspection in Chromium (Playwright) against an isolated backend covering Empty state, Populated Page view, Editor overview, every `EditorPanel` variant (`Group`, `Service`, `Server`, `Header`, `HeaderPart/Weather`, `Page width`), `AddBlock`, Incomplete-save validation, Desktop (`1440×900`), Tablet (`768×900`), Mobile (`375×812`), Reflow (`320×568`), ARIA tree snapshots, and computed contrast/touch-target/overlap measurements.

---

## 1. Summary

Varanda's live in-place Page Editor is well conceived: direct manipulation on the real Page layout, 12-column grid guides, immediate live preview of Surface styling, and draft-based Undo/Redo make building a homelab page intuitive on desktop. However, live browser and code inspection uncovered **24 concrete UX, visual, accessibility, and microcopy issues**, including **1 Catastrophe (Severity 4)** and **8 Major (Severity 3)** findings. On `320px` viewports, the editor toolbar right-aligns non-shrinking controls and **clips the `Undo` button completely off the left edge of the screen** (`F1`). On mobile Tiles (`375px` and `320px`), the 6-dot drag grip visibly overlaps the top-right corner of the Service icon square (`F2`). Inside long `EditorPanel` forms (especially Servers and Services), the panel header and `×` Close button scroll out of sight (`F3`), while the floating panel blocks clicks to opposite-side Blocks and cannot be dismissed by clicking outside (`F4`). From a WCAG 2.2 AA perspective, reordering Blocks, Services, and Header parts has **no single-pointer non-drag alternative** (SC 2.5.7 violation, `F17`), keyboard reorders emit no `aria-live` status announcements (SC 4.1.3, `F18`), native HTML `pattern` validation surfaces cryptic OS-language `"Please match the requested format."` tooltips (`F7`), and global `Ctrl+Z` hijacks text undo inside local Icon/City search boxes (`F21`).

---

## 2. Top 10 Actions (Ranked by Impact × Frequency × Severity)

1. **Fix `320px` editor toolbar overflow clipping `Undo` off-screen** (`F1`, `F9`) — Prevent controls from clipping on narrow screens, add tooltips to icon-only toolbar buttons on `< 1024px`, and keep `Page width` reachable on mobile.
2. **Add single-pointer Move Earlier / Move Later controls & `aria-live` announcements for Blocks, Services, and Header parts** (`F17`, `F18`) — Resolves WCAG 2.2 SC 2.5.7 (Dragging Movements) and SC 4.1.3 (Status Messages) across the entire editor.
3. **Replace native `form.reportValidity()` with localized inline field errors** (`F7`, `F13`) — Eliminates cryptic OS-language `"Please match the requested format."` bubbles, provides actionable fix instructions (`http://` / `https://`), and explains why `"Test the connection"` is disabled.
4. **Keep `EditorPanel` header sticky & allow click-outside / side-flip dismissal** (`F3`, `F4`, `F19`) — Prevents the edited Block's title and `×` Close button from scrolling away, fixes obscured opposite-side Blocks, and restores visible `:focus-visible` outlines.
5. **Fix Tile drag grip overlapping Tile icon square on mobile** (`F2`, `F22`) — Separates the drag grip from the Service icon in edit mode and improves mobile touch ergonomics.
6. **Stop global `Ctrl+Z` from hijacking local search inputs & add Undo toast on delete** (`F21`, `F11`) — Prevents `Ctrl+Z` in Icon/City search from silently undoing Block edits, and confirms immediate deletions with a `"Deleted <Name> — Undo"` status toast.
7. **Hide irrelevant dependent fields in `ServiceFields` & clarify `GroupFields` background choices** (`F10`, `F12`) — Hide `Check Address` and `Accept an invalid certificate` when `"Show whether it is online"` is unchecked, and turn the coupled Group background checkboxes into an explicit 3-way `ChoiceField`.
8. **Clarify Block `Width` behavior on mobile & improve `WidthSlider` legibility** (`F8`, `F5`) — Explain on narrow viewports that column width applies on wider screens, and enlarge cramped `12px` fraction marks (`2/3` / `3/4`).
9. **Fix `document.title` (SC 2.4.2), heading hierarchy, and `IconField` file-input localization** (`F20`, `F6`, `F15`) — Set `"Editing the page — <Name>"`, resolve duplicate flat `h2` headings, and replace the raw `<input type="file">` in `IconField`.
10. **Improve empty-page onboarding, editor help placement, and Portuguese/English microcopy** (`F14`, `F16`, `F24`) — Mention Servers in the empty state, fix the Portuguese `"Ícone"` collision (`Tile` vs `Icon`), fix `"o Varanda"` → `"a Varanda"`, and rename `"Look of Weather"` → `"Edit Weather"`.

---

## 3. Scorecard

| Dimension | Score (1–5) | Justification |
| --- | :---: | --- |
| **Visual Design** | **3 / 5** | Clean cobogó framing, clear dashed edit boundaries, and solid light/dark contrast, offset by `Undo` clipping off-screen at `320px`, Tile grip overlapping Tile icons on mobile, scrolling-away panel headers, and occluded opposite-side Blocks. |
| **Usability** | **3 / 5** | Live in-place editing and instant preview are strong; hampered by cryptic native validation bubbles, global `Ctrl+Z` colliding with search inputs, silent deletions without Undo toast, non-responsive mobile Width slider, and hidden `Page width` on phones. |
| **Accessibility (WCAG 2.2 AA)** | **2.5 / 5** | Good landmark naming and contrast, but fails SC 1.4.10 (`Undo` clipped at `320px`), SC 2.5.7 (no single-pointer reorder for Blocks, Services, or Header parts), SC 2.4.2 (generic page title), SC 2.4.7 (panel `:focus` outline removed), and SC 4.1.3 (silent keyboard reorders). |
| **Microcopy / UX Writing** | **3.5 / 5** | Helpful, concise, jargon-light tone overall; weakened by Portuguese `"Ícone"` collision (`Tile` vs `Icon`), `o`/`a Varanda` gender mismatch, `Buscar`/`Pesquisar` mix, `"Look of <Part>"` misnaming functional editors, and desktop-only help text on mobile. |

---

## 4. Findings

### Visual Design

#### F1 — `Undo` button is completely clipped off the left edge of the editor toolbar at `320px`
- **Screen/route:** `/` (Edit mode — `EditorScreen`)
- **Source:** both
- **Evidence:** Live capture at `320×568` (`en`): only `Redo`, `Header`, `Cancel`, and `Save` are visible inside `.varanda-bar`; `Undo` is pushed completely outside the left edge of the bar (`barClientWidth: 273px`, while 5 non-shrinking items + gaps require `~322px`, right-aligned via `justify-end`). In Portuguese (`"Cancelar"` + `"Salvar"`), the overflow is even worse.
- **Location:** `apps/web/src/page/editor-screen.tsx:86-127`, `apps/web/src/shell/title-bar.tsx:20`, `apps/web/src/components/components.css:171-179`
- **What:** Because `<Bar className="justify-end">` uses fixed-height single-row flexbox with `flex: none` buttons, overflowing children spill leftward out of sight at `320px`, making `Undo` unreachable.
- **Why:** **WCAG 2.2 SC 1.4.10 (Reflow — Level AA)** (loss of functionality at 320 CSS px) and **Nielsen H3** (User control and freedom — Undo lost on small phones).
- **Fix:** On `< 40rem`, reduce toolbar gap/padding (`gap-1`, tighter `px-2.5` on `Cancel`/`Save`) or allow `.varanda-bar` in editor mode to wrap into a compact 2-row utility/action layout (or put `Header` and `Page width` in a compact menu) so all 5+ buttons remain visible and clickable at `320px` in both English and Portuguese.
- **Severity:** 4 | **Effort:** M | **Confidence:** Certain

#### F2 — Tile drag handle (`:::`) overlaps the Tile icon square on mobile and narrow columns
- **Screen/route:** `/` (Edit mode — `PageEditor` → `ServiceItem` with `shownAs="tile"`)
- **Source:** both
- **Evidence:** Live captures at `375×812` and `320×568`: the 6-dot `varanda-grip` on `Radarr` and `Sonarr` sits directly over the top-right corner of the blue `R` / `S` icon square; measured grip size is `28×32px` right on top of the Tile click area.
- **Location:** `apps/web/src/page/page.css:768-788`, `apps/web/src/page/page-editor.tsx:136-150`
- **What:** `[data-shown-as="tile"] .varanda-grip` positions the grip at `top: 0; right: 0` with `width: 1.75rem; min-height: 2rem`, colliding directly with the centered `2.75rem` icon inside narrow 4-per-row mobile tiles.
- **Why:** Visual collision/legibility and touch-target separation (accidental taps between moving a Tile and editing it).
- **Fix:** When `[data-screen="editor"]` is active on a Tile, add top clearance (e.g., `padding-top: 2rem` or a dedicated mini grip strip above the icon) so the drag handle never overlaps the icon square.
- **Severity:** 3 | **Effort:** S | **Confidence:** Certain

#### F3 — `EditorPanel` header (item title + `×` Close button) scrolls out of sight inside long forms
- **Screen/route:** `/` (Edit mode — `EditorPanel` on Server, Service, Group, and Header panels)
- **Source:** both
- **Evidence:** Live capture of `ServerFields` (`Proxmox Main` with `Glances password` and `What to show` expanded): scrolling down scrolls both `<h2>Proxmox Main</h2>` and the `×` Close button completely off the top of the panel. Same occurs on mobile's `50dvh` (`406px`) bottom sheet.
- **Location:** `apps/web/src/page/editor-panel.tsx:76-89`, `apps/web/src/page/page.css:700-725`
- **What:** `.varanda-editor-panel` scrolls as a single container (`overflow-y: auto`), so its header row does not remain anchored.
- **Why:** **Nielsen H1** (Visibility of system status — user loses context of which Block/Service is being edited) and **Nielsen H3** (User control — Close button disappears while scrolled).
- **Fix:** Structure `.varanda-editor-panel` with a sticky/fixed header (`sticky top-0 z-10 bg-panel pb-3 border-b border-line`) and scrollable body so the item title and Close button always stay visible.
- **Severity:** 3 | **Effort:** S | **Confidence:** Certain

#### F4 — Floating `EditorPanel` obscures opposite-side Blocks and `#editor-help`, and cannot be dismissed by clicking outside
- **Screen/route:** `/` (Edit mode — `EditorPanel` on desktop & tablet)
- **Source:** both
- **Evidence:** Live captures of `GroupFields` (`Media`), `ServiceFields` (`Jellyfin`), `ServerFields` (`Proxmox Main`), and `HeaderFields` (`768px` tablet); measured `groupPanelOverlap`: `Proxmox Main` has `overlaps: true` while `Media` is open; clicking `Edit Proxmox Main` while `Jellyfin` is open is physically blocked by `<form class="varanda-editor-panel">` intercepting pointer events; `#editor-help` Plate at the bottom is cut off mid-sentence behind the panel.
- **Location:** `apps/web/src/page/editor-panel.tsx:34-42, 61-75`, `apps/web/src/page/page.css:700-725`
- **What:** On 3-column desktop rows (or 2-column tablet rows), opening the floating panel on the opposite side completely covers the rightmost (or leftmost) Block's edit controls. Clicking empty canvas does not close the panel, forcing users to find `×` or press `Escape` before selecting a covered Block.
- **Why:** **Nielsen H3** (User control and freedom) and visual occlusion.
- **Fix:** Allow clicking on empty canvas space (outside `.varanda-editor-panel` and interactive controls) to dismiss the panel, and/or add a small `Move panel left/right` toggle icon next to `×` in the panel header.
- **Severity:** 3 | **Effort:** M | **Confidence:** Certain

#### F5 — `WidthSlider` fraction labels (`1/4`..`1/1`) use `12px` text and crowd `2/3` next to `3/4`
- **Screen/route:** `/` (Edit mode — `GroupFields` and `ServerFields` → `WidthSlider`)
- **Source:** both
- **Evidence:** Live captures of `GroupFields`, `ServerFields`, and mobile `375px` panel: `2/3` and `3/4` sit ~30px apart in `text-xs` (`12px`) muted text.
- **Location:** `apps/web/src/page/width-slider.tsx:22-32`
- **What:** Six fraction labels are positioned proportionally across a `~296px`-wide range input, crowding columns 8 (`2/3`) and 9 (`3/4`) at `12px` font size.
- **Why:** Typography legibility (`12px` below comfortable label scale) and visual spacing.
- **Fix:** Display the active value inline in the label (`"Width: A third of the page (4/12)"`), raise tick text to `0.8125rem`–`0.875rem`, or offer clickable preset chips (`1/4`, `1/3`, `1/2`, `2/3`, `3/4`, `Full`) alongside fine-tuning.
- **Severity:** 1 | **Effort:** S | **Confidence:** Certain

#### F6 — Flat `h2` heading hierarchy duplicates the selected Block's name as a second `h2`
- **Screen/route:** `/` (Edit mode — `EditorScreen`)
- **Source:** both
- **Evidence:** Computed headings when editing `Media`: `H1 "Varanda"`, `H2 "Editing the page"` (`sr-only` on `< 1024px`), `H2 "Media"`, `H2 "Network"`, `H2 "Proxmox Main"`, and `H2 "Media"` (inside `EditorPanel`).
- **Location:** `apps/web/src/page/page-editor.tsx:76`, `apps/web/src/page/editor-panel.tsx:78`, `apps/web/src/shell/title-bar.tsx:26`
- **What:** Screen title, every Block, and the open `EditorPanel` all use `<h2>`, creating flat siblings and duplicate `"Media"` `h2` headings in the document outline.
- **Why:** Semantic outline clarity (**WCAG 1.3.1 / 2.4.6**) and visual hierarchy.
- **Fix:** Use `<h3>` for Blocks inside `EditorScreen` (nested under `<h2>Editing the page</h2>`) and label `EditorPanel`'s heading clearly (e.g., `"Edit Media"` or inside an `<aside aria-label="Inspector: Media">`).
- **Severity:** 1 | **Effort:** S | **Confidence:** Certain

---

### Usability

#### F7 — Native `form.reportValidity()` displays cryptic `"Please match the requested format."` in the browser's OS language
- **Screen/route:** `/` (Edit mode — saving with incomplete/invalid `Group`, `Service`, or `Server`)
- **Source:** both
- **Evidence:** Live capture of clicking `Save` with an empty `New Group` shows a native browser bubble (`"Please fill out this field."`); code in `apps/web/src/page/editor-panel.tsx:57-59`, `apps/web/src/page/editor-fields.tsx:55, 121, 130, 167`, `apps/web/src/servers/server-fields.tsx:51, 61`, and `apps/web/src/page/patterns.ts:1-3`.
- **What:** `ServiceFields` and `ServerFields` validate URLs via HTML `pattern="https?://.+"` and names via `pattern=".*\\S.*"` without a `title` or custom inline error. Typing `"jellyfin.local"` or spaces and clicking `Save` triggers the browser's opaque `"Please match the requested format."` tooltip — always in the OS/browser language rather than Varanda's chosen language — and it disappears on the next click.
- **Why:** **Nielsen H9** (Error recovery: tell users what failed and how to fix it), **Nielsen H2** (language consistency), **WCAG 2.2 SC 3.3.1 & SC 3.3.3**.
- **Fix:** Render persistent, localized inline `<ErrorText>` messages beneath invalid fields (using the upgraded `Field` `error` prop from `ux-audit-settings.md` `A1`), e.g., `"Enter a link starting with http:// or https://."` and `"Enter a name."`, with `noValidate` on `EditorPanel`'s `<form>` so custom accessible errors replace browser bubbles.
- **Severity:** 3 | **Effort:** M | **Confidence:** Certain

#### F8 — `Page width` is hidden on mobile (`max-sm:hidden`), while Block `Width` slider is shown on mobile with zero visible effect or explanation
- **Screen/route:** `/` (Edit mode — mobile `< 640px` and medium `< 1104px`)
- **Source:** both
- **Evidence:** Live captures at `375×812`: `Page width` toolbar button is hidden (`max-sm:hidden`), while `GroupFields` (`13-editor-mobile-375-panel.png`) displays the `Width` slider prominently at the top even though moving it changes nothing on a 1-column mobile layout.
- **Location:** `apps/web/src/page/editor-screen.tsx:113`, `apps/web/src/page/width-slider.tsx:8-35`
- **What:** Mobile administrators cannot configure `Page width` at all, while Block `Width` appears broken on mobile because sliding it produces zero visual feedback and no hint explains that column widths apply on wider screens.
- **Why:** **Nielsen H1** (Visibility of system status) and **Nielsen H4** (Consistency).
- **Fix:** Show a concise help line under `WidthSlider` when viewport `< 69rem` (`"Applies on wide screens. Smaller screens stack Blocks automatically."`), and keep `Page width` accessible on mobile (e.g., inside an editor options menu or secondary bar).
- **Severity:** 3 | **Effort:** S | **Confidence:** Certain

#### F9 — Editor toolbar hides `"Editing the page"` title and `Header`/`Page width` labels on `< 1024px` without tooltips
- **Screen/route:** `/` (Edit mode — tablet `768px` and mobile `375px`)
- **Source:** both
- **Evidence:** Live captures at `768×900` and `375×812`: `"Editing the page"` is visually hidden (`max-lg:sr-only`), and `Header` / `Page width` collapse to unlabeled custom line icons (`[▭]` and `[|↔|]`) with no `title` attribute.
- **Location:** `apps/web/src/page/editor-screen.tsx:85-120`
- **What:** Icon-only buttons (`Undo`, `Redo`, `Header`, `Page width`) have `aria-label` for screen readers but no visible label or `title` tooltip for sighted pointer users on `< 1024px`.
- **Why:** **Nielsen H6** (Recognition over recall — ambiguous icons without labels/tooltips) and **Nielsen H1** (mode visibility).
- **Fix:** Add `title` tooltips to every icon-only toolbar button (`Undo`, `Redo`, `Header`, `Page width`), and keep a visible compact edit-mode badge on tablet/mobile.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F10 — `ServiceFields` shows `Check Address` and `Accept an invalid certificate` even when `"Show whether it is online"` is unchecked
- **Screen/route:** `/` (Edit mode — `ServiceFields`)
- **Source:** both
- **Evidence:** Live capture of `ServiceFields` and code in `apps/web/src/page/editor-fields.tsx:155-178`.
- **What:** When `service.isChecked` is `false`, `Check Address` (with its 2-line help text) and `Accept an invalid certificate` remain visible and editable even though Varanda performs no checks on that Service.
- **Why:** **Nielsen H8** (Minimalist design / progressive disclosure) and Baymard form design (hide irrelevant conditional fields).
- **Fix:** Render `Check Address` and `Accept an invalid certificate` only when `service.isChecked` is `true`.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F11 — Immediate deletion gives no feedback/undo toast, `Save` stays enabled when clean, and `Save` lacks pending feedback
- **Screen/route:** `/` (Edit mode — `EditorScreen`, `GroupFields`, `ServiceFields`, `ServerFields`)
- **Source:** both
- **Evidence:** Live captures of `EditorScreen`, `GroupFields`, `ServiceFields`, `ServerFields`; code in `apps/web/src/page/editor-screen.tsx:121-126`, `apps/web/src/page/editor-fields.tsx:96, 188`, `apps/web/src/servers/server-fields.tsx:142`.
- **What:**
  1. Deleting a Group, Service, or Server removes it immediately and closes the panel with no confirmation and no `"Deleted <Name> — Undo"` status toast. Users unfamiliar with the top Undo button may believe the deletion is irreversible.
  2. Delete buttons use the neutral `secondary` variant rather than subtle danger framing.
  3. `Save` stays bright primary and active even when `!isChanged`, has no unsaved indicator, and shows no `"Saving…"` text or `aria-busy="true"` while `save.isPending`.
- **Why:** **Nielsen H1** (Visibility of system status), **Nielsen H3** (discoverable Undo), **Nielsen H4** (consistency with Settings).
- **Fix:** Show a brief polite status toast after deleting a Block or Service (`"Deleted Jellyfin"` + `Undo` button), show `"Saving…"` + `aria-busy="true"` during save, and differentiate clean vs. dirty state on `Save` (or change to `"Done"` when `!isChanged`).
- **Severity:** 2 | **Effort:** M | **Confidence:** Certain

#### F12 — `GroupFields` background checkboxes silently toggle each other
- **Screen/route:** `/` (Edit mode — `GroupFields` → `Group background`)
- **Source:** both
- **Evidence:** Live capture of `GroupFields`; code in `apps/web/src/page/editor-fields.tsx:62-78`.
- **What:** Checking `"Background behind the whole Group"` silently unchecks `"Background behind the name"`, and unchecking it silently re-checks `"Background behind the name"` — yet both can still be checked manually afterwards.
- **Why:** **Nielsen H4** (Consistency and standards — checkboxes should act independently) and **Nielsen H5** (Error prevention).
- **Fix:** Replace the two checkboxes with a single clear `ChoiceField` (`None` / `Behind name` / `Behind whole Group`) — or hide `"Background behind the name"` when `"Whole Group"` is active.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F13 — `ServiceFields` uses bare `"http://"` placeholder and `ServerFields` disables `"Test the connection"` silently on invalid URLs
- **Screen/route:** `/` (Edit mode — `ServiceFields`, `ServerFields`)
- **Source:** both
- **Evidence:** Live capture of `ServiceFields` (`placeholder="http://"`); code in `apps/web/src/page/editor-fields.tsx:127, 165` and `apps/web/src/servers/server-fields.tsx:161-167`.
- **What:** `Link` and `Check Address` show an unhelpful bare `"http://"` placeholder (unlike `ServerFields`'s concrete `"http://192.168.1.10:61208"`). In `ServerFields`, typing a Glances address without `http://` silently disables `"Test the connection"` with no explanation.
- **Why:** **Nielsen H1** (Visibility of system status) and **Nielsen H5** (Error prevention).
- **Fix:** Use a realistic placeholder (`"http://192.168.1.20:8096"`) on `Link` and `Check Address`. Show a short inline hint below `Address of Glances` when non-empty and invalid (`"Include http:// or https:// to test the connection."`).
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F14 — Empty-page onboarding (`Invitation`) ignores Server blocks and gives no direct way to add a Server
- **Screen/route:** `/` (Empty Page state)
- **Source:** both
- **Evidence:** Live capture `00-empty-page.png` (`"There are no Services on this page yet."` + single button `"Add the first Group"`); code in `apps/web/src/page/page-screen.tsx:95-108`.
- **What:** New users see only `"Add the first Group"` with copy mentioning only Services. Someone who wants to start with a Server block must create an empty Group first, delete it, then click `Add Block` → `Server`.
- **Why:** Empty-state design best practices (guide to value across core features with clear active CTAs).
- **Fix:** Update empty-state copy to `"Your page is empty. Add a Group for your Services or a Server to watch its figures."` and offer `"Add the first Group"` (primary) alongside `"Add a Server"` (secondary).
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F15 — `IconField` uses raw untranslated `<input type="file">` and shows text-only icon search chips without visual previews
- **Screen/route:** `/` (Edit mode — `ServiceFields` → `Icon`)
- **Source:** code + browser
- **Evidence:** `apps/web/src/icons/icon-field.tsx:73-84, 108-118`, `apps/web/src/locales/en.json:211-214`.
- **What:**
  1. `"Or your own image"` uses a raw `<input type="file">`, displaying English `"Choose File"` / `"No file chosen"` inside a Portuguese interface.
  2. Icon collection search results render text-only name chips (`Jellyfin`, `Radarr`, …) with `"Click a name to see it on the page."`, forcing trial-and-error downloads to preview icon variants.
- **Why:** **Nielsen H6** (Recognition over recall) and **Nielsen H2** (language consistency).
- **Fix:** Reuse the localized custom file-upload button from Settings (`ux-audit-settings.md` `A2`). Evaluate showing small cached thumbnails or clearer variant hints in icon search results (`Q2`).
- **Severity:** 2 | **Effort:** M | **Confidence:** Certain

#### F16 — Editor help text (`#editor-help`) is buried below all Blocks, clipped by `EditorPanel`, and shows desktop-only copy on mobile
- **Screen/route:** `/` (Edit mode — `PageEditor`)
- **Source:** both
- **Evidence:** Live captures `02-editor-desktop-light.png`, `03-editor-group-panel.png` (clipped behind panel), `12-editor-mobile-375.png` (below all Blocks on mobile, still saying `"Click a Service… On a wide screen, pull the right edge of a Block to change its width."`).
- **Location:** `apps/web/src/page/page-editor.tsx:167-169`, `apps/web/src/locales/en.json:27`
- **What:** Discoverability is poor when a page has multiple rows of Blocks, and touch-device users see mouse/wide-screen instructions at the bottom of the screen.
- **Why:** **Nielsen H10** (Help and documentation discoverable at the moment of need).
- **Fix:** Place a compact `"?"` / `"Editing tips"` popover button in the editor bar (or a dismissible top banner for first-time editors), and adjust copy for touch/narrow screens.
- **Severity:** 1 | **Effort:** S | **Confidence:** Certain

---

### Accessibility (WCAG 2.2 AA)

#### F17 — No single-pointer non-drag alternative for reordering Blocks, Services, or Header parts (WCAG 2.2 SC 2.5.7 violation)
- **Screen/route:** `/` (Edit mode — `PageEditor` Blocks & Services, `HeaderFields` part list)
- **Source:** both
- **Evidence:** Live captures `02-editor-desktop-light.png` and `06-editor-header-panel.png`; code in `apps/web/src/page/grip.tsx:14-33`, `apps/web/src/page/page-editor.tsx:69-90, 145-149`, `apps/web/src/page/header-fields.tsx:45-58`, `apps/web/src/use-reorder.ts:42-56`.
- **What:** Reordering a Block, reordering a Service within its Group, and reordering Header parts all require pointer dragging (`onPointerDown` + drag) or keyboard arrow keys. Pointer-only users with motor impairments who cannot hold-and-drag have **no single-pointer click/tap alternative** anywhere in the editor (unlike `CodeList` in Settings, which provides Up/Down buttons).
- **Why:** **WCAG 2.2 SC 2.5.7 Dragging Movements (Level AA)** — every drag operation must have a single-pointer alternative without dragging.
- **Fix:** Add explicit `Move earlier` / `Move later` (or `Move up` / `Move down`) buttons inside `GroupFields`, `ServerFields`, `ServiceFields`, and on each row of `HeaderFields` (with proper `disabled` state at boundaries).
- **Severity:** 3 | **Effort:** M | **Confidence:** Certain

#### F18 — Silent keyboard reordering and miswired `aria-describedby` in `HeaderFields` (WCAG 4.1.3)
- **Screen/route:** `/` (Edit mode — `PageEditor` & `HeaderFields`)
- **Source:** both
- **Evidence:** Code in `apps/web/src/page/page-editor.tsx:50-55, 72-75, 145-149`, `apps/web/src/page/grip.tsx:20`, and `apps/web/src/page/header-fields.tsx:55`.
- **What:**
  1. Reordering a Block, Service, or Header part via Arrow keys moves the item and keeps focus on the grip, but emits **no `aria-live` announcement** confirming the new position or destination Group.
  2. `HeaderFields` grips set `aria-describedby="editor-help"`, which points to `#editor-help` at the bottom of the Page (`"Click a Service, or the pencil of a Block…"`), completely unrelated to Header parts.
- **Why:** **WCAG 2.2 SC 4.1.3 (Status Messages — Level AA)** and **SC 1.3.1 (Info and Relationships)**.
- **Fix:** Add an `sr-only` `role="status"` live region inside `EditorScreen` announcing reorder results (e.g., `"Moved Jellyfin to position 2 in Media"`, `"Moved Search to position 1 in Header"`). Give `HeaderFields` its own `useId()` help description.
- **Severity:** 3 | **Effort:** S | **Confidence:** Certain

#### F19 — `.varanda-editor-panel:focus { outline: none; }` suppresses focus visibility on open
- **Screen/route:** `/` (Edit mode — `EditorPanel`)
- **Source:** code + browser
- **Evidence:** `apps/web/src/page/page.css:726-728` and `apps/web/src/page/editor-panel.tsx:44-47, 68`.
- **What:** Opening an existing Block, Service, or Header programmatically focuses `<form ref={form} tabIndex={-1}>`, while CSS hides its focus outline (`outline: none`). Sighted keyboard users see no focus ring on the panel until they press Tab again.
- **Why:** **WCAG 2.2 SC 2.4.7 (Focus Visible — Level AA)**.
- **Fix:** Replace `:focus { outline: none }` with `:focus-visible { outline: 2px solid var(--varanda-ink); outline-offset: 2px; }` or focus the first interactive control / Close button when opening via keyboard.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F20 — `document.title` does not update when entering Edit mode (WCAG 2.4.2 violation)
- **Screen/route:** `/` (Edit mode — `EditorScreen`)
- **Source:** both
- **Evidence:** `audit-blocks-data.json` (`editorDesktopLight.docTitle: "Varanda"`, identical to view mode).
- **Location:** `apps/web/src/page/editor-screen.tsx:41-80`, `apps/web/src/theme/apply-identity.ts:8`
- **What:** Entering Edit mode leaves `document.title` unchanged as the installation name.
- **Why:** **WCAG 2.2 SC 2.4.2 (Page Titled — Level A)**.
- **Fix:** Set `document.title` to `"{Editing the page} — {InstallationName}"` while `EditorScreen` is mounted and restore on unmount.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F21 — Global `Ctrl+Z` / `Cmd+Z` listener hijacks native text undo inside local search inputs (`IconField` & `WeatherFields`)
- **Screen/route:** `/` (Edit mode — `EditorScreen` + `IconField` / `WeatherFields`)
- **Source:** code
- **Evidence:** `apps/web/src/page/use-draft-page.ts:20-31`, `apps/web/src/icons/icon-field.tsx:52-66`, `apps/web/src/weather/weather-fields.tsx:35-51`.
- **What:** A `window` `keydown` handler unconditionally calls `event.preventDefault()` on `Ctrl+Z`/`Cmd+Z`/`Ctrl+Y` and undoes the Page draft history. If a user is typing in the local-state `Search the collection` (`IconField`) or `City` (`WeatherFields`) search inputs and presses `Ctrl+Z` to undo a typo, their search text is untouched while **their previous Block/Page edit is silently undone in the background!**
- **Why:** **Nielsen H3** (User control and freedom — destructive surprise from standard keyboard shortcut) and keyboard predictability.
- **Fix:** Skip global draft undo/redo when `document.activeElement` is a local-state input (e.g., `type="search"` or marked `data-local-undo`), and announce draft undo/redo actions via `role="status"`.
- **Severity:** 3 | **Effort:** S | **Confidence:** Certain

#### F22 — Cramped mobile touch targets on Tile `Grip` (`28×32px`), `IconNames`/`CityNames` chips (`36px`), `ChoiceField` (`34px`), and `WidthHandle` (`24px` wide)
- **Screen/route:** `/` (Edit mode — `PageEditor`, `IconField`, `WeatherFields`, `ServiceFields`, `ServerFields`)
- **Source:** both
- **Evidence:** `audit-blocks-data.json` (`Move Radarr` = `28×32px`, `Width of Media` = `24×300px`, `ChoiceField` options = `34px` tall); `apps/web/src/page/page.css:755-765, 783-787` (`min-height: 2.25rem` = `36px` on `.varanda-icon-names`/`.varanda-city-names`). All meet WCAG 2.5.8 AA's `24px` floor (and Tile names expand via `::after`), but fall short of the `44px` mobile touch target target—especially Tile `Grip` overlapping the Tile click box (`F2`).
- **Location:** `apps/web/src/page/page.css:755-788, 796-812`, `apps/web/src/components/components.css:113-127`
- **Why:** Touch ergonomics (`44×44 CSS px` target guideline on mobile controls).
- **Fix:** Increase Tile grip clearance/hit box (`F2`), and bump `.varanda-icon-names`/`.varanda-city-names` buttons and `.varanda-choice-option` toward `44px` on narrow/touch viewports.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F23 — `ServerBlock` history chart uses hover-only `title` tooltips inside `aria-hidden="true"`, and `HeaderPreview` lacks a visual click-to-edit cue
- **Screen/route:** `/` (`ServerBlock` view & edit; `HeaderPreview` edit)
- **Source:** both
- **Evidence:** `apps/web/src/servers/usage-drawing.tsx:33-49` (`<dd aria-hidden="true" className="varanda-history">` with `title` per column, unreachable by touch or keyboard); `06-editor-header-panel.png` (`HeaderPreview` has dashed top/bottom borders but no brief caption explaining that clicking any part selects it).
- **Location:** `apps/web/src/servers/usage-drawing.tsx:33-49`, `apps/web/src/page/header-preview.tsx:41-60`
- **Why:** Touch/keyboard parity for trend details and **Nielsen H6** (Recognition over recall on `HeaderPreview`).
- **Fix:** Add an `sr-only` trend summary for `History` (e.g., `"Last 5 minutes: low X%, peak Y%"`) and a subtle 1-line caption inside `HeaderPreview` (`"Click a part below to edit it."`).
- **Severity:** 1 | **Effort:** S | **Confidence:** Certain

---

### Microcopy / UX Writing

#### F24 — Portuguese `"Ícone"` collision (`Tile` vs `Icon`), `o`/`a Varanda` gender mismatch, `Buscar`/`Pesquisar` inconsistency, and misnamed `"Look of <Part>"` buttons
- **Screen/route:** `/` (Edit mode — `en.json` and `pt.json`)
- **Source:** both
- **Evidence:** `apps/web/src/locales/en.json:21-294`, `apps/web/src/locales/pt.json:21-294`, live captures `04-editor-service-panel.png`, `06-editor-header-panel.png`, `07-editor-header-weather.png`.
- **What:**
  1. **Portuguese `"Ícone"` collision:** `pt.json:112` translates `service.tile` as `"Ícone"` (`Mostrar como: [Banner | Ícone]`), colliding directly with `pt.json:209` `icon.title` (`"Ícone"`) inside the very same `ServiceFields` panel.
  2. **Portuguese gender mismatch:** `pt.json:197` (`"O Varanda o acessa..."`) and `pt.json:277` (`"servidor do Varanda"`) use masculine *o Varanda*, contradicting feminine `"a Varanda"` (`pt.json:29`, `pt.json:378`, `pt.json:399`).
  3. **Portuguese `"Buscar"` vs `"Pesquisar"`:** `pt.json:38` uses `"Buscar"`, while `pt.json:47` (`header.parts.search`) uses `"Pesquisa"` and `pt.json:273` (`weather.choose`) uses `"Pesquise"`.
  4. **Inaccurate button label (`en.json:51`):** `header.editPart` says `"Look of {{name}}"` (`"Aparência de {{name}}"`), even though clicking the pencil on `Weather` or `Shortcuts` is how you configure the **city** and **shortcuts**, not just visual styling.
  5. **Stiff/verbose labels:** `server.shownAs` (`"Show use as"` / `"Mostrar o uso como"`), `weather.privacy` (39 words), `weather.unitHelp` / `header.brandHelp` (mention `"Settings"` with no link), and `server.addressHelp` (`"where 'localhost' may be another place"`).
- **Why:** Plain language, internal terminology consistency, and accurate accessible names (**Nielsen H2 & H4**).
- **Fix:** Apply the concrete rewrites in Section 8.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

---

## 5. Risks

- **R1 (Critical Mobile Reflow Failure — WCAG 1.4.10):** Clipping `Undo` off-screen at `320px` (`F1`) removes recovery from accidental deletions on compact mobile viewports.
- **R2 (Accessibility / Compliance — WCAG 2.2 AA / EAA):** Missing single-pointer reorder alternatives (`F17`, SC 2.5.7), unlinked/opaque pattern validation (`F7`, SC 3.3.1/3.3.3), silent keyboard reorders (`F18`, SC 4.1.3), missing `document.title` (`F20`, SC 2.4.2), and hidden panel `:focus` ring (`F19`, SC 2.4.7) block WCAG 2.2 AA conformance.
- **R3 (Accidental Data Loss & Shortcut Confusion):** Silent immediate delete (`F11`) combined with `Ctrl+Z` hijacking local search inputs (`F21`) causes unintended reverts of Block edits.
- **R4 (Portuguese Localization Quality):** Colliding `"Ícone"` labels (`Tile` vs `Icon`), mixed `o`/`a Varanda`, mixed `Buscar`/`Pesquisar`, and English browser validation/file-upload strings (`F7`, `F15`, `F24`) visibly degrade the PT experience.

---

## 6. Consolidated Actions (Ready for Ticketing)

### Ticket B1 — Fix `320px` editor toolbar clipping, icon tooltips & mobile `Page width` access (`F1`, `F8`, `F9`)
- **Priority:** Critical (Severity 4) | **Effort:** M | **Area:** Page Editor toolbar (`editor-screen.tsx`, `title-bar.tsx`)
- **Scope:**
  - Ensure `Undo`, `Redo`, `Header`, `Cancel`, and `Save` never clip off-screen at `320px` in either English or Portuguese (compact spacing or 2-row/overflow mobile toolbar).
  - Add `title` tooltips to all icon-only toolbar buttons (`Undo`, `Redo`, `Header`, `Page width`).
  - Keep `Page width` accessible on mobile (e.g., via editor options) and add a contextual hint under `WidthSlider` on narrow viewports (`< 69rem`) explaining that column width applies on wider screens.

### Ticket B2 — WCAG 2.2 SC 2.5.7 single-pointer reorder & `aria-live` announcements (`F17`, `F18`)
- **Priority:** High (WCAG 2.2 AA blocker) | **Effort:** M | **Area:** Page Editor (`page-editor.tsx`, `editor-fields.tsx`, `server-fields.tsx`, `header-fields.tsx`)
- **Scope:**
  - Add explicit single-pointer `Move earlier` / `Move later` (or `Move up` / `Move down`) buttons inside `GroupFields`, `ServerFields`, `ServiceFields`, and on every row of `HeaderFields`.
  - Add a polite `sr-only` `role="status"` live region in `EditorScreen` announcing reorder outcomes (position & target Group).
  - Give `HeaderFields` its own `useId()` `aria-describedby` help text instead of pointing to `#editor-help`.

### Ticket B3 — Sticky `EditorPanel` header, click-outside dismissal, and visible focus (`F3`, `F4`, `F19`)
- **Priority:** High | **Effort:** M | **Area:** `EditorPanel` (`editor-panel.tsx`, `page.css`)
- **Scope:**
  - Anchor the `EditorPanel` title + `×` Close row at the top of the panel (`sticky top-0`) while fields scroll underneath.
  - Allow clicking empty canvas space outside the panel to close it, and/or add a `Flip side` toggle button in the panel header so users can reach covered Blocks without losing context.
  - Replace `.varanda-editor-panel:focus { outline: none }` with a visible `:focus-visible` indicator.

### Ticket B4 — Replace native `reportValidity()` with localized inline validation & safe `Ctrl+Z` (`F7`, `F13`, `F21`)
- **Priority:** High | **Effort:** M | **Area:** Editor forms & draft history (`editor-panel.tsx`, `editor-fields.tsx`, `server-fields.tsx`, `use-draft-page.ts`)
- **Scope:**
  - Replace raw HTML5 `pattern` + `reportValidity()` bubbles with persistent localized `<ErrorText>` inside `Field` (`aria-invalid` + `aria-describedby`), giving concrete format guidance (`http://` / `https://`).
  - Update `Link` and `Check Address` placeholders to concrete examples (e.g., `http://192.168.1.20:8096`) and explain when `"Test the connection"` is disabled due to an incomplete address.
  - Exclude local-state search inputs (`IconField` search, `WeatherFields` city search) from the global `Ctrl+Z` / `Cmd+Z` page-history listener.

### Ticket B5 — Fix mobile Tile grip overlap, touch targets & `WidthSlider` legibility (`F2`, `F5`, `F22`)
- **Priority:** High | **Effort:** S | **Area:** `page.css`, `width-slider.tsx`
- **Scope:**
  - Add top clearance (or dedicated header bar) to Tiles in edit mode (`[data-screen="editor"] .varanda-service[data-shown-as="tile"]`) so the 6-dot grip never overlaps the Service icon square and has a comfortable touch target.
  - Enlarge `WidthSlider` marks (`12px` → `13–14px`), show active width inline in the label, and raise `.varanda-icon-names` / `.varanda-city-names` chip height toward `44px` on mobile.

### Ticket B6 — Streamline `ServiceFields`/`GroupFields`, add delete Undo toast & save status (`F10`, `F11`, `F12`, `F15`)
- **Priority:** Medium | **Effort:** M | **Area:** Editor panels (`editor-fields.tsx`, `server-fields.tsx`, `icon-field.tsx`, `editor-screen.tsx`)
- **Scope:**
  - Hide `Check Address` and `Accept an invalid certificate` in `ServiceFields` when `"Show whether it is online"` is unchecked.
  - Replace the coupled `GroupFields` background checkboxes with a 3-option `ChoiceField` (`None` / `Behind name` / `Behind whole Group`).
  - Show a polite `"Deleted <Name>"` status toast with an inline `Undo` button after deleting any Block or Service; show `"Saving…"` / `aria-busy` on `Save` and distinguish clean vs. dirty state.
  - Reuse the localized custom file-upload button in `IconField` (`"Or your own image"`).

### Ticket B7 — Page title, heading hierarchy, empty-state onboarding, help placement & microcopy (`F6`, `F14`, `F16`, `F20`, `F23`, `F24`)
- **Priority:** Medium | **Effort:** S | **Area:** Editor chrome + Locales (`en.json`, `pt.json`)
- **Scope:**
  - Set `document.title` to `"Editing the page — <Name>"` while editing.
  - Use `h3` for Blocks in edit mode (under `h2 "Editing the page"`) to avoid duplicate flat `h2`s.
  - Expand empty-page `Invitation` to mention Servers and offer `"Add a Server"` alongside `"Add the first Group"`.
  - Move `#editor-help` to a discoverable toolbar tips popover or dismissible top hint tailored for touch screens; add an `sr-only` summary to `ServerBlock` history charts and a 1-line caption to `HeaderPreview`.
  - Apply the `en.json` and `pt.json` copy fixes in Section 8 (fix `"Ícone"` collision, standardize `"a Varanda"` and `"Buscar"`, rename `"Look of <Part>"` → `"Edit <Part>"`).

---

## 7. Open Questions & Verification Limits

- **Q1 (AT / Screen-reader testing limit):** Live NVDA/JAWS/VoiceOver testing was not performed (headless Chromium DOM/ARIA inspection only). Manual AT verification is still needed for: (a) focus restoration when closing `EditorPanel` or deleting a selected item, (b) `WidthHandle` `role="slider"` announcements, and (c) `aria-live` announcements after implementing `B2`.
- **Q2 (Icon search previews vs. privacy/bandwidth):** `IconField` currently lists text-only icon names to avoid fetching dozens of SVGs from jsDelivr on every keystroke. Confirm with PM whether small proxied preview icons (e.g., for the top 8 matches) are desirable or if text-only chips should stay.
- **Q3 (Direct-click Block switching while `EditorPanel` is open):** Confirm whether PM prefers click-outside dismissal + a `Flip side` button (`B3`), or a docked side drawer on desktop (`>= 1280px`) that shrinks the canvas slightly instead of overlapping the rightmost column.
- **Q4 (Portuguese term for `Tile`):** Confirm preferred Portuguese replacement for `service.tile` (`"Ícone"` currently collides with `icon.title`): `"Mosaico"`, `"Quadrado"`, or `"Compacto"`.

---

## 8. Text Inventory Table (Blocks & Page Editor — `en.json` & key `pt.json` flags)

| Location (`key`) | Current Text (`en` / notable `pt`) | Purpose | Needed? | Length | Placement | Tone | Rewrite (if warranted) |
| --- | --- | --- | :---: | --- | --- | --- | --- |
| `page.empty` | `There are no Services on this page yet.` | Empty-page message | Yes | Good, omits Servers (`F14`) | Empty `Panel` | Neutral | `Your page is empty. Add a Group for your Services or a Server to monitor its figures.` |
| `page.addFirstGroup` / `addFirstService` | `Add the first Group` / `Add the first Service` | Onboarding CTAs | Yes | Good | Empty `Panel` | Active verb+object | Keep; pair with `Add a Server` (`Adicionar um servidor`) |
| `page.editing` | `Editing the page` / `Editando a página` | Editor mode `h2` | Yes | Hidden visually `<1024px` (`F9`) | Top `TitleBar` | Clear | Keep; keep visible indicator on tablet/mobile |
| `page.editorHelp` | `Click a Service, or the pencil of a Block, to change it. Drag them by the dots, or select the dots and use the arrow keys. On a wide screen, pull the right edge of a Block to change its width.` | Editor interaction guide | Yes | Long (40 words); desktop-only copy on mobile (`F16`) | Bottom of page (buried/clipped) | Helpful | Move to tips popover/dismissible bar; shorten and adapt for touch screens |
| `page.width` / `widthHelp` | `Page width` / `How much of a large screen every part of Varanda takes. A smaller screen is always filled.` | Page width picker | Yes | Good (17 words) | Toolbar button & `PageFields` | Clear | Keep (`widthHelp`: `How wide Varanda expands on large monitors. Smaller screens always fill the viewport.`) |
| `header.title` | `Header` / `Cabeçalho` | Toolbar toggle & panel title | Yes | Good (hidden `<1024px` — `F9`) | Toolbar & `EditorPanel` | Clear | Keep + add `title` tooltip when icon-only |
| `header.parts.search` | `Search` / **`Pesquisa`** | Header part label | Yes | Good; `pt` mixes `Pesquisa`/`Buscar` (`F24`) | `HeaderFields` | Clear | Keep `en`; align `pt` to `Busca` |
| `header.editPart` | `Look of {{name}}` / `Aparência de {{name}}` | Edit button `aria-label` on each Header part | Yes | **Misleading** for Weather/Shortcuts (`F24`) | `HeaderFields` row pencil | Inaccurate | `Edit {{name}}` / `Editar {{name}}` |
| `header.allParts` | `Whole Header` / `Cabeçalho todo` | Back button inside `HeaderPartFields` | Yes | Good | Top of `HeaderPartFields` | Clear | `All Header parts` / `Voltar ao cabeçalho` |
| `header.menuHelp` | `The menu cannot be hidden, because it leads back here and to the Settings.` | Explains disabled Menu checkbox | Yes | Good (14 words) | Below part list | Clear | Keep |
| `header.brandHelp` | `The logo and the name are chosen in the Settings.` | Points to Settings | Yes | Good (10 words); no link | `HeaderPartFields` (brand) | Clear | Add link to `/settings` (`Change logo and name in Settings.`) |
| `header.staysAtTop` / `staysAtTopHelp` | `Keep in sight while scrolling` / `In the editor and the Settings it always stays in sight.` | Sticky header toggle | Yes | Good | `HeaderFields` | Plain | `Stick to top while scrolling` / `Fixar no topo ao rolar` |
| `block.add` / `kinds.*` | `Add Block` → `Group` / `Server` | Block creation trigger | Yes | Good | Bottom of grid | Verb + object | Keep |
| `group.name` / `width` | `Group name` / `Width` | Group editor labels | Yes | Good | `GroupFields` | Clear | Keep; add mobile note under `Width` (`F8`) |
| `group.delete` / `deleteHelp` | `Delete Group` / `Only an empty Group can be deleted.` | Delete action & guard | Yes | Good | Bottom of `GroupFields` | Clear | Keep |
| `group.hasNameBackground` / `hasBackground` | `Background behind the name` / `Background behind the whole Group` | Coupled background checkboxes (`F12`) | Yes | Good, wrong control type | `GroupFields` disclosure | Clear | Convert to 3-option `ChoiceField`: `Group background: None / Behind name / Whole Group` |
| `service.add` / `addTo` | `Add Service` / `Add Service to {{group}}` | Add Service CTA | Yes | Good | End of Group | Verb + object | Keep |
| `service.name` / `link` / `group` | `Name`, `Link`, `Group` | Core Service labels | Yes | Good | `ServiceFields` | Clear | Keep; improve `Link` placeholder (`F13`) |
| `service.shownAs` / `banner` / `tile` | `Show as`: `Banner` / `Tile` (`pt`: `Banner` / **`Ícone`**) | Layout style toggle | Yes | **`pt` collides with `icon.title`** (`F24`) | `ServiceFields` | Clear in `en` | Keep `en`; rename `pt` `tile` to `Mosaico` or `Compacto` |
| `service.isChecked` | `Show whether it is online` | Status check toggle | Yes | Good | `ServiceFields` | Plain, clear | Keep |
| `service.checkAddress` / `checkAddressHelp` | `Check Address` / `Optional. Use it when the server must reach this at a different address, such as an internal one.` | Alternate check URL | Only when `isChecked` (`F10`) | Good (18 words) | `ServiceFields` | Clear | Hide when `!isChecked`; tighten: `Optional. Use an internal URL if Varanda reaches this Service at a different address.` |
| `service.acceptsInvalidCertificate` | `Accept an invalid certificate, such as a self-signed one` | TLS skip toggle | Only when `isChecked` (`F10`) | Good (10 words) | `ServiceFields` & `ServerFields` | Clear | Hide in `ServiceFields` when `!isChecked` |
| `service.surface` | `Look` / `Aparência` | Surface disclosure label | Yes | Slightly vague | `ServiceFields` & `ServerFields` | Informal | `Surface style` / `Estilo da superfície` (or keep `Look` if consistent) |
| `server.address` / `addressHelp` | `Address of Glances` / `Glances must be running on that server. Varanda reaches it from where Varanda itself runs, where “localhost” may be another place.` | Glances URL & Docker hint | Yes | Slightly wordy (22 words); **`pt` uses `O Varanda`** (`F24`) | `ServerFields` | Helpful | `Glances address` + `Glances must be running on that server. Use an address reachable from Varanda (avoid localhost unless on the same host).` Fix `pt`: `A Varanda`. |
| `server.login` / `username` / `password` | `Glances password` → `User`, `Password` | Optional auth disclosure | Yes | Good | `ServerFields` | Clear | `Glances authentication` / `Autenticação do Glances` (covers both User and Password) |
| `server.test` / `testing` / `connected` | `Test the connection` / `Testing…` / `Connected.` | Live connection check | Yes | Good | `ServerFields` | Clear verb + feedback | Keep; add disabled-state hint when URL incomplete (`F13`) |
| `server.failures.*` | 4 specific failure diagnostics (`unreachable`, `invalid-certificate`, `wrong-password`, `not-glances`) | Actionable error recovery | Yes | Excellent (8–17 words) | Below Test button | Clear, actionable | Keep |
| `server.shownAs` / `styles.*` | `Show use as`: `Bar`, `History`, `Ring`, `Number` | Visualization style | Yes | Slightly stiff (`Show use as`) | `ServerFields` | Clear | `Display style` / `Estilo de exibição` |
| `server.historyHelp` | `The last 5 minutes, for as long as someone has the page open. Disks keep the bar, because they change slowly.` | Explains history behavior | Yes | Good (21 words) | Below `ChoiceField` | Honest, clear | Keep |
| `server.shown` / `disksHelp` | `What to show` / `Test the connection to choose the disks.` | Visible metrics disclosure | Yes | Good | `ServerFields` | Clear | Keep |
| `icon.title` / `useSuggestion` | `Icon` / `Use the {{name}} icon` | Icon picker & 1-click match | Yes | Good | `ServiceFields` | Clear, helpful | Keep |
| `icon.search` / `searchHelp` | `Search the collection` / `Click a name to see it on the page.` | Icon search | Yes | Good | `IconField` disclosure | Clear | Keep |
| `icon.upload` / `uploadHelp` | `Or your own image` / `PNG, JPEG, WebP or SVG, up to 10 MB.` | Custom icon upload | Yes | Good (raw input untranslated — `F15`) | `IconField` disclosure | Clear | Keep copy; replace native file input widget |
| `icon.remove` | `Use the first letter` / `Usar a primeira letra` | Revert custom icon | Yes | Good | `IconField` disclosure | Clear, plain | Keep |
| `weather.city` / `choose` / `chosen` | `City` / `Search for it and choose it from the list.` / `Chosen: {{city}}. Search to change it.` | City autocomplete | Yes | Good (`pt` uses `Pesquise`) | `WeatherFields` | Clear | Align `pt` to `Busque e escolha na lista.` |
| `weather.privacy` | `What you type here goes to Open-Meteo, on the internet, and so does the position of the chosen city. Only the Varanda server contacts it, so it does not learn who is looking at the page.` | External-request transparency | Yes | **Long (36 words)**; **`pt` uses `do Varanda`** (`F24`) | `WeatherFields` | Honest, clear | `City searches and coordinates are sent to Open-Meteo by the Varanda server only — visitors' browsers never contact it.` Fix `pt`: `da Varanda`. |
| `weather.unitHelp` | `Celsius or Fahrenheit is chosen in the Settings.` | Unit guidance | Yes | Good; no link | `WeatherFields` | Clear | Link to `/settings`: `Change Celsius or Fahrenheit in Settings.` |
| `surface.*` | `Color`, `Opacity: {{value}}%`, `Blur behind: {{value}}%`, `Border: {{value}} px`, `Rounded corners: {{value}} px`, `Shadow`, `Back to the default` | Shared Surface controls | Yes | Good (includes live units!) | `Group`, `Service`, `Server`, `Header` disclosures | Clear, consistent | Keep |

---

## 9. What Is Good

- **True WYSIWYG in-place editing with Undo/Redo:** Editing directly on the real Page with 12-column snapping guides, instant Surface previews, grouped undo actions (typing a whole field or dragging an edge is a single undo step), and `LeaveGuard` makes layout iteration fast and safe on desktop.
- **Strong Server diagnostics (`ConnectionTest`):** Four specific, actionable failure messages (`unreachable`, `invalid-certificate`, `wrong-password`, `not-glances`) with live figure preview before saving are exemplary UX.
- **Thoughtful privacy & contrast engineering:** Open-Meteo privacy disclosure is transparent, automatic contrast adjustment (`inkOn` / `surfaceVariables`) warns users below `50%` opacity (`"Text may be hard to read on some parts of the background."`), and offline Services/Servers override custom surfaces so outages always stand out.
- **Smart non-shifting drag design:** Showing drop-target indicator lines (`[data-drop]::after`) instead of reflowing differently sized Blocks mid-drag avoids layout jitter under the cursor, and `AddBlock` expands in place without shifting surrounding Blocks.
