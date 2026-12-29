# UX & Accessibility Audit — Varanda Settings (`/settings`)

- **Application:** Varanda
- **Scope:** Settings screen (`/settings`), its 7 sections, its modal dialogs (`ThemeForm`, `CodeDialog`, `ImportDialog`, `ConfirmDialog`/`LeaveDialog`), and Settings-facing chrome (`Screen`, `TitleBar`, `MainMenu`)
- **Date:** 2026-12-29
- **Methodology:**
  1. Static codebase review of `apps/web/src/settings/*`, `apps/web/src/components/*`, `apps/web/src/shell/*`, `apps/web/src/surface/*`, `apps/web/src/theme/*`, `apps/web/src/locales/{en,pt}.json`, and `packages/contract/src/index.ts`.
  2. Live browser inspection in Chromium (Playwright) against an isolated backend covering Desktop (`1440×900`, `morning` light & `night` dark, `en` & `pt`), Mobile (`375×812`, `en` & `pt`), Reflow (`320×568`), `200%` text zoom, keyboard-only navigation, ARIA tree snapshots, computed typography/contrast/touch-target measurements, and all dialog/error states.

---

## 1. Summary

The Settings screen has a clean visual foundation, strong calculated contrast in both light and dark themes (all measured text pairs pass WCAG AA `>= 4.5:1`), reliable unsaved-change protection (`LeaveGuard`), and well-structured semantic landmarks (`<header>`, `<main>`, named `<section>` regions). However, live browser and code inspection exposed **24 concrete UX, visual, accessibility, and microcopy issues**, including **8 Major (Severity 3)** problems. On mobile (`375px` and `320px`), the sticky header's fade backdrop washes out focused field labels beneath it, the title bar crushes `"Configurações"` to `"Con…"` when unsaved, and `Create a Theme` pushes its live preview completely off-screen at the bottom. On desktop, prose spans up to `1240px` (`~165ch`) with a tight `1.35` body line-height, and the single scrolling page mixes two conflicting save models (deferred top-bar `Save` vs. immediate server save in `Your Themes`) with no discard/reset control. Accessibility has concrete WCAG 2.2 AA gaps: `ThemeSchedule` drag-to-reorder has no single-pointer alternative (SC 2.5.7), inline validation errors lack `aria-invalid` and `aria-describedby` wiring (SC 3.3.1 / 4.1.2), and `document.title` never updates to reflect Settings (SC 2.4.2). Microcopy is generally clear and jargon-light, but suffers from Portuguese grammatical gender inconsistency (`o Varanda` vs. `a Varanda`), a glossary collision (`"block"` used for a scheduled theme slot), and overly dense 40+ word security warnings.

---

## 2. Top 10 Actions (Ranked by Impact × Frequency × Severity)

1. **Fix mobile sticky header backdrop & title-bar crowding** (`F2`, `F3`) — Remove or tighten the `-2rem` backdrop overhang over content, prevent the title from collapsing to `"Con…"` at `320px–375px`, and reduce mobile sticky header height.
2. **Add single-pointer Move Left/Right controls & drag affordance to `ThemeSchedule`** (`F16`, `F11`, `F18`) — Resolves WCAG 2.2 SC 2.5.7 (Dragging Movements) violation, adds visual consistency with `CodeList`, includes Theme name in accessible labels, and announces keyboard reorders via `aria-live`.
3. **Wire `aria-invalid` and `aria-describedby` on `Field` and inline errors (`NetworkFields`, `ThemeSchedule`, whitespace validation)** (`F17`, `F15`, `F24`) — Connects errors directly to failing inputs, trims whitespace before submit, and explains near `Save` why it is disabled.
4. **Add `Cancel` / Escape-to-discard and a combined character budget indicator to `CodeDialog`** (`F9`) — Stop mutating the live draft before confirmation so `Add` + `Escape` does not leave orphaned items behind, and validate the `200,000`-character combined limit client-side.
5. **Rework `Create a Theme` dialog layout for mobile and desktop** (`F4`, `F12`) — Place `ThemePreview` above the fields on mobile (sticky), keep dialog `Actions` sticky at the bottom of the dialog on desktop, and display the numeric value (`{{value}} px`) on the `Background blur` slider.
6. **Clarify the dual save model, add a `Discard changes` action, and improve `Save` state feedback** (`F8`, `F10`, `F23`) — Indicate that `Your Themes` saves immediately, disable `Save` when `!isChanged`, show `"Saving…"` / `aria-busy` while saving, and provide a `Discard` button so users can revert without reloading.
7. **Improve desktop readability: increase body `line-height` to `1.5` and cap prose/control widths** (`F1`, `F5`, `F13`) — Cap `.varanda-help` and explanatory `<p>` to `65ch`, size numeric/short inputs (`Seconds between Checks`, `Start from`) to fit their values, and allow `Start from` to wrap cleanly at `320px`.
8. **Replace raw `<input type="file">` UI in `ImageField` with a localized custom file trigger + filename display** (`F6`) — Eliminates untranslated `"Choose File" / "No file chosen"` in Portuguese, prevents `"N…en"` truncation at `320px`, and aligns Logo & Favicon previews consistently.
9. **Differentiate visual hierarchy in `ImportDialog` and add feedback on `"Export the current one first"`** (`F14`) — Highlight the destructive replacement and JavaScript execution warnings visually and show `"Exported"` feedback after download.
10. **Fix `document.title` (SC 2.4.2), `MainMenu` landmark/state semantics, and `pt.json`/`en.json` microcopy defects** (`F20`, `F19`, `F21`, `F24`) — Set `"Settings — <Name>"`, group schedule cards with `<fieldset>`/`<legend>`, standardize `"a Varanda"` in Portuguese, and rename `"Copy of everything"` and `"block"` in theme schedule copy.

---

## 3. Scorecard

| Dimension | Score (1–5) | Justification |
| --- | :---: | --- |
| **Visual Design** | **3 / 5** | Strong color palette system and clean panel styling, held back by `1.35` body line-height, `1240px` unbounded desktop prose, sticky backdrop obscuring mobile field labels, and cramped `320px` title/file controls. |
| **Usability** | **3 / 5** | Thoughtful defaults, live visit verdict, and `LeaveGuard` are strong; undermined by mixed save models without cues, no Cancel in `CodeDialog`, no Discard button, blind mobile `ThemeForm` preview, and non-atomic `Save`. |
| **Accessibility (WCAG 2.2 AA)** | **3 / 5** | Excellent computed color contrast (`> 6:1` in light & dark) and semantic landmarks, but fails SC 2.5.7 (no single-pointer reorder in `ThemeSchedule`), SC 2.4.2 (generic page title), and SC 3.3.1/4.1.2 (unlinked errors & missing `aria-invalid`). |
| **Microcopy / UX Writing** | **3.5 / 5** | Plain, honest, user-centered tone overall; loses points on Portuguese gender inconsistency (`o`/`a Varanda`), `"block"` glossary collision, vague `"Copy of everything"` heading, and 40+ word help paragraphs. |

---

## 4. Findings

### Visual Design

