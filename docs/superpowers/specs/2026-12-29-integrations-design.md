# Integrations: design

Status: planned, reviewed by the maintainer on 2026-12-29. Nothing here is built.

Points marked **(proposal)** were not decided by the maintainer one by one. They are open to change in the review.

## Intent

A Service on the Page shows figures from the program behind it, such as downloads in progress, without opening it. Varanda brings a good number of Integrations ready to use. Whoever runs something else creates an Integration in the browser and shares it, without waiting for a release.

The problem to solve is the difference between one API and the next. Homepage solves it with code: 50 of its 165 widgets have their own way of reaching the API, and its Custom API widget can do much less than the built-in ones. Varanda standardizes **what comes out** instead: every Integration gives figures and, optionally, one list.

## Goals

- Adding an ordinary Integration takes a form, not code.
- Ready-made Integrations and those of the Administrator use the same format and can do the same, except for logins with a session.
- An Integration from a stranger can be read, understood and tested before it receives a key.

## Non-goals

- Actions, such as pausing a download.
- Charts, images, links or free layouts.
- A catalog downloaded from the internet, or Integrations that update themselves.
- JavaScript in an Integration.
- YAML. Configuration is made in the browser ([ADR 0001](../../adr/0001-database-is-the-only-configuration-source.md)), and the shared file is JSON like the Export.

It would be a failure if most Integrations needed an expression written by hand, or if Varanda called an imported file "safe".

## What the Administrator sees

```
qBittorrent                       ● online
 3 downloading   12 stopped   8.4 MB/s
 ─────────────────────────────────────
 ubuntu-26.04.iso      ▓▓▓▓▓▓░░  74%
 debian-13.iso         ▓▓░░░░░░  21%
```

- Up to 4 figures, each with a description, and one list of up to 5 rows. A row has a title and, optionally, a detail and its progress. When there are more rows, the list says how many.
- Only a Banner shows them, because a Tile has no room.
- In the panel of the Service, the Administrator chooses the Integration, types its key and any extra field, tests it, and can turn off each figure and the list.
- Visitors see what the Page shows, as with everything else on it. They never receive the key, the routes, the extra fields, or what was turned off.

### The editor

A section of the Settings lists the ready-made Integrations and the Administrator's own, as the Theme section does. The Settings are due for a review of their navigation, where Integrations may get a tab of their own. That review is separate work, and this section must not depend on it.

```
Name     qBittorrent
Header   Authorization: Bearer {key}

Route    /api/v2/transfer/info        [Test]
┌ Answer ───────────────────┐   Figures
│ dl_info_speed: 8400000  ← │   Download | bytes/s | 8.4 MB/s
│ up_info_speed: 120000     │   + add
└───────────────────────────┘
```

- "Test" shows the real answer of the API. Clicking a value fills in the field that leads to it. The Administrator writes the description and chooses the unit.
- Clicking a list offers to count its items or to show it as the list.
- What a click fills in is already an expression. Whoever needs to filter or calculate edits that same field, with the documentation beside it. There is one mechanism, not a simple mode and an advanced one.
- Ready-made Integrations cannot be changed. They can be duplicated, and the copy can.
- An Integration in use cannot be deleted.
- Each one is saved by itself, like a Theme. **(proposal)**

## The definition

An Integration is data. It is separate from the Service: two Services can use the same one, each with its own address and key.

| Part         | Rule                                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------ |
| Format       | A number. A newer one is refused, as in the Export                                                                 |
| Name         | Shown in lists                                                                                                     |
| Key          | Sent in a named header, with a pattern such as `Bearer {key}`, in a named query parameter, or not needed           |
| Extra fields | Up to 3 values asked for in the Service, such as the environment of Portainer. Each is used in a route as `{name}` |
| Routes       | Up to 5, each with a short name. Always `GET`, always JSON                                                         |
| Figures      | A stable identifier, a description, an expression and a unit                                                       |
| List         | An expression for the rows, and one each for title, detail and progress                                            |

- Expressions see the answers of all routes together, by the name of the route. Sonarr, for example, may need its series to name what is in the queue.
- The units are a closed list: number, percentage (0 to 100), fraction (0 to 1), bytes, bytes per second, seconds and text.
- A description is one text, or one for each language. Ready-made Integrations have English and Portuguese.
- The numbers above are limits against abuse, not targets. **(proposal)**

### Expressions

The language is JMESPath, through `@jmespath-community/jmespath`, because users write and share the expressions. A trial with invented data compared three:

| Language           | Count, sum, filter, join two answers | Against it                                                                                                                      |
| ------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| JMESPath Community | All four                             | Joining is verbose                                                                                                              |
| JSONata            | All four, easier to read             | Critical advisories for running code from an expression, fixed in 2.2.1. An endless expression blocked the process in the trial |
| CEL                | Counted and filtered                 | No sum without an extension                                                                                                     |

In JMESPath an expression can define neither loops nor functions. No advisory was found for it, which does not prove that it is safe, so the limits below apply anyway. Changing the language later would break every shared Integration.

## Reading the API

- The server asks, never the browser, and only while someone has the Page or the editor in sight. One request serves everybody. Nothing read is saved.
- The Administrator chooses how often it asks, never more than once every 10 seconds. The Settings offer recommended values. One choice serves the whole installation, like the time between Checks, with 10 seconds, 30 seconds (the default), 1 minute and 5 minutes. **(proposal: the scope and the values above the minimum)**
- Figures older than three times that interval are not shown, because they would pass for current ones. **(proposal)**
- It uses the Check Address when there is one, otherwise the link, because a public link may lead to the login of a proxy. It follows the Service's choice about invalid certificates.
- A failure never changes the Status: a wrong key does not mean that the Service stopped. The figures become a dash, and the panel says why:
  - the key is missing or was refused
  - the API did not answer, or redirected
  - the answer changed: a value is missing or has the wrong type. This is never shown as zero.
