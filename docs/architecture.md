# Architecture

Varanda ships as one Docker container. An Express process serves the JSON API and the compiled React app on a single port, and runs the periodic status checks. Data lives in one SQLite file on a mounted volume.

```mermaid
flowchart LR
    B[Browser] -->|HTTP| E
    subgraph C[Varanda container]
        E[Express: API and static files]
        K[Status checks]
    end
    E --> D[(SQLite volume)]
    K --> D
    K -->|periodic requests| S[Homelab services]
    E -->|list and chosen icons| I[Dashboard Icons]
    E -->|city and forecast, while someone looks| O[Open-Meteo]
    E -->|figures, while someone looks| G[Glances on each Server]
```

## Stack

| Concern         | Choice                                              | Reason                                                                                                  |
| --------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Language        | TypeScript, `strict`                                | One language across the project                                                                         |
| Frontend        | React with Vite, as an SPA                          | A private page gains nothing from SSR or SEO                                                            |
| Backend         | Express 5                                           | Maintainer familiarity; Fastify was considered                                                          |
| Styling         | Tailwind CSS                                        | Styles sit next to the markup they apply to                                                             |
| Server state    | TanStack Query                                      | Caching and refetching without hand-written state                                                       |
| UI text         | Translatable from the start: English and Portuguese | Retrofitting translation touches every screen                                                           |
| Contract        | Zod schemas shared by both sides                    | API and UI cannot drift apart                                                                           |
| Storage         | SQLite                                              | No extra service to run; backup is simple                                                               |
| Database access | Drizzle with `better-sqlite3`                       | Node's built-in SQLite is a release candidate in Node 26, and stable Drizzle (0.45) does not support it |
| Expressions     | `@jmespath-community/jmespath`                      | See [ADR 0009](adr/0009-integrations-are-data-not-code.md)                                              |
| Tests           | Vitest and Playwright                               | See [Testing](testing.md)                                                                               |
| Lint and format | Biome                                               | One tool for both                                                                                       |
| Runtime         | Node 26, pinned                                     | Runs the server's TypeScript directly, so the server has no build step                                  |
| Delivery        | Docker image for `amd64` and `arm64`                | Covers x86 servers and 64-bit Raspberry Pi                                                              |

## Repository

A pnpm workspace, without Turborepo or Nx because three packages do not need them:

- `apps/server`: Express API and status checks
- `apps/web`: React app
- `packages/contract`: Zod schemas, the types derived from them, and rules that the server and the web app share

## Server structure

```mermaid
flowchart LR
    M[Entry points] --> H
    M --> S
    M --> P
    M --> N
    H[HTTP adapter: Express] --> C
    S[SQLite adapter: Drizzle] -->|implements ports| C
    P[Password adapter: scrypt] -->|implements ports| C
    M --> I
    M --> G
    M --> W
    N[Check adapter: HTTP client] -->|implements ports| C
    I[Icon adapter: Dashboard Icons] -->|implements ports| C
    G[Server adapter: Glances] -->|implements ports| C
    W[Weather adapter: Open-Meteo] -->|implements ports| C
    X[Expression adapter: JMESPath in a worker thread] -->|implements ports| C
    R[Integration adapter: HTTP client] -->|implements ports| C
    C[Core: appearance, auth, configuration, icons, integrations, network, page, servers, settings, status, visitors and weather]
```

Arrows show who knows whom: the core knows none of its adapters. See [ADR 0004](adr/0004-core-logic-owns-its-interfaces.md).

## Database migrations