#### F1 — Unbounded desktop line length (`1240px`) and tight body `line-height` (`1.35`)
- **Screen/route:** `/settings`
- **Source:** both
- **Evidence:** Live desktop capture (`1440×900`, `morning` light); computed `htmlFontSize: "16px"`, `htmlLineHeight: "21.6px"` (`1.35`); `.varanda-help` in `Access without login` and `Copy of everything` measured at `width: 1240px`, `fontSize: 14px`, `lineHeight: 18.9px`.
- **Location:** `apps/web/src/main.css:57`, `apps/web/src/components/components.css:194-197`, `apps/web/src/settings/own-themes.tsx:46-55`
- **What:** Root `html` sets `line-height: 1.35`, inherited by all body copy and 14px help text (`18.9px` line height). Inside panels (`--varanda-width: 85rem`, or up to `100%` on Full width), explanatory paragraphs and `.varanda-help` stretch full width (`1240px` at 1440px viewport, ~165 characters/line). Similarly, the `Start from` `<select>` in `Your Themes` spans ~1050px to display `"Morning"`.
- **Why:** Typography readability guidelines (body `line-height >= 1.5`, headings `1.0–1.35`; optimal measure `50–75ch`) and Baymard form sizing (match control width to content).
- **Fix:** Set `line-height: 1.5` on `html` (keeping `1.2–1.3` explicitly on `.varanda-title` and `.varanda-brand-name`). Add `max-width: 65ch` to standalone `.varanda-help` and explanatory `<p>` blocks inside `.varanda-panel`. Constrain the `Start from` select wrapper with `max-w-sm`.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F2 — Sticky header backdrop visually obscures field labels on scroll and consumes ~25–31% of mobile viewport height
- **Screen/route:** `/settings`
- **Source:** both
- **Evidence:** Live captures at `375×812` (`pt`), `320×568` (`pt`, `en`), and `1440×900` (`night` dark): label `"Nome da instalação"` above the focused input is half-erased by the cobogó backdrop; `headerHeight: 144px` + `32px` (`-2rem`) bleed = `176px` on a `568px` viewport; help text bleeds under the dark header while scrolling.
- **Location:** `apps/web/src/shell/shell.css:29-36`, `apps/web/src/shell/shell.css:133-136`, `apps/web/src/main.css:62`
- **What:** `.varanda-header-backdrop` extends `2rem` (`32px`) below the header (`inset: 0 0 -2rem`) with a gradient fade, visually washing out labels and lines scrolled near the top edge. On mobile (`< 40rem`), stacking the brand+menu row above the `TitleBar` creates a `144px`-tall sticky header (`176px` with bleed).
- **Why:** Legibility, mobile ergonomics, and WCAG 2.2 SC 2.4.11 (Focus Not Obscured — risk when inputs scroll up while focused and their associated label fades under the backdrop).
- **Fix:** Reduce `.varanda-header-backdrop` bottom bleed to `-0.75rem` (or `0` with a subtle shadow/border on scroll), increase `scroll-padding-top` slightly on `< 40rem` so labels above focused inputs clear the backdrop, and consider compacting the mobile Settings header into a single sticky row (or letting the brand row scroll away while keeping only the `TitleBar` sticky).
- **Severity:** 3 | **Effort:** M | **Confidence:** Certain

#### F3 — Mobile title bar severely truncates `"Settings"` / `"Configurações"` when `"Not saved"` / `"Não salvo"` appears
- **Screen/route:** `/settings`
- **Source:** both
- **Evidence:** Live mobile captures: at `375px` (`pt`), `"Configurações"` truncates to `"Configuraç…"` (`h2Width: 107px` vs `h2ScrollWidth: 115px`); at `320px` (`pt`), it crushes to `"Con…"` (`h2Width: 52px`); at `320px` (`en`), `"Settings"` truncates to `"Setti…"`.
- **Location:** `apps/web/src/settings/settings-screen.tsx:129-144`, `apps/web/src/shell/title-bar.tsx:20-36`
- **What:** Inside the single-line `varanda-bar`, Back (`44px`), `<h2>` (`truncate`), `"Not saved"` / `"Não salvo"` (`whitespace-nowrap`), and `Save` compete for ~288px at `320px` viewport. The screen title loses almost all characters.
- **Why:** WCAG 2.2 SC 1.4.10 (Reflow — content must remain readable without loss at 320 CSS px) and Nielsen H1 (Visibility of system status).
- **Fix:** On narrow screens (`< 40rem`), replace the inline `"Not saved"` text with a compact indicator (e.g., dot badge on/beside `Save` with `sr-only` `"Unsaved changes"`), or render the status message as a slim strip below the `TitleBar` so the heading retains full width.
- **Severity:** 3 | **Effort:** S | **Confidence:** Certain

#### F4 — `Create a Theme` dialog layout buries the preview off-screen on mobile and leaves a large void + scrolled-away actions on desktop
- **Screen/route:** `/settings` → `Create a Theme` / `Edit <Theme>` dialog (`ThemeForm`)
- **Source:** both
- **Evidence:** Live captures at `375×812` (preview pushed below all 7 form fields and disclosure, invisible while editing colors/blur) and `1440×900` (large empty right column below `h-32` preview while left column overflows and hides `Cancel` / `Save Theme` below the fold).
- **Location:** `apps/web/src/settings/theme-form.tsx:73-154`
- **What:** `<Columns count={2}>` puts the form controls first and `<ThemePreview>` second. On mobile (`< 40rem`) it stacks the preview at the bottom, forcing blind color editing. On desktop, the dialog scrolls as a whole, pushing primary actions out of view while the right half stays mostly blank.
- **Why:** Nielsen H1 (Visibility of system status / direct-manipulation feedback) and visual hierarchy.
- **Fix:** Render `<ThemePreview>` first on mobile (`order-first sm:order-last sticky top-0 z-10` with a solid panel background so it stays visible while editing fields), expand the desktop preview (e.g., show a sample heading, muted text, and primary/secondary button so contrast and surface choices are genuinely inspectable), and make the dialog footer (`Actions`) sticky at the bottom of the dialog.
- **Severity:** 3 | **Effort:** M | **Confidence:** Certain

#### F5 — `Start from` select in `Your Themes` crushes to `"Mor…"` at `320px`
- **Screen/route:** `/settings` (`Your Themes` panel)
- **Source:** both
- **Evidence:** Live capture at `320×568` (`en`): `Start from` select squeezed to ~95px next to `"Create a Theme"`, clipping `"Morning"` to `"Mor…"`.
- **Location:** `apps/web/src/settings/own-themes.tsx:45-58`
- **What:** `<div className="flex flex-wrap items-end gap-3">` wraps `<div className="min-w-0 flex-1">` without a `flex-basis` minimum, so the select shrinks below readable width instead of wrapping `"Create a Theme"` onto the next line.
- **Why:** WCAG 2.2 SC 1.4.10 (Reflow) and form legibility.
- **Fix:** Add `basis-48` (or `min-w-48`) to the select container so the button cleanly wraps below on narrow viewports.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F6 — Native `<input type="file">` in `ImageField` clips to `"N…en"`, misaligns `Logo`/`Favicon`, and ignores Varanda's chosen language
- **Screen/route:** `/settings` (`Name and logo` panel)
- **Source:** both
- **Evidence:** Live captures at `375px` (`pt`: `"Choose File" "No fil…hosen"` in a Portuguese UI), `320px` (`pt`: `"Choose File" "N…en"`), and `1440px` (`en`: `Logo` has a `48px` fallback icon while `Favicon` has `fallback={null}`, misaligning the two inputs and giving no visual preview of the inherited logo favicon).
- **Location:** `apps/web/src/settings/image-field.tsx:37-59`, `apps/web/src/settings/settings-screen.tsx:167-177`
- **What:** Relying on the browser's built-in file input widget causes untranslated OS/browser English strings inside a Portuguese interface and ugly middle-ellipsis truncation at 320–375px. `Favicon` also passes `fallback={null}` despite its help text stating `"Without one, the logo is used."`
- **Why:** Nielsen H2 (Match between system and real world — mixed languages), Nielsen H4 (Consistency), WCAG 1.4.10 (Reflow).
- **Fix:** Render a styled Varanda `<Button>` (`Choose image` / `Escolher imagem` or `Replace image`) triggering a visually hidden file input (preserving accessible labeling), show the selected filename on a wrapping line (omitting `"No file chosen"` when empty), and show the current logo (or default icon) as the `Favicon` preview when none is uploaded.
- **Severity:** 2 | **Effort:** M | **Confidence:** Certain

#### F7 — Inverted heading scale on mobile (`h2` is `18px`, smaller than `h3` at `20px`)
- **Screen/route:** `/settings`
- **Source:** both
- **Evidence:** Computed headings at `375px`: `H1 "Minha Casa" 30px`, `H2 "Settings" 18px`, `H3 "Name and logo" 20px`, `H4 "CSS" 18px`; at `1440px`: `H2 "Settings" 20px` equals `H3 20px`.
- **Location:** `apps/web/src/components/components.css:184-192`, `apps/web/src/shell/title-bar.tsx:28`
- **What:** `.varanda-title` uses `1.25rem` (`20px`) for both `h2` and `h3`, and `TitleBar` overrides `h2` with `max-sm:text-lg` (`18px`), making the page title visually smaller than every section heading below it on mobile.
- **Why:** Visual hierarchy and consistent type scale.
- **Fix:** Give `h3` panel titles `1.125rem` (`18px`) on mobile (or bump desktop `h2` to `1.375rem`) and `h4` to `1rem` (`16px` semibold) so visual size strictly tracks semantic depth (`h1 > h2 >= h3 > h4`).
- **Severity:** 1 | **Effort:** S | **Confidence:** Certain