- In a row, only the title is required. A missing detail or progress is left out. An empty list is a valid answer.

### Logins with a session

Pi-hole and Nginx Proxy Manager exchange a password for a temporary token. Varanda has code for that, which only ready-made Integrations can name. A file that asks for it is refused. The token stays in memory and is used until it is refused. After a wrong password Varanda does not try again until the password changes, so that it does not lock the account.

## Security

There is no code in an Integration to scan. The danger is a valid definition that asks for the wrong thing.

| Risk                                         | Rule                                                                                                                                                                                                         |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The key goes somewhere else                  | A route is a path below the address of the Service. The final address is compared again after the extra fields are filled in. `..`, `//`, `\` and a full address are refused, and redirects are not followed |
| The key leaks                                | It is stored like the password for Glances: never sent back to the browser, logged, or put in an Export or a shared file. Expressions cannot read it. Logs leave out the query                               |
| A request causes an action                   | Only `GET`. This is not enough, because some APIs act on `GET`, so the routes are shown before use                                                                                                           |
| A secret from the answer appears on the Page | The values are shown before saving                                                                                                                                                                           |
| Varanda freezes                              | Answers and expressions have a maximum size. Expressions run in a worker thread that is stopped after 1 second and has a memory limit. Proposed maximum: 10 MB for each answer **(proposal)**                |
| Something is injected into the Page          | Results are text and numbers. Never HTML, links or images                                                                                                                                                    |
| A request is disguised                       | An Integration names one header, for the key. `Host`, `Cookie`, `Content-Length`, `Transfer-Encoding`, `Connection` and those starting with `X-Forwarded-` are refused                                       |

The worker protects from slow expressions. It is not a sandbox for hostile code.

The key belongs to an address and an Integration. When either changes, it is asked for again.

## Sharing

An **Integration file** is one definition as JSON. It is not an Export, which holds the whole Configuration. It has no key, address or value of an extra field.

Importing:

1. The whole file is validated. One unknown property or broken rule refuses all of it, with the reason.
2. A summary says what it will do: where the key goes, every route, and what it shows.
3. The Administrator accepts it. It joins the list as "Imported" and contacts nothing.
4. Requests start only when the Administrator tests it or uses it in a Service.

- Importing never replaces an Integration that exists. It adds another.
- Every Integration says where it came from: Varanda, created here, or imported. None is called "safe" or "verified".
- The Administrator's own Integrations are part of the Export. An Import applies the same rules to them, and Services that had a key are marked as missing it.

Contributing:

- An issue form asks for the Integration file, the version of the program and an example answer with private data removed.
- The CI validates each ready-made Integration with the rules used for importing, and compares its result with the example answer. It runs contributions without access to secrets.
- A person reviews the routes, because no rule can tell which `GET` causes an action.

## Ready-made Integrations

First set:

| Access                 | Services                                                                                        |
| ---------------------- | ----------------------------------------------------------------------------------------------- |
| Key                    | Sonarr, Radarr, Prowlarr, Bazarr, Seerr, Jellyfin, qBittorrent (5.2 or later), RomM, Cleanuparr |
| Key and an extra field | Portainer                                                                                       |
| Login with a session   | Pi-hole, Nginx Proxy Manager                                                                    |

- Each is tested against the real program before it is included, and records the version that was tested. One nobody tested is a broken promise.
- Maintainerr and TeamSpeak 6 are candidates, once their APIs are confirmed.
- Others, such as Immich and Nextcloud, can come as contributions.
- Homepage helps to find routes. Its code is not copied.

## Order of work

Each step is a delivery of its own, with its own plan.

1. **The format and its security rules**, proved with qBittorrent (figures and list), Jellyfin (filter and calculated progress) and Portainer (extra field). If one of them needs code of its own, the format is reviewed before going on.
2. **The rest of the first set**, including the login with a session.
3. **The editor** with the live test. It is finished when someone can create an Integration for a Service that has no ready-made one without editing a file.
4. **Sharing**: copying, importing, the issue form and the CI rules.

The validation of step 4 already exists in step 1, because ready-made Integrations follow it too.

## Approaches considered

| Approach                                                    | For                                                | Against                                               |
| ----------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------- |
| **Definitions as data, with code only for logins** (chosen) | One format for everybody, easy to review and share | The format must be right early                        |
| Code for each Service                                       | Covers any API                                     | Everything depends on a release and on the maintainer |
| Clicks only, without expressions                            | Simplest                                           | Filters and calculated progress would need code       |
| Plugins in JavaScript                                       | No limits                                          | Code from strangers beside every key                  |

## To confirm with real answers

- The exact routes and fields of every Service in the first set.
- Whether the key of Bazarr and of RomM can go in a header.
- Whether 10 MB is enough for a large Radarr library, or a lighter route exists.
- How many sessions Pi-hole keeps open.

## Left to the builder

Names in code, tables, the component structure and where the ready-made definitions are stored, within [ADR 0004](../../adr/0004-core-logic-owns-its-interfaces.md) and `docs/development.md`. The Export gets a new format.

When step 1 is built, "Integrations are data, not code" becomes an ADR, `GLOSSARY.md` gains "Integration file" and mentions the list, and "First version" in `docs/architecture.md` names this set.