Migrations are versioned SQL files applied when the server starts. The server copies an existing database before applying pending migrations, so [an update can be undone](operations.md#backups-and-updates).

## Authentication

- On first run the server prints a Setup Code to its log. Creating the Administrator password requires that code, so nobody else on the network can claim a new installation.
- The Setup Code lives only in memory, so restarting the server creates a new one.
- Passwords need at least 12 characters and are hashed with Node's built-in `scrypt`.
- Sessions are rows in SQLite, referenced by an `HttpOnly` cookie. They were chosen over JWT because they can be revoked. Only a hash of each token is stored. A session ends after 30 days without use, and after 90 days at most.
- The cookie is marked `Secure` when the request arrived over HTTPS, directly or through a proxy that sends `X-Forwarded-Proto`. Plain HTTP keeps working, because many homelabs use it.
- Login allows 10 attempts per minute for each device on a private network, and 10 for the whole internet together. Strangers can therefore not lock the Administrator out at home or on Tailscale. They share one count because they can change address, or claim one, and would get new attempts each time. While they use it up, the Administrator cannot log in from the internet either, but sessions already open keep working.
- Requests that change data must send JSON or, for uploads, an image. Browsers do not let other sites do that without permission, which prevents forged requests.
- A forgotten password is reset by a command run inside the container, which also ends every session. Whoever controls the container already controls the data, and this avoids depending on email.
- Seeing the Page requires login too, except on the Open Networks. See "Open Networks" below and [ADR 0008](adr/0008-open-networks-skip-the-login.md).

## Open Networks

- At home and on a VPN the Page opens without the password, and from anywhere else it requires login. The Administrator lists the networks in the Settings. The list starts empty, and then everybody logs in.
- Whoever comes from an Open Network is a Visitor, who only looks. Changing anything requires the password there too, because otherwise any device on the Wi-Fi could change everything.
- A Visitor sees the whole Page. Choosing what they see for each Block was built and removed: people at home are trusted to look, and it was one more thing to keep in order.
- `network/visits.ts` decides, and in doubt it requires login. Each reason has a name, and the Settings show how Varanda sees the visit of the Administrator, because the address that arrives is often a surprise.
- Only private ranges are accepted, including the one of Tailscale. An open range of the internet would be a public Page, which was built and dropped as not what Varanda is for. The rule is `isPrivate` in `packages/contract`, written once so that the web app can apply it too. The server still checks on every save and Import, because the browser cannot be trusted. IPv4 can be written inside IPv6, where the length counts 128 bits: `::ffff:192.168.1.0/120` is private, while `::ffff:192.168.1.0/24` contains the whole internet and is refused.
- An address inside the list is not enough:
  - A request that was passed on requires login, unless it came through a trusted proxy and every address it names is on the lists.
  - What carries the mark of Cloudflare or Tailscale Funnel always requires login. Nginx Proxy Manager believes the `X-Real-IP` it receives from a private address, so behind a tunnel a stranger could claim to be at home. The mark cannot be taken out.
  - The gateway of the machine requires login, because Docker and some routers show it in place of whoever is behind it.
  - A direct visit must use an IP address or a local name. Another site could otherwise point its own name at Varanda and read the Page through the browser of someone at home.
- What cannot be detected is a proxy inside an Open Network that does not say on behalf of whom it asks, which plain Nginx does not. The Settings say so.
- The server builds what a Visitor receives. Check Addresses, and the address and login of Glances, never leave it, nor do the figures and disks that the Administrator hid.
- In the Settings, a network enters the list only if the server would accept it. Text left in the field beside the list counts as an unsaved change: Save adds it, or leads to what is wrong with it, so that nothing typed is ignored in silence. The same network written in another way, such as `192.168.1.20/24` for `192.168.1.0/24`, counts as already there.
- Visitors use the same addresses of the API, in `visitor-routes.ts`. Whatever is not listed there requires login, so something new is closed until someone opens it on purpose.
- A Visitor gets the forecast of the chosen city alone, so that nobody uses the server to ask about others.
- A request that carries a session cookie is never answered as if it came from a Visitor. When the session has ended it is refused. The browser then asks who it is, loses the old cookie and goes on as a Visitor or to the login screen.
- A Visitor sees "Log in" in place of the menu, which cannot be hidden. After logging out on an Open Network, the Administrator stays on the Page as a Visitor.
- The custom CSS applies to Visitors, being public already. The custom JavaScript is neither sent nor run, because it may hold keys to other services.
- Every answer asks search engines not to list Varanda. Serious ones comply, but it is a request and protects nothing.

## Page and editing

- `/` shows the Page. The Administrator edits it in place, and the browser's back button leaves the editor, so there is no separate admin area that would repeat the same list. `/login` is the way in, and `/settings` holds what is not part of the Page, with an address below it for each section.
- Links must use HTTP or HTTPS. Other kinds, such as `javascript:`, could run code when clicked.
- A Group can be deleted only when empty, so Services are never lost along with it.
- A Group without Services appears only while editing. A Page without any Service invites the Administrator to add the first Group, or the first Service.
- Editing works on a draft. Nothing reaches the server until the Administrator saves, Cancel discards everything, and each step can be undone and redone, also with Ctrl+Z. Saving each change at once was tried first and replaced, because there was no way back from a mistake. For the same reason, deleting while editing does not ask first.
- Deleting a Group, Service or Server says "Deleted <name>" at the bottom of the screen, with an Undo button that takes the focus, because what had it is gone. So the deletion is seen to be reversible, and one press reverses it. It leaves after 10 seconds, but never while focused or under the pointer, and at once with the next change, because Undo would then take back that change instead. It stands clear of the panel and of Save, and the delete buttons have a quiet danger look.
- Save is available only while something would be saved differently, as in the Settings, so undoing a change by hand leaves nothing to save. Cancel always leaves. While it saves, the button says so.
- Typing in one field, or one pull at an edge, is a single step to undo, because nobody wants to go back letter by letter.
- The search boxes for icons and cities, and a color that is only half typed, are the exception to Ctrl+Z: what is typed there is not part of the draft, so the shortcuts undo the text of the box, as the browser does. Otherwise correcting a typo would silently undo a change to the Page. The browser keeps one history for the whole document, so in the fields of the draft its own undo is turned off. Otherwise, once a search box had no text left to undo, it would go on to another field and change the Page. Each step taken back or forth on the Page is announced to screen readers, because it can change something that is out of sight.
- Saving sends the whole Page in one request, together with the Page the draft started from. It is refused if the Page changed in the meantime, for example in another tab, because one of the two versions would be lost without notice. The browser creates the identifiers of new Groups and Services.

## Blocks

- The Page is a grid of 12 columns. Each Group and each Server is a Block, and the Administrator decides its order and its width, so installations can look different from one another. Height follows the content.
- Blocks fill each line from left to right and go on to the next when they no longer fit. Space cannot be left empty on purpose, because the same order must also work on a phone. Free positioning would need a second layout there.
- A short Block beside a tall one leaves space below it. Pulling the next ones up would break the order, and Blocks would jump whenever content changed.
- A Block is 3 to 12 columns wide and starts with 4, which puts three on a line.
- The 12 columns need about 1100 pixels of content, which a window 1200 pixels wide has, or names no longer fit in the Tiles. Below that a Block takes half of the width, or all of it from 9 columns on. Other widths would leave space that no Block can fill. A phone shows one Block per line. These limits cannot be configured.
- Each Service is a Banner or a Tile, with or without an Integration. One Group can mix them in any order. A Banner takes at least 3 columns, so a wide Group shows several on a line, and a Tile takes about one.
- A Tile shows its Status in words only when offline, for lack of room. Screen readers get the rest too.
- The editor shows the Page as it is, with handles on it, so that the result is seen while editing. Dragging starts only on a handle, so that a finger anywhere else still scrolls the page. While something is dragged, a line shows where it will go and nothing else moves: Blocks of different sizes moving under the pointer would keep changing what it points at. Where large text leaves a Banner little room, such as 200% on a phone, its name goes below the icon and the handle, because beside them it would break after every letter. Tips on how to do all this stand above the Blocks, closed until asked for, so they are found without scrolling past the Page and nothing has to remember that they were read. A hint that can be dismissed was rejected for that reason.
- Everything that can be dragged also moves with the arrow keys, and with two buttons, "Move earlier" and "Move later": in the panel of a Group, Server or Service, and beside each part of the Header. The buttons are for whoever uses only a pointer and cannot hold and drag it, as [WCAG 2.2 asks (2.5.7)](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html). Keys and buttons follow the same rules: a Service at the edge of its Group goes on to the next one, and each move is undone by itself. Each move with keys or buttons is announced to screen readers with the name and the new place, and for a Service its Group ([WCAG 2.2, 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html)). Dragging is not, because whoever drags sees where it goes.
- What is selected is edited in a panel that floats over the Page, and the Page changes with every key. Dialogs were tried first and replaced, because they hid the result. The panel opens on the side opposite the Block and takes no room from the Page, which would otherwise move just when it is being arranged. It can cover other Blocks, so there are two ways out besides Close and Escape: a click or tap on empty space closes it, and a button in it moves it to the other side, where it stays until another thing is selected. Without them, a Block under it could not be reached without finding Close first. A panel docked beside a narrower Page was rejected, because the Page being arranged would no longer look as it does once saved. Empty space is anywhere outside the Blocks, the panel, the Header preview and whatever does something when pressed. Only a press that starts there and does not move counts, so that dragging, pulling a width or selecting text never closes the panel. Nothing typed is lost, because it is already on the Page. On a phone the panel takes the lower half of the screen, across its whole width, so it has no button to move it.
- Adding creates the Group or Service in its place at once, to be filled in the panel. What still lacks a name or a valid link is marked, and Save leads to it instead of saving. A field says what it needs once it was left, or once Save or Enter was tried, so that nobody is corrected while still typing. The messages are Varanda's own, because those of the browser follow its language instead of the one chosen, disappear by themselves and do not say how to correct the value.
- "Add Block" adds a Group without asking, because a Server is added far less often. The panel starts with the type, where a new Block can become a Server and back. It keeps its name, width and place, and Undo brings back the rest. The name still has the focus, so that a Group is added by typing at once. The type is no longer offered once the Block is saved or the Group has a Service, because the change would discard them.
- Widths are shown, not counted: the 12 columns appear behind the Page while editing, an edge that is pulled snaps to them, and the panel has a slider with marks at a quarter, a third, half, two thirds, three quarters and the whole. The slider is there also because a Block at the right edge of the window has no room to be pulled, and small screens have no handle.
- Groups and Services normally look as the Theme says, and any of them can have a color, opacity, blur, border (width, style, color and opacity), corners and shadow (including colored shadows and glow) of its own, as a Server can. Together these are its Surface. Each element inherits only from its matching level in the Theme: Header, Groups, Services, or Servers. Within Groups, a change to a Group's Services reaches all of them, and a Service can still stand out. Group name plates without a Group background inherit the Theme's Group Surface.
- The panel, primary and accent colors follow the Theme, also when it changes with the time. Any other color stays the same all day.
- A Group has no background until the Administrator adds one. Adding or removing it leaves the one behind the name as it is, and the other way around, because a checkbox should not change another one. Every combination is possible: a single choice between none, behind the name and the whole Group would have removed having both, which saved Groups can have. While the whole Group has a background, the name is drawn without a plate of its own.
- Text on a Surface takes whichever color can be read on it, calculated with what shows through. Opacity has no lower limit, because the Administrator sees the result, so with an image or a strong wallpaper this cannot be guaranteed. The panel says so below 50%.
- Corners range from square to 40 pixels, which rounds the ends of a Banner completely. What stands in a corner, such as the icon of a Service or a button in the Header, follows it. A Header that reaches both edges of the window has no corners to round. Until a radius is chosen, corners come from the variables in [Customization](customization.md).
- A Service that is offline ignores its own color and opacity, so that a problem still stands out.
- The Administrator can let a Block be collapsed to its name, for a Page with more than fits in sight. This is off at first, and adds an arrow at the end of the row of the name. The whole row can be pressed, because the arrow alone is a small target, except for the link of a Server.
  - Whether a Block is collapsed is not part of the Configuration. Each browser remembers its own, so that Visitors can collapse Blocks too, and nobody changes the Page of someone else.
  - A collapsed Block still says when something in it is offline, or a problem would go unseen.
  - While something is searched, every Block is open and has no arrow, because what was found must be seen. Afterwards the Blocks are as they were.
  - A Block slides open and closed, so that it is seen where its content goes and why the Blocks below move. This is instant for whoever asks their system for less motion.
  - The editor always shows Blocks open, since what is inside has to be reached.
- The Page can be Normal (1360 pixels), Wide (1760) or Full, for large monitors. The top and the Settings follow it, so that nothing jumps between screens. The browser remembers the width, so that it does not change while a screen opens.
- On a wider Page the 12 columns grow, so that the order and the lines of Blocks stay the same. Tiles keep their size, and more of them fit on a line.

## Servers

- A Server shows how much of its processor, memory, GPUs and disks is in use, with temperatures and the time since it started when it says them. What a Server does not say is left out.
- A Server may also have an optional HTTP or HTTPS link on its heading, such as its management interface. It follows the same rules as a Service link—honoring the setting to open in a new tab and remaining available to Visitors on Open Networks—while staying non-navigable in the editor. It is not checked on its own: a Server's online or offline status comes only from Glances.
- The Administrator puts the Figures in order and hides what is not wanted, in a list like that of the parts of the Header. The processor, memory, GPUs and disks also have options, closed at first because most people never need them: a label, a style, and which details appear beside the use. `figureOptions` in `packages/contract` says which ones each kind has. The time since the Server started is a sentence, so it only has a place, on a line of its own.
- A Figure without a style of its own follows the Block, also when that changes later. A label takes the place of the usual name. The one for the disks applies to every disk without a name of its own, so it can also keep from the Page where they are mounted.
- A Visitor receives the choices for the Figures that are shown, and neither the hidden ones nor the values of hidden details, because hiding them only on the screen would protect nothing.
- The model of the processor and of each GPU appears under the short name, without trademark signs and clock speed. It goes with its Figure: hiding that hides the model, also from Visitors. It can be hidden alone too.
- The Figures come from [Glances](https://glances.readthedocs.io), which runs on each Server. See [ADR 0006](adr/0006-server-figures-come-from-glances.md). Versions 4 and 5 answer at different addresses and in different forms, so Varanda finds out which one is there. It asks only for the parts it shows, never for the list of processes.
- Only Varanda contacts Glances, and only while someone has the Page or the editor in sight. The browser asks every 5 seconds, and everyone looking shares one request. The Figures are never saved, because constant writes wear out SD cards.
- The Administrator chooses how each Server draws the use: a bar, a ring, only the number, or a chart with columns for the last 5 minutes. Each Figure can differ from the rest of its Block. Those minutes are kept in memory, so the chart starts empty when Varanda restarts, and has gaps for the time when nobody was looking. Collecting all the time would fill them, but it would keep every Server busy all day for a chart nobody sees. Disks keep the bar in place of the chart, because they hardly change in minutes, so a chart is not among their own styles.
- Each Server also has a layout, independent of the style. Grid puts as many Figures side by side as fit. List gives each a line, with the bars and the numbers aligned. Compact is a Grid with less room around everything, which leaves nothing out, because what to hide is already a choice of its own.
- Figures older than 15 seconds are not shown, because they would pass for current ones.
- After 2 failures in a row the Server is offline: it turns red like a Service, and says since when in place of its Figures.
- Memory or a disk from 90% on is marked with an exclamation mark, and its bar changes color. The Administrator can choose from 50% to 99% for each Server, or turn the marking off. Temperatures have no such limit. Processors and GPUs are not, because working hard for a while is normal. The Block itself stays as it is, because the strong red is only for what is offline.
- Each disk appears once. In a container, Glances reports the same disk in many places, together with files of the container, system images and small partitions. The Administrator can hide disks and give them names. Only those choices are saved, so a new disk appears by itself.
- "Test the connection" in the panel says what is wrong with an address or a password before anything is saved, and shows the Figures at once. While the address, user, password or certificate choice differs from what is saved, the editor does not ask for the saved Server's Figures, which would be shown as if they were of the new connection. What a test found stays until one of these changes again.
- The password for Glances is stored in the database as it is, because Glances needs it. It never goes back to the browser, which only learns that there is one, and a stored password is only sent to the address it was given for. When the address changes, it is asked for again.
- Searching on the Page hides the Servers, because only Services are searched.

## Header

- The Header is edited like the rest of the Page, in the same draft. It is made of parts: logo and name, Shortcuts, search, clock, weather and menu. The Administrator chooses which are shown and in which order. Shortcuts, the clock and the weather start hidden. A part added in a later version joins the Headers already saved, hidden and beside the menu. The menu can move but not be hidden, because nothing else leads to the editor and the Settings.
- Shortcuts are links to Services that are already on the Page, in the order of the Page. A Service is marked as one instead of being entered twice, and it stays in its Group. The icon has no room for the Status in words, so its tooltip and screen readers have it, and an offline one turns red with an exclamation mark.
- Its look has the same levels as a Group: the Theme, all of its parts, one part. The background is off at first, and is either a panel as wide as the content or a band that reaches both edges of the window.
- It stays in sight while the Page scrolls, unless the Administrator turns that off.
- The editor and the Settings take only its look. Their own title and Save always stay in sight, together with the name and the menu on wider screens. On a phone, the name and the menu scroll away so that the form or the page being edited keeps more of the screen, and focusing or opening the menu brings them back.
- On narrow screens, the unsaved status and Discard drop to a strip below the Settings title bar so that the screen title stays whole alongside Save, and the editor's tools (Undo, Redo, Header and Page width) drop to a row below its title, Cancel and Save so that every action stays reachable down to 320 pixels while edit mode stays visible. Where large text leaves that row too little room, such as 200% on a phone, its buttons get narrower, down to 44 pixels, before taking a second row: the bar stays at the top and would cover more of the page being edited. They wrap only where not even 44 pixels each fit, such as beside a long name, so that none passes the edge of the screen. On a tablet, large text also moves the whole title bar, in the editor and the Settings, to a line below the name and the menu, which then scroll away as on a phone. Beside them, its title and buttons would break after every letter.
- The top of the editor holds the title and Save, so the Header being edited appears just below it, with the panel beside it. The Page moves down only for as long as that lasts. Clicking a part there selects it, and the panel has the list to drag them in.
- On a phone, the search and the Shortcuts take lines of their own, the date is left out, and Shortcuts that do not fit scroll sideways. On a tablet only the Shortcuts have their own line. With large text, such as 200%, the search has one there too and a long name is shortened, because beside them the menu would leave the screen. With both the clock and the weather, a phone shows the logo without the name.
- The browser remembers the Header, so that it does not change while a screen opens.

## Weather

- The Header can show the weather of one city: a drawing, the temperature and the name, which can be hidden and is always left out on a phone. A click opens the rest: how it feels, the chance of rain, and the highest and lowest of today and the next 4 days.
- It comes from [Open-Meteo](https://open-meteo.com), which needs no key and is free for non-commercial use. Its license asks for the link shown with the details.
- It starts hidden, and showing it asks for the city. An invitation on the Page was planned before the Header had an editor. There it is found like any other part, so nothing extra stands on the Page.
- The Administrator searches for the city by name and chooses it from a list with regions and countries. The browser could tell where it is, but only over HTTPS, which many homelabs do not have.
- Only the server contacts Open-Meteo: at most every 15 minutes, while someone has the Page or the editor in sight, once for everybody. Open-Meteo learns the city, what is typed to find it and the address of the network, but not who is looking. The panel says so before a city is chosen.
- The log leaves out what follows the question mark of an address, because there it would say where the Administrator lives.
- The forecast stays in memory. Without internet access the last one serves for 2 hours, and then a dash takes its place. Nothing turns red, because that color is for what is in the homelab and stopped.
- Temperatures are Celsius until the Administrator chooses Fahrenheit in the Settings. One choice covers the weather and the Servers, because two units on one Page would be misread. The server always works in Celsius, and the browser converts.

## Service icons

- A Service has one icon, used in its Banner, its Tile and its Shortcut. Without one, it shows the first letter of its name.
- Icons come from [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons) (Apache-2.0), or from an image the Administrator uploads. The logos in the collection still belong to their owners.
- Varanda stores a copy of each chosen icon in the database, so the Page looks the same without internet access.
- Only the server contacts the collection, through the jsDelivr network that it recommends. It asks for the list on the first search and again when that copy is over a week old, and then for the chosen icons. The search happens inside Varanda, so what is typed never leaves the homelab. The results are names without previews, because previews would fetch several icons for each search. When the collection is out of reach, the old list goes on serving and the server tries again a day later.
- The search starts with the name of the Service, and also knows the other names listed in the collection.
- A new Service gets the icon with exactly its name, or with another name that belongs to only one icon. It can be undone, and does not return after being removed. Services already on the Page never change by themselves: their panel offers the icon instead.
- Some icons have one version for light surfaces and one for dark ones. Varanda stores both and shows the one that fits the color actually behind it, not just the Theme. The browser measures which of the two is brighter when the icon is chosen, because the collection labels them in two opposite ways. An uploaded image has a single version.
- The colored square stands behind a letter. With an icon it is off until the Administrator turns it on. An offline Service always has it, because the icon could vanish on the red.

## Interface

- Varanda's visual identity is the cobogó, the pierced block that lets light and air through the walls of Brazilian porches. One block is the symbol, and a wall of them is the default background.
- Each installation can have its own name, logo and favicon, set in the Settings. They also appear on the login screen and on the browser tab, so they are public. Without a favicon the tab shows the logo, and without a logo Varanda's own symbol appears.
- The language follows the browser until the Administrator chooses one in the Settings. The choice belongs to the Identity, because the login screen needs it too.
- What matters most looks strongest: Services come first, and the only strong fill belongs to a Service that is offline, so that a problem is the first thing seen. Status is always written out as well, because color alone excludes some people.
- The Page, the editor and the Settings share one frame, so that nothing jumps from one to the next. Until the Administrator rearranges the [Header](#header), it holds logo and name, a bar, and one menu with "Edit page", "Settings" and "Log out". The bar holds the search on the Page, and the title with the main action on the other two. The actions share a menu because showing them all made the top too heavy.
- Screens are built from shared components. See [Interface components](components.md).
- Search filters Services by name while typing, ignoring case and accents. Enter opens the first one, or searches the web when none matches. Google is the default, and the Settings offer others.
- One button saves all the Settings. Several buttons on one screen made it unclear what each of them saved. Only a Theme being created, imported, edited or deleted, and an Integration being created, edited, duplicated or deleted, are saved by themselves, and their sections say so. The one other exception is "Save & use now" on a new Theme, which also saves the choice of it, because activating a new Theme took two more steps: choosing it and pressing Save. See [Themes](#themes). Save is available only while something would be saved differently, so undoing a change by hand leaves nothing to save. While there are changes, Discard brings the saved values back at once, without reloading and without asking. With an invalid value, Save stays clickable and leads to the first invalid field, as in the editor. This way the Administrator always knows whether there is something to save, can undo it and can find what blocks saving. Saving takes one request for each part that changed, and stops at the first that fails. What was saved before it stays saved, the rest keeps what was typed, and saving again sends only what is still missing. The error names the section that failed and those still to be saved. When the server refused a value, the error appears in that section and receives the focus, because that is where it is corrected. Any other failure, such as a server that does not answer, appears at the top, which is always in sight. Saving everything in one request would avoid saving only a part, but it was left out for now, because it is a larger change to the server. Titles in the Settings stand on the left, fields take the width their values need—short fields stay narrow and explanations stay within 65 characters a line, because very long lines and wide short fields are harder to read—and Save is on the right of the top. A floating button was rejected because it covered others, and a bar at the bottom because it cut the wallpaper. Leaving with unsaved changes asks for confirmation first.
- The Settings show one section at a time, chosen in a menu, because all of them together made a page too long to find anything in. From 1024 pixels the menu stands beside the section and stays in sight, and scrolls by itself in a short window. On narrower screens, which include a tablet held upright and a page zoomed to 200%, `/settings` is only the list of sections, and the one chosen takes its place, because a menu beside it would leave the section narrower than on a large phone. The title at the top is then the name of the section, and its arrow leads back to the list, and from the list to the Page. Save, the unsaved status and Discard are in both.
- What a section lays side by side, and where the button of a network list stands, follow the width of the section and not of the window, because the menu takes part of it. See [Columns](components.md#columns).
- Each section of the Settings has an address, such as `/settings/access`, so that a link can lead to it: General (`/settings/general`, for the Identity: name, logo, favicon and language), Page (`/settings/page`, for web search, opening in a new tab, temperature unit and time between Checks), Access without login (`/settings/access`), Theme (`/settings/themes`), Integrations (`/settings/integrations`, for the update interval and the ready-made and Administrator Integrations), Custom code (`/settings/code`), and Export and Import (`/settings/export`). `/settings` shows the first one on a wide screen and the list on a narrow one, and an unknown section leads there. On a wide screen, changing section replaces the entry in the history, so that the back button leaves the Settings at once. On a narrow one, opening a section adds an entry, so that the back gesture returns to the list. The focus goes to the title of the section, which starts at its top, and back on the list to the section left. Resizing the window or turning the device keeps the section: when `/settings` becomes narrow, the first section gets its own address, with the list behind it in the history.
- Everything in the Settings is still one form with one Save. The closed sections stay on the page, hidden, so nothing typed in them is lost and moving between sections never asks. Because an unsaved change can now be out of sight, a dot in the menu marks each section that has one, also for what is typed in a window and not applied yet. When Save finds an invalid value, or the server refuses one, the section it is in opens first. While a window is open, a refusal waits until it closes, and going back to the list closes the window first, as Escape does.
- Services open in place of the Page, as links normally do, because Varanda is often the page a browser starts with. The Settings offer a new tab instead, which applies to Services opened from the search box too.
- An offline Service says since when: only the time if it was today, and the date as well if not.
- The font, Gabarito, is part of the build. The browser never contacts a font service.

- Names of Groups, and other text outside a panel, get a panel of their own, because the background may be any image.
- Deleting asks for confirmation in a dialog of Varanda, except where it can be undone, and errors appear next to the action that caused them.

### Motion

- Motion answers what someone does or shows where something went, and nothing moves only to decorate. The Page therefore opens without an entrance and the search filters at once, because both happen many times a day, and nothing repeats in a loop.
- There are three durations, from 100 to 300 milliseconds, all of them [variables](customization.md#variables). For whoever asks their system for less motion they are zero, so everything becomes instant. There is no setting for it, because the system already has one.
- What is pressed only changes color. It never moves or shrinks, because a button that moves while pressed may not be clicked.
- A Service and a Shortcut rise a little under the pointer, and a Status that changes fades to its color, both only on the Page. In the editor and in the preview of a Theme, colors would lag behind whoever is choosing them.
- The menu, the weather, the windows, the panel of the editor and "Deleted" come in with a fade and a few pixels of movement. The menu and the weather also fade out. The others leave at once, because React removes them when they close, and keeping them for a fade would delay whatever comes next.
- The panel of the editor comes in only when none was open. Going from one Block to another repeats nothing, because that is done many times in a row.
- What takes the place of something else, as a tab or a section of the Settings, only fades, so that the place itself stays still.
- Going between the Page, the editor and the Settings, and from one Theme to another, also when the time changes it, is a short crossfade. The frame is the same on every screen, so only what differs is seen changing. It uses the View Transitions of the browser, which can hold a click for as long as the fade lasts. A browser without them changes at once.
- In the editor, what changes place slides there, and so do the Blocks and Services around it, also after Undo and after a deletion. This shows where each one went, which matters because nothing moves while dragging. What is added appears in its place. Pulling an edge slides nothing, because the edge follows the pointer. The lists in the panel do not slide either: they change under the pointer, and an item on its way would be taken for the one to change places with.

## Themes

- Varanda brings four Themes: Morning (light), Afternoon in a light and a dark version, and Night (dark). They cannot be changed. The Administrator creates, edits and deletes custom Themes directly in the Theme section, below a divider, whether or not the Theme changes with the time of day.
- Morning is a beach seen from the porch: the wall is sand, and its openings show sky at the top, sea in the middle and sand below. Afternoon is its sunset, and Night its moonlight.
- Every Theme has the same parts: a scheme (light or dark), a primary color, an accent color, a background and its blur. The background is the cobogó wall (with its wall color and optional top, middle and bottom opening colors), a plain color, a linear or radial gradient of two to four colors, or an uploaded image with a chosen fill mode (cover, contain, stretch, repeat or center) and backdrop color when contained or centered.
- A Theme the Administrator creates also has independent Surfaces for the Header, Groups, Services and Servers, so styling one never leaks into the others. They do not reach dialogs or the fields of the Settings, where reading matters more. The built-in Themes keep theirs opaque.
- The remaining colors are calculated from those, so that text can be read whatever colors are chosen. The colors of the built-in Themes were chosen by eye instead. Red for offline is the same in every Theme.
- One Theme can be used all day, or the Theme can change with the time, which is off by default. A day has from two to four changes, and the Administrator edits the time and the Theme of each. It starts with three: Morning at 06:00, Afternoon (light) at 12:00 and Night at 18:00. They always stand in the order of the day: a new time moves a change to its place, and moving a change gives it the time of the place it is moved to. It moves with its buttons, by dragging its handle or with the arrow keys, because not everyone can drag. The buttons and the keys announce the new place to screen readers. Each lasts until the next, also through midnight. It follows the browser's clock.
- The choice belongs to the installation, not to the browser, and it also applies to the login screen. For that reason the look and its images are public.
- The browser remembers the last look, so that opening the page does not flash another one first.
- A Theme in use, including at another time of day, cannot be deleted.
- A changed name or look, or a chosen file, is not discarded without asking: Cancel, Escape, leaving the screen and reloading ask first, so that a long edit cannot be lost by one key press. Without changes, the editor closes at once.
- The Theme editor is a wide dialog with tabs for the palette, the background and the Surfaces, because one narrow column was too long to work in. On a computer the preview takes the larger side. Save stays clickable with an invalid value and opens the tab that holds it, because the reason could be in a tab that is not in sight.
- The Theme editor has Undo and Redo beside its title, with the same shortcuts and steps as the editor of the Page, so that trying something out is safe. They cover the name, the look, the Theme it starts from and a chosen image file, and end when the editor closes: a saved Theme is not taken back. Undone to the start, it counts as unchanged. The shortcuts do nothing behind a question.
- The Surfaces tab shows the fields of one Surface at a time, because four equal lists of over ten fields each were hard to tell apart. A dot, also read aloud, marks each Surface with a choice of its own, until "Back to the default" removes it. Clicking a part of the preview also opens its fields. The preview is hidden from screen readers and out of reach of the keyboard, so the switcher above the fields does the same. Each part of the Header stands on its own Surface there, as on the Page without a Header background. A choice above the preview switches between Banners and a second view with Tiles, an offline Service and a Group with a background, so a Theme is judged on what the Page will show. That view uses the classes of the Page for its Services, so custom CSS for them reaches it. The small drawings on the Theme cards have no views.
- The Theme editor can apply the shown Surface to all four, or copy one of the others onto it, so a look is set once. Corners without a chosen radius stay unset, so the Header keeps its own usual one. Replacing a Surface with choices of its own, also with "Back to the default", offers Undo beside the fields too until the next change, instead of asking first. The fields of a Surface are grouped as Fill, Border, and Corners and shadow, and blur appears only below 100% opacity, rather than as a disabled slider. The editor of the Page has these fields but not the bulk actions.
- A new Theme starts from a built-in Theme or one of the Administrator's own, chosen in the editor, without extra presets. Choosing another after changing something asks first, and keeps the name. Every Theme card, also those of the built-in ones, has Duplicate, which opens a new Theme with a name no other has. So while the Theme changes with the time, the built-in cards are still listed, without a choice to make. A duplicate shares the image of its source, which is deleted only when no Theme uses it. A copy takes what a Theme is made of, so the colors of a copy of a built-in Theme are calculated and can differ from those chosen by eye.
- A new Theme also offers "Save & use now", which saves the Theme and then the choice of it. The rest of the choice goes as it is saved, so every other unsaved change stays on screen, still unsaved. When choosing fails, the dialog stays open and says that the Theme was saved. Trying again only chooses it, and changes made meanwhile go to that same Theme, so none is created twice. It is not offered while the Theme changes with the time, on screen or as saved, since there is no single Theme to choose. Editing a Theme does not offer it.
- While the background is a built-in wall that nobody changed, switching between light and dark takes the wall of the built-in Theme of the other mode for the same time of day, so a dark Theme does not stand on a light wall. A changed background is never altered.
- An image background can have an overlay: a color with an opacity from 0 to 80%, painted over the image and any backdrop color, so that names and cards stay readable over a busy picture without editing it elsewhere. It is off until the Administrator turns it on, and then starts as black at 40%. It is part of the wallpaper itself, so the Page, the editor, the login screen and the preview all show it. Text on a see-through Surface is measured on the background color as the overlay leaves it. What the image looks like is not known, so readable text cannot be guaranteed there.
- The remaining colors stay calculated and cannot be edited, so that text can still be read. The calculated palette and its contrast are shown in the Palette tab only. Under the preview they made that column taller than a laptop screen leaves for the dialog, so the preview scrolled out of sight.
- Images, including the logo and favicon, are stored in the database, up to 10 MB each, so that a backup is still one file. An image is deleted when a saved change stops using it. One that was chosen but never saved goes the next time the server starts, because until then it may belong to an open editor.
- The variables and names behind the look are a public interface, meant for people who customize their installation. See [Customization](customization.md) and [ADR 0007](adr/0007-public-names-for-customization.md).

## Custom code

- The Settings accept custom CSS and custom JavaScript, so that an installation can be changed as far as its owner wants. See [Customization](customization.md).
- Each kind is a list of pieces with a name and an order, so that one can be changed, moved or removed without touching the rest. A piece is edited in a dialog that keeps what is typed until it is applied, and only then does it join the unsaved Settings. Cancel or Escape discards it, asking first when code was typed, because people expect Escape to cancel, and unfinished pieces should not be kept. Cancelling a piece just added leaves no trace of it. Leaving the screen with typed code not yet applied asks for confirmation too. The Save button of the Settings saves the lists too. All CSS together has a size limit, and so does all JavaScript, both `maximumCodeLength` in the contract. The dialog counts the characters used. Going over is not cut off while typing: it shows an error, and Save sends nothing and leads to it, because a silent cut would lose code.
- The CSS applies to every screen except the Settings, at `/settings` and every address below it, so that a mistake can always be undone there. Without a session, those addresses show the login form without leaving them, also without the CSS. Otherwise CSS that hides the login form would lock the Administrator out.
- The JavaScript runs only on the Page: never on setup or login, where the password is typed, nor in the Settings. Nor does it run for Visitors. Code that started cannot be stopped, so leaving the Page loads a new document when some has run.
- These limits protect from mistakes, not from malice: the JavaScript can do anything the logged-in Administrator can, and the Settings say so next to the list.
- The CSS is public, because the login screen uses it. The JavaScript is sent only after login, since it may hold keys to other services.

## Export and Import

- An Export is one JSON file with the whole Configuration, images included, so that it recreates an installation without anything else and without the internet. One large wallpaper makes it several megabytes long.
- Private values such as addresses, the city and the custom JavaScript are in it, because a copy without them would not be complete. The Settings say to keep it private. It has no password of its own, so that it stays simple and readable.
- The passwords for Glances are not in it, nor the password of the Administrator, so that a leaked file does not open anything. A Server that had one is marked as missing it, and says so on the Page until it is typed again or given up. The keys and logins of Integrations follow the same rule: a Service that had one is marked as missing it, and the dialog of the Import names those Services.
- The Administrator's own Integrations are in it, also those that no Service uses, and an Import holds them to the same rules as any other definition. The ready-made ones come with Varanda, so only their names are there, in the Services that use them.
- An Import forgets the stored passwords, keys and logins too, even for Servers and Services that are also in the file. The file could name another address, which would then receive them.
- An Import replaces everything at once. Any mistake in the file refuses all of it, and nothing changes. The server copies the database first.
- The way back is an Export of the current Configuration, which the dialog offers before replacing it. The copy of the database is for emergencies, because putting it back needs a terminal, but only that copy has the passwords.
- The networks without login are in the file, but belong to the place where it was made. The dialog lists them and can leave the current ones as they are.
- Whoever imports stays logged in, and their password does not change.
- The dialog warns about JavaScript in the file, because it runs with the login of the Administrator.
- The file says which format it has. A newer Varanda accepts older ones and fills in what they lack. An older Varanda refuses newer ones, because it would silently lose what it does not know.
- Exporting waits until the changes in the Settings are saved or discarded, because the file only has what is saved. Importing waits too, because the unsaved changes would be lost.

One Theme can also leave in a Theme File, so that it is shared without sharing the installation:

- It holds what the Administrator decided in that Theme and its image, and nothing else of the Configuration: no addresses, custom code or other settings, and not even the identifiers used inside Varanda. The image goes as it was uploaded, so a photo keeps what the camera wrote in it, which can include the place.
- Only the Themes the Administrator created have one. Every installation already has the built-in ones, and duplicating one of them gives a Theme that can be exported.
- Importing it always adds a new Theme with an image of its own, also when another has the same name. It replaces nothing and does not change the Theme in use, so trying a file from someone else is safe. Like creating a Theme, it is saved at once and does not touch the other unsaved changes. It requires login.
- It has a format number of its own, called `themeFormat`, because the Configuration changes more often than a Theme. The different name also keeps an Export from being taken for a Theme, or the other way around. A newer format is refused.
- A file that is wrong, too new or larger than 14 MB is refused whole, saying which. That size fits the largest image that can be uploaded, 10 MB, and the image is held to the same types and limit as an upload.

## Status checks

- Checks use HTTP or HTTPS only. Any response below 500 means online: a 401 or 404 still proves the server is answering.
- A Service may define a Check Address. Without one, its link is checked.
- Checks run every 60 seconds by default, adjustable from 10 seconds to 1 hour for the whole installation, and time out after 10 seconds.
- A Service goes offline after 2 consecutive failures, so one network hiccup raises no false alarm. Its Status is unknown until a Check settles it.
- Accepting an invalid certificate is a per-Service option, off by default. Self-signed certificates are common on homelab devices such as Proxmox and routers.
- The latest results stay in memory. Only a change of Status is saved, with the time it happened, so it survives a restart. Saving every result, or a history of them, would mean constant writes, which wear out SD cards.
- A saved Status belongs to the address that was checked. When the address changes, the Status is unknown again. When checking is turned off, it is forgotten.
- A new Service is checked right away, without waiting for the next round.
- Redirects are not followed: answering with one already proves the server is working.
- The browser polls the API every 30 seconds, or every 5 while a Status is unknown. With Checks a minute apart, WebSocket or SSE would add complexity without a visible gain.

## Continuous integration and releases

GitHub Actions runs lint, type checks, all tests and the image builds on every pull request and on `main`. A SemVer tag runs them again and then publishes the image to GHCR.

## First version

Done: organized links in resizable Blocks, figures of servers, a Header to arrange, the weather, status with latency, one Administrator, Open Networks, search, the visual identity, Themes, custom code, Service icons, Export and Import, Theme Files.

Still to build: the richer Page below.

Planned for the Page:

- An Integration is a definition in JSON, never code, so that one from a stranger can be read before it receives a key. See [ADR 0009](adr/0009-integrations-are-data-not-code.md). The format and its rules are in `packages/contract/src/integrations.ts`. The server stores the Integration of a Service and the time between two questions, and the API lists the Integrations, tests one before it is saved and gives the figures of a Service. It also creates, edits, duplicates and deletes those of the Administrator, and tries a definition that is still being written. `/settings/integrations` chooses the time between two questions (saved with Settings' single Save button) and lists ready-made and Administrator Integrations below a divider, where each Integration saves on its own and Delete is disabled while any Service uses it, naming those Services. A form creates and edits the definitions, as described below. Each answer of a test, live or pasted, is shown as a tree, from which the expressions can be chosen instead of written: a value fills the expression field that had the focus, or becomes a figure with a suggested unit; an array is counted or becomes the list, whose title, detail and progress are then chosen inside one of its items. Planned: what each expression reads while it is typed, and a preview of the Banner. A Banner shows the figures and the list, and the panel of a Service in the editor chooses and tests the Integration.
- The panel of a Service shows a stored key as not sent once the origin or the Integration differs from what is saved, without removing it from the draft, so that Undo or typing the old address back brings it back. The server forgets it only when the Page is saved.
- Removing a stored key or login leads the focus to its field, the first one of a login, because the button that had it goes away and a new value is typed there.
- A test comes before what is shown in that panel, with each value beside the checkbox that hides it. When the saved Integration failed on its last read, the panel explains why and how to fix it before Test is pressed, and testing the saved connection updates the Banner right away. While what reaches a Service differs from what is saved, its Banner in the editor asks for nothing, because Varanda only knows the saved one.
- The server asks a Service only while someone looks, once for everybody, and never more often than the time chosen in the Settings. Figures stay in memory. After a failure the last ones are still shown, until they are older than three of those intervals. A failure never changes the Status, because a wrong key does not mean that the Service stopped.
- Every route is asked below the address of the Service, at its Check Address when it has one, and its base path stays, as in `http://host/sonarr`. An extra field is encoded before it fills in a route, and the result is checked again: a value with a slash, `..`, a percent sign or an `@` in front is refused. The key goes along with each question, so a redirect is a failure and is never followed.
- A 401 or 403 means a wrong key. A 408 or 429 means the Service cannot answer right now, so the message asks to wait and to correct nothing. Any other 4xx means the Service is running but the extra fields or the address are wrong, so the message points at those. A 5xx counts as not answering, because it often comes from a proxy in front of a Service that is down.
- The routes are asked one after the other, each with 10 seconds, and the first one that fails ends the reading. Asked together, a wrong key would be refused up to five times at once, which is enough for Fail2ban or CrowdSec to block Varanda. For the same reason Varanda does not ask again after a 401 or 403 until the key or login, the address, an extra field, the choice about certificates or the Integration changes, or until a test of what is saved gets past the refusal. This is kept in memory, so a restart tries once more.
- A stored key, or each credential of a login, belongs to an origin and an Integration, with its routes and the place where the key goes. The rest of this rule says "key" for both. A test before saving uses it only when all of these are the same, and is refused otherwise. Saving the Page with another origin or Integration forgets the key and marks it as missing. A Server refuses that instead, but the address of a Service changes for reasons that have nothing to do with its key, and refusing would hold up the whole Page. What counts is the address that is asked, so changing the link keeps the key while the Check Address stays.
- Pi-hole and Nginx Proxy Manager have no key: they exchange a login for a token that ends. Varanda has code for each of these two logins, in `adapters/session-logins.ts`, and a ready-made definition names one with `"key": { "kind": "session", "login": "pi-hole" }` or `"nginx-proxy-manager"`. The contract refuses the name in any other definition, and says in `sessionLogins` what each asks for: Pi-hole a password, and Nginx Proxy Manager an email and a password. The panel of a Service shows those fields in place of the key.
  - The token stays in memory and is used until it is refused. Varanda then logs in once more and asks again, so an ended session is not seen on the Page. When the new token is refused too, or the login itself, the pause above applies. A login that could not be answered, or was told to wait, is tried again at the next question.
  - Pi-hole allows 16 sessions at a time, and each ends after 30 minutes without use. For that reason a failure to answer does not discard the token, a test logs out when it is done unless its session is kept, and so does a Service whose address, login or Integration changed. When Varanda stops, its session is left to end by itself.
  - A test always logs in, instead of using the token of what is saved, because an old token says nothing about the password. When a test of what is saved works, its session replaces the one before it, which is ended, because the one before it may be why the Administrator tests.
  - Nginx Proxy Manager answers a wrong password and a token that ended with a 400 since version 2.13, and with a 401 before, so for it a 400 counts as a refusal too. This was seen in versions 2.17.1 and 2.12.6, and the login of Pi-hole in 6.7.
  - Nginx Proxy Manager answers a token signed with other keys, as after it was installed again without its `/data/keys.json`, with a 500, which it also does when something else is wrong. This too was seen in versions 2.17.1 and 2.12.6. After a 500, Varanda therefore logs in once more, but only when the token had worked since its login, so a 500 that a new token does not solve does not lead to a login at each question. The old token is kept until a login works, so while the login cannot be answered either, both are tried at each question. No answer at all, or a 502, 503 or 504 of a proxy, is never a reason to log in again.
  - A second factor cannot work, because nobody is there to type it. Pi-hole has app passwords for that, which skip it. Nginx Proxy Manager needs an account without it.
- When asking fails, the log has the route as the definition has it, without its query, and the reason. The address, the key, the login, its token, the extra fields and the answer are never in it.
- Each reading of the answers runs in a worker thread of its own, which starts in about a tenth of a second and leaves nothing behind for the next one. It gets the text of the answers, up to 10 MB each, and the expressions, but never the key, the login, the extra fields or the environment. It reads the JSON too, because 10 MB of it would hold up the server. The expressions have one second, counted from when the JSON was read, and the thread has 256 MB, enough for five answers of the largest size.
- A figure that is missing or has the wrong type fails the whole reading as "the answer changed", so that it never looks like a zero. A number in quotes is text: an expression converts it with `to_number`. An expression that cannot be read is told apart, because then the definition is what has to change.
- Rows can differ from each other, so the list is less strict: a row without a title is left out, and a detail or progress that does not fit is only missing. The rows that remain are counted among those with a title.
- A percentage is rounded for display, but anything below 100 stays at 99% at most, because a download at 99.9% is not finished.
- A Visitor learns which Integration a Service has, because the browser needs to know that there is something to ask for. The key or login, the extra fields, what is hidden and why something failed stay with the Administrator. A Tile shows no figures, so for a Visitor it has no Integration.
- The ready-made Integrations are Bazarr (`1.6.3`), Cleanuparr (`2.11.5`), Jellyfin (`10.10.0`), Nginx Proxy Manager (`2.17.1`), Pi-hole (`6.7`), Portainer (`2.21.0`), Prowlarr (`3.2.1`), qBittorrent (`5.2.0`, which supports API key headers), Radarr (`7.1.2`), RomM (`5.5.2`), Seerr (`3.5.2`) and Sonarr (`4.0.20`), defined in `apps/server/src/integrations/ready-made/` and registered in `ready-made.ts` alongside their tested versions. All five `*arr` Services, Seerr and Cleanuparr accept their API key in a header (`X-Api-Key`, or `X-API-KEY` for Bazarr) without HTTP Basic authentication. RomM accepts Client API Tokens (`rmm_...`, created in its web interface with `roms.read` and `platforms.read` scopes) in `Authorization: Bearer {key}` without requiring HTTP Basic authentication. Pi-hole and Nginx Proxy Manager use their built-in session logins. Radarr has no lighter count endpoint than `/api/v3/movie?excludeLocalCovers=true` (~2.2 KB per movie without file metadata, fitting roughly 2,000–4,500 movies within the 10 MB answer limit). Adding another Integration must stay pure JSON data.
- The keys and logins used by Integrations are stored in the database, never sent back to the browser and left out of an Export, like the passwords for Glances. The email of a login follows the same rule as its password.
- The Administrator's own Integrations are in the database, each with a UUID, and are listed after the ready-made ones. The two are used in the same way. Whether one was created here or imported is kept when it is edited or duplicated, because it tells who wrote the routes.
- A ready-made Integration is never edited or deleted, only duplicated, because the next version of Varanda may bring another definition of it. The copy gets a name that no other Integration has. A copy of Pi-hole or Nginx Proxy Manager has no login, because only a ready-made one can name a login with a session ([ADR 0009](adr/0009-integrations-are-data-not-code.md)). As it is, it only works where the program asks for none.
- An Integration in use cannot be deleted, and the refusal names the Services that use it. The check and the deletion are one transaction, so a Page saved in between cannot be left without its Integration.
- Editing the routes of an Integration in use, or where its key goes, forgets the stored key of every Service that uses it and marks it as missing, in the same transaction. The key was given for the routes as they were. Any difference in the routes counts, also a new name or order, which is the same rule that a test before saving follows. When the new definition needs no key, there is nothing left to ask for. An edit of the name, the figures or the list keeps the keys. Values of extra fields that the definition no longer has are removed, since they would count against how many a Service can have.
- A definition being written can be tried in two ways, and neither saves or logs anything. One asks an address with a key that was typed for the test. It follows every rule for routes and keys, and cannot use the key of a Service, which was not given for this. The other reads answers pasted by hand and asks nothing. Both read in the same worker, with the same limits. They also accept a definition that shows nothing yet, because its figures are chosen from the answers.
- What they read comes back as a Banner would show it, and says which figure failed and why. When something fails, each part is read again by itself, because one expression that never ends would otherwise hide which one it was.
- The form that creates and edits an Integration follows the [Theme editor](#themes): a wide dialog with tabs, Undo and Redo, saved by itself, and Cancel, Escape and leaving ask before changes are lost. The test stands beside the tabs, so that the answers can be read while an expression is written. The figures show only their names until one is opened, because a dragged figure would otherwise have to pass over fields taller than the window.
- What is typed to test is no part of what the form edits. So it can never reach what is saved, Undo leaves it alone, and it goes away when the form closes. The form says that none of it is saved and that it never uses the key of a Service. A figure still without a description can already be tested, and one without an expression is left out of the test.
- When a tested definition changes, the values read are taken away, because they were read by another one. The answers stay, because the next expression is written from them. Only their first 20,000 characters are shown, since an answer can have 10 MB.
- Saving an edit of an Integration in use asks first when the routes, the way the key is sent or the extra fields changed. The question names the Services and says what each will need, such as its key again. It also asks while it is not known which Services use it. Other edits are saved at once.
- The Administrator writes each description, label and help once, for every language. A copy of a ready-made Integration keeps its translations, and only a text that is changed becomes a single one.
- A new figure gets a random identifier, which is not shown. It is what a Service remembers when it hides a figure, so it must not follow the description or the order.
- What a Service chose is in a table of its own, with the name of the Integration and without a foreign key, because the ready-made definitions come with Varanda and are not in the database. A name that no definition has is treated as no Integration when its figures are asked for.

Out of scope: container discovery ([ADR 0003](adr/0003-no-docker-socket-access.md)), multiple users and SSO.