---

### Usability

#### F8 — Long 7-panel Settings screen mixes two save models without cues, lacks section navigation, and has no `Discard changes` action
- **Screen/route:** `/settings`
- **Source:** both
- **Evidence:** Full-page captures (~`2,100px` desktop height, ~`3,400px` mobile height); code in `apps/web/src/settings/settings-screen.tsx:235-260` and `apps/web/src/settings/own-themes.tsx:17-75`.
- **What:**
  1. `OwnThemes` (`Your Themes`) saves/deletes immediately to the server, while `Theme` directly above it and `Custom code` directly below it wait for the top `Save` button. Nothing in the UI communicates this difference.
  2. Once a single field is modified (`isChanged === true`), `Export` and `Import` are both disabled (`"Save your changes first."`), yet there is **no `Discard changes` / `Reset` button** to undo unwanted edits without leaving or reloading the page.
  3. On a 7-panel page, users scrolling for `Custom code` or `Export` have no quick jump links / in-page navigation.
- **Why:** Nielsen H3 (User control & freedom — no easy undo/discard), Nielsen H4 (Consistency — conflicting persistence models side by side), Nielsen H6 (Recognition over recall).
- **Fix:** Add a quiet `Discard` (`Descartar`) button next to `Save` when `isChanged` is true (reverting `draft` to `draftOf(appearance, settings)`). Add a short helper line in `Your Themes` (`"Themes you create, edit, or delete are saved immediately."`). Consider a compact horizontal jump-link strip / sidebar anchors on wide viewports for the 7 sections.
- **Severity:** 3 | **Effort:** M | **Confidence:** Certain

#### F9 — `CodeDialog` mutates draft live with no `Cancel`, no `Escape`-to-discard, and no combined 200,000-character limit feedback
- **Screen/route:** `/settings` → `Custom code` → `Add CSS` / `Add JavaScript` / `Edit` (`CodeDialog`)
- **Source:** both
- **Evidence:** Live capture of `CodeDialog` (only `"Done"` button, no `"Cancel"` or close `×`; `CSS 1` already inserted in the list behind the backdrop before any typing).
- **Location:** `apps/web/src/settings/code-list.tsx:35-39`, `apps/web/src/settings/code-dialog.tsx:21-46`, `packages/contract/src/index.ts:365-368`
- **What:** Clicking `Add CSS` immediately appends an empty `"CSS 1"` row into `draft` and marks Settings unsaved. Every keystroke writes directly to `draft`, so pressing `Escape` keeps the accidental/unfinished snippet instead of cancelling. Meanwhile, the server caps the **sum** of all CSS (or JS) snippets at `200,000` characters, but `CodeDialog` only sets `maxLength={200000}` per textarea and gives zero remaining-budget feedback; exceeding the combined total fails on Save with a generic `invalid-request` error.
- **Why:** Nielsen H3 (User control and freedom — Escape/Cancel expectations in modals), Nielsen H5 (Error prevention), Nielsen H9 (Error recovery).
- **Fix:** Hold a local edit buffer inside `CodeDialog`: commit on `Apply` / `Done`, discard on `Cancel` or `Escape` (removing a newly added unsaved row on cancel; prompt if non-empty content was typed before closing). Display a subtle character counter (`X / 200,000 characters total`) and validate the combined length client-side.
- **Severity:** 3 | **Effort:** S | **Confidence:** Certain

#### F10 — Non-atomic multi-request `Save`, missing loading feedback, active `Save` when clean, and disconnected top-level errors
- **Screen/route:** `/settings`
- **Source:** both
- **Evidence:** Live default capture (`Save` is primary/enabled with no edits); code in `apps/web/src/settings/settings-screen.tsx:79-143` and `apps/web/src/shell/screen.tsx:80-85`.
- **What:**
  1. `save.mutate` fires 4–6 sequential API calls (`saveSettings`, `uploadImage`, `saveIdentity`, `saveCustomCss`, `chooseTheme`). If call #3 or #4 fails, calls #1–#2 are already persisted while the UI remains `"Not saved"` and displays a generic error banner at the top of `<header>`, far from the failing field.
  2. While `save.isPending`, the button simply dims to `opacity: 0.5` with no `"Saving…"` label or `aria-busy="true"`.
  3. When `!isChanged`, `Save` stays enabled as a bright primary button, inviting unnecessary clicks.
- **Why:** Nielsen H1 (Visibility of system status — response feedback & dirty-state clarity) and Nielsen H9 (Error diagnosis and recovery).
- **Fix:** Disable `Save` when `!isChanged || save.isPending || !canSave` (keeping `"Saved"` visible after save). While `save.isPending`, show `"Saving…"` (`"Salvando…"`) and set `aria-busy="true"`. Map known error codes (`network-not-private`, `image-not-accepted`, `invalid-request`) to inline section errors or scroll/focus the top error alert and name which section failed.
- **Severity:** 3 | **Effort:** M | **Confidence:** Certain

#### F11 — `ThemeSchedule` lacks visual drag affordance, uses an ambiguous `—` corner badge for deletion without undo, and uses a third inconsistent reorder pattern
- **Screen/route:** `/settings` → `Theme` → `Change with the time of day`
- **Source:** both
- **Evidence:** Live captures in schedule mode (`1440px` and `320px`).
- **Location:** `apps/web/src/settings/theme-schedule.tsx:52-70`
- **What:**
  1. The preview button has no drag handle (`grip` icon) or hover state—only `cursor-grab`—so drag-to-reorder is invisible until the user reads the muted help text below the grid.
  2. Varanda uses three different reorder interactions: Up/Down buttons in `Custom code`, visible grip handles in the Page Editor, and hidden preview-drag in `ThemeSchedule`.
  3. The delete button uses `<Icon name="remove" />` (`—`, looks like minimize/collapse) overlapping the card border at `-top-3 -right-3`, and deletes immediately with no confirmation or undo.
- **Why:** Nielsen H4 (Consistency and standards), Nielsen H6 (Recognition over recall), Nielsen H3 (User control).
- **Fix:** Add an explicit compact toolbar on each schedule card with Move Earlier (`←`/`↑`), Move Later (`→`/`↓`), optional visible drag grip handle, and Remove (`×`/Delete) so affordances are obvious and consistent with `CodeList`.
- **Severity:** 2 | **Effort:** M | **Confidence:** Certain

