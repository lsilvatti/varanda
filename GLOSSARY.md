# Varanda

A self-hosted homepage for homelabs: one page that lists what runs on the network and shows whether it is up.

## Language

**Varanda**:
This product, the homelab homepage. The name is Portuguese for "porch", and stays untranslated in every language.
_Avoid_: Porch, veranda, dashboard

**Administrator**:
The single person who owns a Varanda installation and may change its Configuration.
_Avoid_: User, owner, account

**Open Network**:
A network, such as the one at home, from which Varanda needs no login: everyone on it sees the whole Page. Changing anything takes the Editing Password there too. The Administrator lists them.
_Avoid_: Trusted network, whitelist, LAN

**Editing Password**:
What unlocks editing and the Settings for as long as the page stays open, wherever it is opened from. It is the password of the login until the Administrator chooses another.
_Avoid_: PIN, admin password, second factor

**Page**:
The arrangement of the Header, Groups, Services and Servers that people see when they open Varanda. An installation has one.
_Avoid_: Dashboard, board, home

**Service**:
Something on the homelab that the Administrator lists on the page, always with a link. Whether Varanda watches its Status is optional.
_Avoid_: App, application, bookmark, item

**Group**:
A named section of the page that holds Services. Every Service belongs to exactly one Group.
_Avoid_: Category, folder, section, tag

**Block**:
A part of the Page that the Administrator can move and resize. It is either a Group or a Server. Its width is counted in columns.
_Avoid_: Widget, panel, section

**Server**:
A machine of the homelab whose Figures the Page shows. What runs on it is a Service, and Varanda's own process is "the server", in lower case, only in the technical documents.
_Avoid_: Host, node

**Figures**:
What a Server or a Service says about itself in numbers, such as how much of its memory is in use.
_Avoid_: Metrics, statistics, stats

**Header**:
The top of the Page. Its parts are the logo and name, Shortcuts, search, clock and weather, and the Administrator decides which are shown, in which order and how they look.
_Avoid_: Toolbar, navbar, top bar

**Shortcut**:
A small link in the Header to a Service that is also in its Group.
_Avoid_: Favorite, bookmark, pin

**Surface**:
What a Group, a Server, a Service or a part of the Header stands on: its color, opacity, blur, border, corners and shadow. A Service takes what it does not set from its Group, a part of the Header from the Header, and those two from the Theme.
_Avoid_: Style, card, skin

**Banner**:
The larger of the two ways a Service can appear on the Page: its icon, name and Status, plus the figures, and the list, from its Integration when it has one. Its Size says how much it takes of its Group.
_Avoid_: Widget, card

**Size**:
How much of the matrix of a Group a Banner takes: Small, Medium, Large or Wide. Automatic, which depends on what the Banner shows and on whether its list is empty, until the Administrator chooses one.
_Avoid_: Format, scale, span

**Tile**:
The smaller of the two ways a Service can appear on the Page: a square with its icon, and its name below.
_Avoid_: Cube, bookmark

**Integration**:
Varanda's knowledge of how to read figures, and optionally one list, from one kind of Service, such as the number of films in Jellyfin. It is data, not code, and has no address or key of its own: those belong to each Service that uses it. Ready-made ones come with Varanda, and the Administrator can add others.
_Avoid_: Plugin, widget, connector

**Status**:
What Varanda currently believes about a Service: online, offline, or unknown when no Check has settled it yet.
_Avoid_: Health, state, uptime

**Check**:
One attempt by Varanda to reach a Service. Checks determine its Status.
_Avoid_: Ping, probe, health check

**Check Address**:
Where Varanda sends Checks, and asks for the figures of an Integration, when that differs from the link people open, such as an internal address behind a public one.
_Avoid_: Internal URL, ping URL

**Configuration**:
Everything the Administrator has set up in Varanda. Observed facts, such as Status, are not part of it.
_Avoid_: Settings file, config file

**Settings**:
The part of the Configuration that is not on the Page, such as the time between Checks.
_Avoid_: Preferences, options

**Theme**:
A named look for the whole installation: background, colors, blur, a light or dark scheme, and the Surface of the Header, Groups and Services. Some come with Varanda, and the Administrator can create others.
_Avoid_: Skin, style, palette

**Identity**:
The name, logo, favicon and language an installation shows. Until the Administrator changes them, the first three are Varanda's own and the language is that of the browser.
_Avoid_: Branding, brand, profile

**Custom Code**:
CSS and JavaScript the Administrator writes to change an installation beyond what a Theme can.
_Avoid_: Plugin, extension, script

**Setup Code**:
A temporary code that proves the person creating the Administrator password controls the installation.
_Avoid_: Install token, activation key

**Export**:
A portable file holding a complete copy of the Configuration, used for backup or to move to another installation. It never contains passwords, active logins, or the keys and logins used by Integrations.
_Avoid_: Backup, dump

**Import**:
Replacing the entire Configuration with the contents of an Export. Nothing from the previous Configuration is merged in.
_Avoid_: Restore, merge

**Integration File**:
A portable file holding the definition of one Integration, used to share it. It has no address, key or value of any Service. Importing it adds a new Integration, unlike an Import.
_Avoid_: Integration export, template, plugin

**Theme File**:
A portable file holding one Theme and its image, used to share it. Importing it adds a new Theme, unlike an Import, which replaces the Configuration.
_Avoid_: Theme export, theme pack