#### F12 — `ThemeForm` `Background blur` slider hides its current numeric value and unit
- **Screen/route:** `/settings` → `Create a Theme` / `Edit <Theme>` (`ThemeForm`)
- **Source:** both
- **Evidence:** Live desktop and mobile captures of `ThemeForm`: `Background blur` shows no value right above `Opacity: 100%` and `Blur behind: 0%` inside the same dialog.
- **Location:** `apps/web/src/settings/theme-form.tsx:125-134` vs. `apps/web/src/surface/surface-fields.tsx:46-90`
- **What:** `theme.blur` renders `"Background blur"` without `{{value}} px`, making it impossible to know whether blur is `0 px`, `8 px`, or `40 px`—directly inconsistent with every slider in `SurfaceFields` directly underneath.
- **Why:** Nielsen H1 (Visibility of system status) and Nielsen H4 (Consistency).
- **Fix:** Update `theme.blur` to `"Background blur: {{value}} px"` (`"Desfoque do fundo: {{value}} px"`) and pass `{ value: look.blurInPixels }`.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F13 — Multi-column form density, missing required/optional markers, and mismatched width/missing bounds on `Seconds between Checks`
- **Screen/route:** `/settings` (`Name and logo`, `General`) and `ThemeForm`
- **Source:** both
- **Evidence:** Live desktop capture (`60` sits inside a ~`395px` input with no `10–3600` range hint; `Installation name` and `Seconds between Checks` have HTML `required` with zero visual cue).
- **Location:** `apps/web/src/settings/settings-screen.tsx:158-220`, `apps/web/src/settings/theme-form.tsx:75-80`
- **What:** Required fields (`Installation name`, `Seconds between Checks`, `Theme name`, `Image file`) have no visual marker (and optional fields like `Logo`/`Favicon`/`Trusted proxies` have no optional marker). `Seconds between Checks` gives no proactive range hint (`10`–`3600` seconds) and stretches to full column width.
- **Why:** Baymard & GOV.UK form guidelines (clearly distinguish optional/required, match field width to input, state constraints before validation fails — Nielsen H5).
- **Fix:** Add help text under `Seconds between Checks` (`"Between 10 and 3600 seconds."` / `"Entre 10 e 3600 segundos."`) and constrain its input width (e.g., `max-w-36`). Mark optional fields explicitly (e.g., `"Logo (optional)"`, `"Favicon (optional)"`, `"Trusted proxies (optional)"`).
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F14 — `ImportDialog` flattens critical warnings into plain paragraphs and gives no confirmation after `"Export the current one first"`
- **Screen/route:** `/settings` → `Copy of everything` → `Import` (`ImportDialog`)
- **Source:** both
- **Evidence:** Live capture of `ImportDialog` (4 visually identical `<p>` blocks stacked together; arbitrary JavaScript security warning looks identical to export timestamp).
- **Location:** `apps/web/src/settings/import-dialog.tsx:31-67`
- **What:** Metadata, destructive replacement warning, missing Glances password warning, and arbitrary JavaScript execution warning all share identical plain paragraph styling. Clicking `"Export the current one first"` silently triggers a download with no visual confirmation inside the dialog.
- **Why:** Nielsen H5 (Error prevention), Nielsen H1 (Visibility of system status), visual hierarchy.
- **Fix:** Group metadata (`Exported on…`, `Groups/Services/Servers`) in a compact summary block; style the JavaScript and missing-password warnings inside a bordered callout (using `--varanda-line`/`--varanda-error` accent); show a `"Current configuration exported."` status text when `download.isSuccess` is true.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F15 — `Access without login` validation merges errors from both textareas and omits the 50-entry limit
- **Screen/route:** `/settings` (`Access without login` panel)
- **Source:** both
- **Evidence:** Live error capture (`not-an-ip` typed in `Networks without login`; error appears far below both textareas with no visual error border on the failing box).
- **Location:** `apps/web/src/settings/network-fields.tsx:15-41`, `packages/contract/src/index.ts:413`
- **What:** Both `openNetworks` and `trustedProxies` share one combined error string at the bottom of the panel, so the user must hunt for which list contains the invalid token. Also, entering `> 50` entries is rejected server-side (`networksSchema.max(50)`) without client validation.
- **Why:** Nielsen H9 (Help users recognize, diagnose, and recover from errors) & Baymard inline error placement.
- **Fix:** Validate `openNetworks` and `trustedProxies` independently and render each field's error directly beneath its own textarea (including a `> 50` count check), styling invalid textareas with a `--varanda-error` border.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

---

### Accessibility (WCAG 2.2 AA)

#### F16 — `ThemeSchedule` drag-to-reorder has no single-pointer alternative (WCAG 2.2 SC 2.5.7 violation)
- **Screen/route:** `/settings` → `Theme` → `Change with the time of day`
- **Source:** both
- **Evidence:** Live desktop and `320px` captures confirm no click/tap move buttons exist; code in `apps/web/src/settings/theme-schedule.tsx:62-70` and `apps/web/src/use-reorder.ts:42-56`.
- **What:** Reordering theme schedule cards relies exclusively on pointer drag (`onPointerDown` + `pointermove`) or keyboard arrows (`ArrowLeft`/`ArrowRight`). There is no single-pointer click/tap button alternative (unlike `CodeList`, which provides explicit Move Up / Move Down buttons).
- **Why:** **WCAG 2.2 SC 2.5.7 Dragging Movements (Level AA)** — all functionality using a dragging movement must be operable via a single pointer without dragging.
- **Fix:** Add explicit `Move earlier` / `Move later` icon buttons with clear `aria-label`s on each schedule card (disabled at first/last index), matching `CodeList`.
- **Severity:** 3 | **Effort:** S | **Confidence:** Certain

#### F17 — Missing `aria-invalid` and `aria-describedby` error association on invalid fields and disabled `Save`
- **Screen/route:** `/settings` (`Access without login`, `ThemeSchedule`, `SettingsForm`)
- **Source:** both
- **Evidence:** ARIA snapshot and live error states (`not-an-ip` and repeated time); code in `apps/web/src/components/field.tsx:16-28`, `apps/web/src/settings/network-fields.tsx:21-40`, `apps/web/src/settings/theme-schedule.tsx:71-86`, `apps/web/src/settings/settings-screen.tsx:136-143`.
- **What:** `Field` does not accept an `error` prop or set `aria-invalid="true"`. Invalid network textareas and conflicting `Starts at` time inputs expose neither `aria-invalid` nor an `aria-describedby` pointing to their error message. When `Save` is disabled due to validation errors (`!canSave`), screen reader users navigating to `Save` receive no explanation of why it is disabled.
- **Why:** **WCAG 2.2 SC 3.3.1 (Error Identification — Level A)**, **SC 3.3.3 (Error Suggestion — Level AA)**, **SC 4.1.2 (Name, Role, Value — Level A)**.
- **Fix:** Extend `Field` with an optional `error?: string` prop that renders `<ErrorText id={errorId}>` right below the control, sets `aria-invalid={Boolean(error) || undefined}`, and combines `helpId` + `errorId` in `aria-describedby`. On conflicting `ThemeSchedule` time inputs, set `aria-invalid="true"` and point `aria-describedby` to the repeated-time error ID.
- **Severity:** 3 | **Effort:** S | **Confidence:** Certain

#### F18 — `ThemeSchedule` accessible labels mismatch 12h visible time, omit Theme name, use hardcoded `id="changes-help"`, and lack keyboard-reorder announcements
- **Screen/route:** `/settings` → `Theme` → `Change with the time of day`
- **Source:** both
- **Evidence:** Measured accessible labels `"Remove 06:00"`, `"Remove 12:00"`, `"Remove 18:00"` while visible inputs display `"06:00 AM"`, `"12:00 PM"`, `"06:00 PM"`; code in `apps/web/src/settings/theme-schedule.tsx:56-66` and `apps/web/src/use-reorder.ts:46-55`.
- **What:**
  1. `aria-label="Move 18:00"` / `"Remove 18:00"` uses raw 24h strings that differ from the locale-formatted `06:00 PM` displayed on screen and omit which Theme (`Night`) is on that card.
  2. Pressing arrow keys to move a card updates DOM order silently with no polite `aria-live` announcement confirming the swap.
  3. `id="changes-help"` is hardcoded rather than using `useId()`.
- **Why:** **WCAG 2.2 SC 2.5.3 (Label in Name)**, **SC 4.1.3 (Status Messages — Level AA)**, and W3C APG guidance for reorderable lists.
- **Fix:** Format time using `Intl.DateTimeFormat(i18n.language, { timeStyle: "short" })` and include the theme name (e.g., `"Move Night (6:00 PM)"` / `"Remove Night (6:00 PM)"`). Replace `"changes-help"` with `useId()`. Add an `sr-only` `role="status"` live region announcing `"Moved Night to 6:00 PM"` after keyboard or button reorder.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F19 — `MainMenu` popover lacks landmark semantics and explicit disclosure attributes, and `Screen` has no Skip-to-content link
- **Screen/route:** `/settings` (and shared `Screen` / `MainMenu`)
- **Source:** both
- **Evidence:** ARIA snapshot (`- banner: ... - button "Menu"` with no navigation landmark inside the popover); code in `apps/web/src/shell/main-menu.tsx:21-42` and `apps/web/src/shell/screen.tsx:73-91`.
- **What:** `MainMenu` renders `<div id="main-menu" popover="auto">` without wrapping links in `<nav aria-label={t("page.menu")}>` and without explicit disclosure state fallback for AT that doesn't yet map the Popover API's implicit state. There is also no "Skip to main content" link before `<header>`.
- **Why:** **WCAG 2.2 SC 4.1.2 (Name, Role, Value)**, **SC 2.4.1 (Bypass Blocks — Level A)**, and W3C APG disclosure navigation pattern.
- **Fix:** Change `<div id="main-menu" popover="auto">` to `<nav id="main-menu" popover="auto" aria-label={t("page.menu")}>` (and verify popover expanded announcement in NVDA/VoiceOver — see `Q1`). Add a visually-hidden-until-focused `"Skip to content"` link pointing to `#main-content` on `<main>`.
- **Severity:** 2 | **Effort:** S | **Confidence:** Likely *(requires manual screen-reader verification for Popover API `aria-expanded` exposure)*

#### F20 — `document.title` does not identify the Settings screen (WCAG 2.4.2 violation)
- **Screen/route:** `/settings`
- **Source:** both
- **Evidence:** Live DOM check on `/settings`: `document.title === "Varanda"` (or `"Minha Casa"`), identical to `/`.
- **Location:** `apps/web/src/theme/apply-identity.ts:8`, `apps/web/src/settings/settings-screen.tsx:44-60`
- **What:** `document.title` always stays the installation name, identically across `/`, `/login`, and `/settings`.
- **Why:** **WCAG 2.2 SC 2.4.2 (Page Titled — Level A)** — browser tab and screen-reader title announcements must identify the specific screen.
- **Fix:** Update `document.title` on `/settings` to `"{Settings} — {InstallationName}"` (e.g., `"Settings — Varanda"` / `"Configurações — Varanda"`).
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F21 — Repeated identical `"Starts at"` and `"Theme"` labels across `ThemeSchedule` cards without per-card grouping (`<fieldset>`/`<legend>`)
- **Screen/route:** `/settings` → `Theme` → `Change with the time of day`
- **Source:** both
- **Evidence:** ARIA snapshot (`region "Theme" -> heading "Theme" -> group "Theme"`); code in `apps/web/src/settings/theme-schedule.tsx:46-98` and `apps/web/src/settings/theme-fields.tsx:34-35`.
- **What:** In `ThemeSchedule`, 2–4 `<li>` cards each expose an identical `"Starts at"` input and `"Theme"` select with no `<fieldset>`/`<legend>` (e.g., `"Change 1"`, `"Change 2"`), so assistive technology users jumping by form controls cannot tell which slot a `"Theme"` dropdown belongs to. Conversely, in single-theme mode, `<Panel title="Theme">` wraps `<fieldset><legend className="sr-only">Theme</legend>`, producing redundant `"Theme, region → Theme, heading → Theme, group"` verbosity.
- **Why:** **WCAG 2.2 SC 1.3.1 (Info and Relationships)** and **SC 2.4.6 (Headings and Labels)**.
- **Fix:** Wrap each schedule card's inputs in `<fieldset><legend className="sr-only">{t("theme.changeSlot", { number: index + 1 })}</legend>...</fieldset>`. In single-theme mode, use a distinct `<legend className="sr-only">` like `"Choose a theme"` (`"Escolha um tema"`).
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

#### F22 — `ChoiceField` options (`34px` tall) and `ThemeSchedule` Remove buttons (`36×36px`) fall below the 44px touch-target best practice
- **Screen/route:** `/settings` (`General` → `Temperature`, `ThemeSchedule`, `ThemeForm` → `SurfaceFields`)
- **Source:** both
- **Evidence:** Measured bounding boxes on mobile: `Celsius`/`Fahrenheit` = `137×34px`; `Remove 06:00` = `36×36px`. Both pass the `24×24px` WCAG 2.5.8 AA minimum (and checkboxes/radios have `44px+` wrapping `<label>` hit areas), so this is a mobile ergonomics / AAA refinement.
- **Location:** `apps/web/src/components/components.css:113-127`, `apps/web/src/settings/theme-schedule.tsx:55`
- **What:** `.varanda-choice-option` subtracts `0.625rem` from `--varanda-control-height` (`44px`), shrinking clickable height to `34px`. `ThemeSchedule`'s remove button explicitly overrides height to `size-9` (`36px`).
- **Why:** Touch ergonomics (aim for `44×44 CSS px` on primary/mobile controls).
- **Fix:** Set `.varanda-choice-option` to `min-height: calc(var(--varanda-control-height) - 0.25rem)` (~`40–44px`) and give the `ThemeSchedule` remove button the standard `var(--varanda-control-height)` (`44px`) when moved into a card action row (`F11`).
- **Severity:** 1 | **Effort:** S | **Confidence:** Certain

#### F23 — Disabled `Save` gives no localized explanation when validation fails further down the page
- **Screen/route:** `/settings`
- **Source:** both
- **Evidence:** Live error capture (`Save` dimmed to `opacity: 0.5` at the top with `"Not saved"` beside it, giving no clue that an invalid network or duplicate time is blocking Save).
- **Location:** `apps/web/src/settings/settings-screen.tsx:113-143`, `apps/web/src/components/components.css:43-46`
- **What:** When a user scrolls away from `Access without login` or `Theme`, `Save` is silently disabled without indicating that there is a validation error to fix (unlike `ExportPanel`, which explicitly displays `"Save your changes first."` next to disabled buttons).
- **Why:** Nielsen H1 (Visibility of system status) and H9 (Error recovery).
- **Fix:** Keep `Save` clickable when `isChanged` is true, and on submit scroll to and focus the first invalid field (with its inline error visible); OR replace `"Not saved"` in the top bar with a clickable error link (`"Fix 1 error to save"` → jumps to the invalid field).
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

---

### Microcopy / UX Writing

#### F24 — Terminology collisions, Portuguese gender inconsistency (`o`/`a Varanda`), vague headings, and whitespace-only submit trap
- **Screen/route:** `/settings` (`en.json` and `pt.json`)
- **Source:** both
- **Evidence:** `apps/web/src/locales/en.json:296-411`, `apps/web/src/locales/pt.json:296-411`, `GLOSSARY.md`, `apps/web/src/settings/settings-screen.tsx:160-165`, `apps/web/src/settings/theme-form.tsx:66-80`.
- **What:**
  1. **Portuguese gender mismatch within Settings:** `"O Varanda vê você em {{address}}."` (`pt.json:316`) uses masculine *o Varanda*, whereas `"na Varanda"` (`pt.json:378`), `"da Varanda"` (`pt.json:399`), and `"A Varanda não conseguiu"` (`pt.json:409`) use feminine *a Varanda*.
  2. **Glossary collision:** `theme.changesHelp` calls a scheduled Theme slot `"a block"` / `"um bloco"` (`en.json:337`), conflicting with `GLOSSARY.md` where **Block** exclusively means a Group or Server on the Page.
  3. **Vague section heading:** `"Copy of everything"` / `"Cópia de tudo"` (`en.json:384`) hides `"Export"` and `"Import"`, making the section harder to find when scanning Settings.
  4. **Context-insensitive help:** `customCode.cssHelp` (`"Loads in this order…"`) and `customCode.javaScriptHelp` (`"Runs in this order…"`) refer to `"this order"` even when the list is empty.
  5. **Dense 40+ word help paragraphs:** `networks.proxiesHelp` (42 words, convoluted 24-word 3rd sentence) and `export.help` (44 words) exceed plain-language sentence limits (~15–20 words).
  6. **Unclear pronoun & technical labels:** `"Export the current one first"` (`"Exportar a atual antes"`), `"Scheme"` (`"Esquema"`), `"Not saved"` (sounds like failure vs. `"Unsaved changes"`), `"Empty, everyone logs in."` (telegraphic), and `"Seconds between Checks"` (unit-first).
  7. **Whitespace-only submit trap:** `Installation name` and `Theme name` rely on HTML `required` without `.trim()` validation, so entering `"   "` submits to the server and fails with generic `"Some of the information is not valid."`
- **Why:** Plain language (GOV.UK / NN/g), terminology consistency (`GLOSSARY.md`), Nielsen H2 (Match to real world), Nielsen H5 (Error prevention).
- **Fix:** Apply the concrete rewrites in Section 8, standardize Portuguese on `"a Varanda"` everywhere, and validate `.trim().length > 0` before submit on `Installation name` and `Theme name`.
- **Severity:** 2 | **Effort:** S | **Confidence:** Certain

---

## 5. Risks

- **R1 (Accessibility / Compliance — WCAG 2.2 AA / EAA):** Failing SC 2.5.7 (`ThemeSchedule` drag-only pointer reorder, `F16`), SC 2.4.2 (static `document.title`, `F20`), and SC 3.3.1 / 4.1.2 (unlinked validation errors & missing `aria-invalid`, `F17`) prevents claiming WCAG 2.2 AA conformance.
- **R2 (Data-loss / Mental-model risk):** Non-atomic sequential `Save` (`F10`) combined with immediate server writes in `Your Themes` (`F8`) and live draft mutation in `CodeDialog` (`F9`) creates confusion about what is persisted vs. unsaved and can leave partially saved state after an error.
- **R3 (Mobile usability & localization debt):** As more languages or longer strings are added, the single-row `TitleBar` (`F3`), native `<input type="file">` (`F6`), and un-wrapped `Start from` row (`F5`) will break further on `320–375px` screens.
- **R4 (Cross-screen consistency debt):** Reordering currently uses 3 different interaction models across the app (`F11`); unifying on accessible buttons + optional drag handle prevents UX fragmentation.

---

## 6. Consolidated Actions (Ready for Ticketing)

### Ticket A1 — Inline field validation & accessible error wiring (`F15`, `F17`, `F23`, `F24`)
- **Priority:** High | **Effort:** S | **Area:** Components + Settings forms
- **Scope:**
  - Add optional `error?: string` prop to `Field` (`apps/web/src/components/field.tsx`) that renders `<ErrorText id={errorId}>` beneath the control, sets `aria-invalid="true"`, merges `helpId` + `errorId` into `aria-describedby`, and styles invalid inputs with `--varanda-error` border.
  - Validate `openNetworks` and `trustedProxies` independently in `NetworkFields` (including the 50-entry limit) and display each error under its own textarea.
  - Wire `aria-invalid` and `aria-describedby` to conflicting `Starts at` inputs in `ThemeSchedule`.
  - Trim-validate `Installation name` and `Theme name` client-side so whitespace-only values cannot submit.
  - Keep `Save` clickable when dirty and jump/focus the first invalid field on submit (or show a clickable `"Fix X error(s)"` indicator next to `Save`).

### Ticket A2 — Mobile header backdrop, TitleBar overflow & `320px` reflow fixes (`F2`, `F3`, `F5`, `F6`, `F7`)
- **Priority:** High | **Effort:** M | **Area:** Shell + Settings responsive layout
- **Scope:**
  - Reduce `.varanda-header-backdrop` bottom overhang (`-2rem` → `-0.75rem` or `0`) and adjust mobile sticky behavior / `scroll-padding-top` so field labels above focused inputs are never washed out.
  - Prevent mobile `TitleBar` from crushing `"Settings"` / `"Configurações"` when `"Not saved"` / `"Não salvo"` appears (compact mobile indicator or secondary status strip).
  - Add `basis-48` to `Your Themes` `Start from` select wrapper so `"Create a Theme"` wraps cleanly at `320px`.
  - Replace raw `<input type="file">` UI in `ImageField` with a localized button + wrapping filename + inherited logo preview for `Favicon`.
  - Fix heading scale so `h2 >= h3 > h4` on both desktop and mobile.

### Ticket A3 — Accessible single-pointer reorder & grouping in `ThemeSchedule` (`F11`, `F16`, `F18`, `F21`, `F22`)
- **Priority:** High (WCAG 2.2 AA blocker) | **Effort:** M | **Area:** Settings → Theme schedule
- **Scope:**
  - Add explicit single-pointer Move Earlier / Move Later buttons (44px touch target) and a clear Remove button (`×`/Delete, 44px) on each schedule card, plus a visible drag grip handle.
  - Wrap each schedule card in `<fieldset>` with `<legend className="sr-only">` (`Change 1`, etc.), and give single-theme `<fieldset>` a distinct `<legend>` (`Choose a theme`).
  - Format times via `Intl.DateTimeFormat` and include the Theme name in button `aria-label`s.
  - Replace hardcoded `id="changes-help"` with `useId()` and announce keyboard/button reorders via an `sr-only` `role="status"` live region.

### Ticket A4 — Modal Cancel semantics & combined character budget in `CodeDialog` (`F9`)
- **Priority:** High | **Effort:** S | **Area:** Settings → Custom code
- **Scope:**
  - Buffer name and code edits locally inside `CodeDialog`; commit on `Apply`/`Done` and discard on `Cancel` or `Escape` (removing a newly added empty row on cancel; confirming before discarding non-empty edits).
  - Show remaining combined character count across all CSS (or JS) snippets against `maximumCodeLength` (`200,000`) and prevent saving when exceeded.

### Ticket A5 — Rework `ThemeForm` dialog layout & `Background blur` value readout (`F4`, `F12`)
- **Priority:** High | **Effort:** M | **Area:** Settings → Your Themes dialog
- **Scope:**
  - Place `<ThemePreview>` above the fields on mobile (`order-first sm:order-last`) and make it sticky while editing.
  - Enrich desktop preview (sample heading, muted text, buttons) and pin `Cancel` / `Save Theme` actions to a sticky dialog footer.
  - Update `theme.blur` label to `"Background blur: {{value}} px"` (`"Desfoque do fundo: {{value}} px"`).

### Ticket A6 — Settings persistence clarity, `Discard` action, desktop typography & `ImportDialog` hierarchy (`F1`, `F8`, `F10`, `F13`, `F14`, `F22`)
- **Priority:** Medium | **Effort:** M | **Area:** Settings + Components
- **Scope:**
  - Increase base `html` `line-height` to `1.5` (explicitly keeping `1.2–1.3` on headings) and cap panel prose/help blocks at `max-w-prose` (`65ch`).
  - Disable `Save` when `!isChanged`, show `"Saving…"` + `aria-busy="true"` during pending saves, and add a `Discard` button when `isChanged` is true.
  - Add helper text in `Your Themes` clarifying immediate saves; consider an in-page section jump strip on desktop.
  - Constrain `Seconds between Checks` width, add `"Between 10 and 3600 seconds."` help text, and mark optional fields.
  - Style `ImportDialog` warnings in a distinct callout container and display `"Current configuration exported."` after clicking `"Export current configuration first"`.
  - Increase `.varanda-choice-option` height toward `44px`.

### Ticket A7 — Screen-specific `document.title`, `MainMenu` landmark & microcopy cleanup (`F19`, `F20`, `F24`)
- **Priority:** Medium | **Effort:** S | **Area:** Shell + Locales (`en.json`, `pt.json`)
- **Scope:**
  - Set `document.title` to `"Settings — <Name>"` / `"Configurações — <Name>"` while on `/settings`.
  - Change `MainMenu` popover container from `<div>` to `<nav aria-label={t("page.menu")}>` and add a skip-to-main-content link in `Screen`.
  - Apply `en.json` and `pt.json` microcopy fixes from Section 8 (standardize `"a Varanda"` in `pt.json`, rename `"Copy of everything"` → `"Export and Import"`, remove `"block"` from `theme.changesHelp`, tighten dense help text).

---

## 7. Open Questions & Verification Limits

- **Q1 (Screen-reader / AT verification limit):** This audit inspected Chromium's rendered DOM and Accessibility Tree (`ariaSnapshot`) rather than live NVDA/JAWS/VoiceOver. Manual AT verification is still needed for: (a) `popoverTarget="main-menu"` expanded-state announcement (`F19`), (b) focus restoration after closing native `<dialog>` modals, and (c) `aria-live` reorder announcements after implementing `A3`.
- **Q2 (Glossary vs. plain-language section titles):** `GLOSSARY.md` defines **Open Network**, **Identity**, and **Export/Import**, while Settings uses `"Access without login"`, `"Name and logo"`, and `"Copy of everything"`. Confirm with PM whether plain-language titles stay for `"Access without login"` and `"Name and logo"` while renaming `"Copy of everything"` to `"Export and Import"` for scannability.
- **Q3 (Long-page navigation):** Confirm with PM whether Settings should stay a single scrolling page with an optional in-page jump strip, or split into tabs/sub-sections while keeping the single `Save` model described in `docs/architecture.md`.
- **Q4 (Portuguese grammatical gender):** Confirm `"a Varanda"` (feminine, matching Portuguese *varanda* and 5 of 7 current occurrences) as the standard across `pt.json`.

---

## 8. Text Inventory Table (`/settings` — `en.json` & key `pt.json` flags)

| Location (`key`) | Current Text (`en` / notable `pt`) | Purpose | Needed? | Length | Placement | Tone | Rewrite (if warranted) |
| --- | --- | --- | :---: | --- | --- | --- | --- |
| `settings.title` | `Settings` / `Configurações` | Screen title (`h2`) | Yes | Good (clips on `320px` in `pt` when unsaved — `F3`) | Top `TitleBar` | Neutral | Keep; fix `TitleBar` layout (`F3`) |
| `settings.unsaved` | `Not saved` / `Não salvo` | Dirty-state indicator | Yes | Good | Beside `Save` (crowds mobile) | Slightly alarming | `Unsaved changes` / `Alterações não salvas` (compact indicator on mobile) |
| `settings.saved` | `Saved` / `Salvo` | Save confirmation (`role="status"`) | Yes | Good | Beside `Save` | Clear | Keep |
| `actions.save` | `Save` / `Salvar` | Persist Settings | Yes | Good (lacks pending text) | Top `TitleBar` | Clear verb | Keep; show `Saving…` / `Salvando…` while pending |
| `identity.title` | `Name and logo` / `Nome e logo` | Section heading | Yes | Good | Panel 1 `h3` | Plain, clear | Keep |
| `identity.name` | `Installation name` / `Nome da instalação` | Label for site name | Yes | Good | Above input | Clear | Keep |
| `identity.logo` | `Logo` | Label for logo upload | Yes | Good | Above file field | Clear | `Logo (optional)` / `Logo (opcional)` |
| `identity.logoHelp` | `PNG or SVG. It also appears before login.` | Format & visibility note | Yes | Good (8 words) | Below logo input | Clear | `PNG or SVG, up to 10 MB. Shown on the login screen too.` |
| `identity.favicon` | `Favicon` | Label for browser tab icon | Yes | Good | Above file field | Mildly technical | `Favicon (optional)` / `Favicon (opcional)` |
| `identity.faviconHelp` | `PNG or SVG, for the browser tab. Without one, the logo is used.` | Explains fallback | Yes | Good (13 words) | Below favicon input | Clear | `PNG or SVG, up to 10 MB. Uses the logo if left empty.` |
| `identity.remove` | `Remove` / `Remover` | Clear chosen image | Yes | Good (`aria-label` adds image name) | Next to file input | Clear verb | Keep |
| `settings.general` | `General` / `Geral` | Section heading | Yes | Good | Panel 2 `h3` | Standard | Keep |
| `settings.language` | `Language` / `Idioma` | Label for UI language | Yes | Good | Above select | Clear | Keep |
| `settings.browserLanguage` | `Same as the browser` / `O mesmo do navegador` | Default option | Yes | Good | Inside select | Clear | `Match browser` / `Seguir navegador` |
| `settings.searchEngine` | `Web search` / `Busca na web` | Label for fallback search | Yes | Good | Above select | Clear | `Web search engine` / `Buscador na web` |
| `settings.searchEngineHelp` | `Used by the search box when no Service matches.` | Explains when fallback triggers | Yes | Good (9 words) | Below select | Clear | Keep |
| `settings.checkInterval` | `Seconds between Checks` / `Segundos entre as verificações` | Label for check cadence | Yes | Unit-first phrasing | Above number input | Technical | `Check interval (seconds)` / `Intervalo de verificação (segundos)` + help `10 to 3600 seconds.` |
| `settings.temperatureUnit` | `Temperature` / `Temperatura` | Segmented control legend | Yes | Good | Above `ChoiceField` | Clear | `Temperature unit` / `Unidade de temperatura` |
| `settings.opensInNewTab` | `Open Services in a new tab` | Checkbox label | Yes | Good | Below temperature | Active, clear | Keep |
| `networks.title` | `Access without login` / `Acesso sem login` | Section heading | Yes | Good | Panel 3 `h3` | Plain, clear | Keep |
| `networks.help` | `People on these networks see the page without the password. Changing anything always requires it, and so does everything that comes from the internet.` | Explains Visitor security model | Yes | Long (24 words, 1240px wide) | Top of panel | Clear | Cap at `65ch`: `Devices on these networks can view the page without logging in. Editing and internet visits always require your password.` |
| `networks.seenAt` | `Varanda sees you at {{address}}.` / `O Varanda vê você em {{address}}.` | Live diagnostic | Yes | Good | Above suggestion button | Helpful; **`pt` gender bug (`O Varanda`)** | Keep `en`; fix `pt` to `A Varanda vê você em {{address}}.` |
| `networks.verdicts.*` | 6 diagnostic verdicts | Explains current access verdict | Yes | Good (10–25 words) | Inline after `seenAt` | Clear, no blame | Keep (split `unknown-name` into 2 crisp sentences) |
| `networks.add` / `addProxy` | `Allow {{suggestion}}` / `Trust the proxy {{suggestion}}` | One-click helper CTA | Yes | Good | Below verdict | Active verb+object | Keep |
| `networks.open` | `Networks without login` / `Redes sem login` | Textarea label | Yes | Good | Above textarea | Clear | Keep |
| `networks.openHelp` | `One on each line, such as 192.168.1.0/24. Empty, everyone logs in.` | Format & empty behavior | Yes | Clipped phrasing | Below textarea | Telegraphic | `One address or CIDR per line (e.g. 192.168.1.0/24). Leave empty to require login everywhere.` |
| `networks.proxies` | `Trusted proxies` / `Proxies confiáveis` | Textarea label | Yes | Good | Above textarea | Clear | `Trusted proxies (optional)` / `Proxies confiáveis (opcional)` |
| `networks.proxiesHelp` | `Only to open the page through a proxy too, such as Nginx. Its address, one on each line. A proxy inside an allowed network that does not say on behalf of whom it asks opens the page to everyone it serves.` | Format & spoofing warning | Yes | **Too dense (42 words, convoluted 3rd sentence)** | Below textarea | Hard to parse | `Only needed behind a reverse proxy (e.g. Nginx), one address per line. Warning: a proxy inside an allowed network must forward the client IP, or everyone using it will bypass login.` |
| `networks.invalid` | `Not a network: {{networks}}.` | Inline validation error | Yes | Good, lacks format hint | Bottom of panel (not per-field) | Curt | `Invalid IP or CIDR: {{networks}}. Use a format like 192.168.1.0/24.` |
| `theme.title` | `Theme` / `Tema` | Panel `h3` & schedule select label | Yes | Good (duplicated on `legend` & cards) | Panel 4 `h3` & schedule cards | Clear | Keep on Panel; use `Choose a theme` for hidden `<legend>` |
| `theme.changesWithTime` | `Change with the time of day` | Toggle single vs. schedule | Yes | Good | Top of Theme panel | Clear | Keep |
| `theme.startsAt` | `Starts at` / `Começa às` | Schedule time label | Yes | Good | Inside each schedule card | Clear | Keep (group card with `<fieldset>`) |
| `theme.changesHelp` | `From 2 to 4 changes a day. Each one lasts until the next. Drag a block, or use the arrow keys, to give it another time of the day.` | Explains schedule & reorder | Yes | Long (29 words); **glossary clash (`"block"`)** | Below schedule grid | Helpful | `2 to 4 changes per day; each lasts until the next. Reorder a slot using its move buttons, drag handle, or arrow keys to swap times.` |
| `theme.repeatedTime` | `Two changes start at the same time. Choose another time for one of them.` | Duplicate time error | Yes | Good (14 words) | Below schedule (unlinked) | Clear, actionable | Keep; link to conflicting time inputs via `aria-describedby` |
| `theme.addChange` / `removeChange` / `moveChange` | `Add a change` / `Remove {{time}}` / `Move {{time}}` | `aria-label`s on icon buttons | Yes | Missing theme name & locale time | Schedule cards | Clear | `Add time slot`, `Remove {{theme}} ({{time}})`, `Move {{theme}} ({{time}})` |
| `theme.own` | `Your Themes` / `Seus temas` | Section heading | Yes | Good | Panel 5 `h3` | Clear | Keep; add help: `Themes you create, edit, or delete are saved immediately.` |
| `theme.startFrom` | `Start from` / `Começar a partir de` | Template picker label | Yes | Good | Left of `Create a Theme` | Clear | Keep |
| `theme.create` | `Create a Theme` / `Criar um tema` | Open `ThemeForm` CTA | Yes | Good | Next to `Start from` | Verb + object | Keep |
| `theme.name` | `Theme name` / `Nome do tema` | Input label in `ThemeForm` | Yes | Good | Top of dialog | Clear | Keep |
| `theme.scheme` | `Scheme` / `Esquema` | Light/Dark select label | Yes | Technical jargon (`color-scheme`) | `ThemeForm` | Technical | `Color mode` / `Modo` (`Light` / `Dark`, `Claro` / `Escuro`) |
| `theme.primaryColor` / `accentColor` / `background` / `backgroundColor` | `Primary color`, `Accent color`, `Background`, `Background color` | Theme appearance controls | Yes | Good | `ThemeForm` | Clear | Keep |
| `theme.image` / `imageHelp` | `Image file` / `PNG, JPEG, WebP or SVG, up to 10 MB.` | Wallpaper upload | Yes | Good | `ThemeForm` (when Background=Image) | Clear | Keep |
| `theme.blur` | `Background blur` / `Desfoque do fundo` | Blur slider label | Yes | Missing numeric value (`F12`) | `ThemeForm` | Incomplete | `Background blur: {{value}} px` / `Desfoque do fundo: {{value}} px` |
| `theme.blockSurface` | `Look of the Header, Groups and Services` | Disclosure summary | Yes | Slightly long (7 words) | `ThemeForm` disclosure | Clear | `Surface style (Header, Groups, and Services)` |
| `theme.save` | `Save Theme` / `Salvar tema` | Modal submit CTA | Yes | Good | `ThemeForm` footer | Verb + object | Keep |
| `customCode.title` | `Custom code` / `Código personalizado` | Section heading | Yes | Good | Panel 6 `h3` | Clear | Keep |
| `customCode.css` / `javaScript` | `CSS` / `JavaScript` | Subsection `h4`s | Yes | Good | Panel 6 | Clear | Keep |
| `customCode.cssHelp` | `Loads in this order, on every screen except the Settings. It can be seen before login, so keep secrets out of it.` | Scope & privacy note | Yes | `"in this order"` odd when empty | Under `CSS` | Clear | Empty: `Applies on every screen except Settings. Visible before login — do not include secrets.` Add `Loads in this order.` when `> 1` item. |
| `customCode.javaScriptHelp` | `Runs in this order, only on the page. It can do anything you can do in Varanda while logged in, so use only code you trust.` | Scope & security note | Yes | Slightly long (26 words); `"in this order"` odd when empty | Under `JavaScript` | Clear | Empty: `Runs only on the Page while logged in, with full Administrator access. Use only code you trust.` Add `Runs in this order.` when `> 1` item. |
| `customCode.add` / `edit` | `Add {{language}}` / `Edit {{name}}` | List CTAs | Yes | Good | Custom code rows | Verb + object | Keep |
| `customCode.name` / `content` | `Name` / `Code` | `CodeDialog` labels | Yes | Good | Inside `CodeDialog` | Clear | Keep |
| `customCode.saveHelp` | `It takes effect when you save the settings.` | Explains deferred persistence | Yes | Good | Next to `Done` | Clear | `Changes apply after you save Settings.` |
| `customCode.done` | `Done` / `Concluir` | Close/apply `CodeDialog` | Yes | Good (needs paired `Cancel`) | `CodeDialog` footer | Clear | Pair `Cancel` + `Apply` (`Cancelar` + `Aplicar`) |
| `export.title` | `Copy of everything` / `Cópia de tudo` | Section heading | Yes | **Vague; hides Export/Import** | Panel 7 `h3` | Colloquial | `Export and Import` / `Exportar e importar` |
| `export.help` | `Exporting saves the page, settings, themes, custom code and images in one file, to keep or to take to another installation. It has your addresses, your city and your JavaScript, so keep it private. Passwords are never in it.` | Explains Export contents & privacy | Yes | **Long (44 words, 1240px wide)** | Top of Panel 7 | Honest, clear | Cap at `65ch`: `Export your page, settings, themes, custom code, and images to a single JSON file. Passwords are excluded, but service addresses, city, and custom JavaScript are included — keep the file private.` |
| `export.export` / `import` | `Export` / `Import` | Action buttons | Yes | Good | Panel 7 | Clear verbs | Keep once section title is renamed to `Export and Import` |
| `export.saveFirst` | `Save your changes first.` | Explains disabled state | Yes | Good | Next to disabled buttons | Clear | `Save or discard your changes first.` (once Discard is added) |
| `import.title` | `Replace everything with this file?` | Confirm modal heading | Yes | Good | `ImportDialog` `h2` | Clear, direct | `Replace current configuration with this file?` |
| `import.exportedAt` / `content` | `Exported on {{exportedAt}}.` / `Groups: {{groups}}. Services: {{services}}. Servers: {{servers}}.` | File preview summary | Yes | Good | `ImportDialog` top | Clear | Keep (style inside a compact summary box) |
| `import.replaces` | `The page, settings, themes, custom code and images you have now are replaced. The password you log in with stays the same.` | Destructive scope | Yes | Good (22 words) | `ImportDialog` body | Clear | `This replaces your current page, settings, themes, custom code, and images. Your login password stays the same.` |
| `import.withoutPassword` | `The Glances password has to be typed again for: {{servers}}.` | Post-import requirement | Yes | Good | `ImportDialog` body | Clear | `You will need to re-enter the Glances password for: {{servers}}.` |
| `import.javaScript` | `This file has JavaScript that runs while you are logged in. Import it only if you trust where it came from.` | Security warning | Yes | Good (21 words), needs visual callout | `ImportDialog` body | Direct | Keep text; render inside a highlighted warning callout |
| `import.takesNetworks` / `networksHelp` | `Use the networks in the file` / `Unchecked, access without login stays as it is now.` | Network override toggle | Yes | Good | `ImportDialog` checkbox | Clear | Keep |
| `import.exportCurrent` | `Export the current one first` / `Exportar a atual antes` | Safety backup CTA | Yes | Unclear `"the current one"` | `ImportDialog` above Actions | Helpful | `Export current configuration first` / `Exportar configuração atual antes` |
| `import.replace` | `Replace everything` / `Substituir tudo` | Destructive confirm CTA | Yes | Good | `ImportDialog` danger button | Clear verb+object | Keep |
| `leave.title` / `confirm` / `stay` | `Leave without saving the changes?` / `Leave without saving` / `Keep editing` | Unsaved navigation guard | Yes | Good | `LeaveDialog` | Clear, no blame | Keep |

---

## 9. What Is Good

- **Calculated contrast across themes:** Every measured text and interactive control passed WCAG AA (`>= 4.5:1`) in both `morning` (light, muted text `6.34:1`) and `night` (dark, muted text `10.11:1`), backed by programmatic luminance checks in `apps/web/src/theme/palette.ts` and `apps/web/src/theme/color.ts`.
- **Zero horizontal overflow at `320px` and `200%` text zoom:** Both `mobile320` (`scrollWidth: 305 <= 320`) and `200%` zoom (`scrollWidth: 1425 <= 1440`) reflow without horizontal scrolling.
- **Thoughtful safety nets:** `LeaveGuard` protects against accidental navigation, logout, browser back, and tab close; `ImportDialog` summarizes file contents, warns about JavaScript and missing Glances passwords, and offers a one-click export of the current state first; `Access without login` displays Varanda's live diagnostic verdict (`"Varanda sees you at…"`) with a one-click `Allow` suggestion.
- **Clean landmark structure & native dialog usage:** Every panel is a named `<section aria-labelledby>`, native `<dialog>.showModal()` handles focus trapping and backdrop cleanly, and custom CSS is intentionally excluded from `/settings` so broken CSS can never lock the Administrator out.
