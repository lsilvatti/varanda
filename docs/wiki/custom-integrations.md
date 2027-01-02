# Creating and Sharing Integrations

If you run a homelab program that is not among the [16 ready-made Integrations](./integrations.md)—or if you want different figures on a ready-made Banner—you can create, duplicate, test and share Integrations directly in the browser under **Menu → Settings → Integrations** (`/settings/integrations`).

An Integration in Varanda is pure JSON data, never executable plugin code: it describes how a key is sent, up to five read-only `GET` routes, and [JMESPath](https://jmespath.org) expressions that pick up to four figures and an optional list from the JSON answers.

> [!NOTE]
> Actions in **Settings → Integrations** (_Create_, _Edit_, _Duplicate_, _Import_, and _Delete_) save immediately on their own—you do not need to press the top **Save** button. An Integration currently attached to one or more Services cannot be deleted until those Services switch to another Integration or _None_.

## Starting from scratch or duplicating a ready-made one

- **Duplicate a ready-made Integration**: find any built-in Integration in the **Ready-made** list and press **Duplicate**. Varanda creates an editable copy under **Your Integrations** (keeping its English and Portuguese labels until you edit them).
  - _Note_: Pi-hole and Nginx Proxy Manager use built-in session logins that custom definitions cannot invoke, so duplicating either one resets its authentication to **No key**.
- **Create from scratch**: press **Create an Integration** to open the wide visual editor with **Undo** and **Redo** in the dialog header.

## 1. Configuring the connection

In the **Connection** tab:

- **Integration name**: the name shown in the Block catalog and Service panel.
- **How the key is sent**:
  - **Header**: header name (such as `X-Api-Key` or `Authorization`) and header value pattern containing `{key}` once (such as `{key}` or `Bearer {key}`). Headers that disguise requests (such as `Host`, `Cookie`, `Forwarded` or `X-Real-IP`) are refused.
  - **In the address**: query parameter name (such as `apikey`).
  - **No key**: for read-only endpoints that require no authentication.
  - _(The actual secret key is never stored inside the Integration definition—each Service supplies its own key on the Page.)_
- **Extra fields** _(up to 3, optional)_: per-Service parameters that vary between instances, such as an environment or server ID. Give the field an identifier (for example `serverId`), a label, optional help text, and an optional default value, then reference `{serverId}` inside any route path.
- **Routes** _(1 to 5)_: each route has a short identifier (such as `stats` or `queue`, used at the start of expressions) and a relative `GET` path starting with `/` (such as `/api/v1/status`), which must return JSON.

## 2. Testing live or with pasted JSON

Beside the tabs sits the **Test** panel. Nothing you type in the Test panel (test URL, test API key, test extra fields, or pasted JSON) is ever saved with the Integration, and Varanda never uses keys stored on your existing Services for draft tests.

Choose **Answers come from**:

- **A Service**: enter a reachable test address and temporary test key, then press **Test** to fetch real JSON responses.
- **Pasted JSON**: paste sample JSON responses directly—useful when designing an Integration offline or from API documentation without touching a running server.

## 3. Picking figures and lists with the Answer Tree

Once test answers are loaded, Varanda renders each JSON response as a keyboard-accessible **Answer Tree** alongside live evaluation:

- **Click (or press `Enter`/`Space` on) any primitive value** in the tree to add it as a new figure with an automatically suggested unit—or select an expression field first to fill that field directly.
- **Click any array** in the tree to choose between **Count its items** (`length(...)` figure) or **Use it as the list** (then expand an item inside that array to pick each row's **Title**, optional **Detail**, and optional **Progress** bar).
- **Live feedback and Banner preview**: as you type or reorder figures (`Number`, `Percentage 0–100`, `Percentage 0–1`, `Bytes`, `Bytes per second`, `Duration in seconds`, or `Text`), Varanda re-evaluates your expressions live against the active test answers, displays each formatted value or plain-language hint next to its field, and updates a real **Banner preview** right in the dialog.
- **Expression syntax help**: expand **Expression syntax** inside the _Figures_ or _List_ tab for ready-to-adapt JMESPath examples (_Field access_, _Count items_, _Filter items_, _Sum values_, and _Combine routes_) written with your draft's own route names.

> [!IMPORTANT]
> If you edit an Integration that Services on your Page already use and change **its routes** or **how its key is sent**, Varanda warns you before saving and forgets the stored keys on those Services—because their keys were authorized only for the previous routes. Editing names, figures or list expressions keeps all stored keys intact.

## Sharing and importing Integration Files

Every custom Integration under **Your Integrations** has an **Export** button that downloads a portable `.json` **Integration File** (up to `128 KB`).

- **Safe to share**: an Integration File holds only the definition (name, key placement, extra field definitions, routes, figures and list). Your Service URLs, API keys, and extra field values are never part of it. Check that you did not write anything private inside a default value, query string or label before publishing it.
- **Mandatory security review on Import**: pressing **Import Integration File** in `/settings/integrations` never runs or saves anything silently. It opens a review dialog showing the name (automatically numbered if taken), where the key will be sent, every extra field, **every `GET` route path uncollapsed**, the figures and list summary, and an expandable view of the raw JMESPath expressions.
- **Why you should read the routes**: while Varanda only ever sends `GET` requests and isolates expressions, no automated check can guarantee that a poorly designed third-party program never performs an action on a `GET` URL. Verify that every route path is a read-only status endpoint before clicking **Import Integration**.

> [!TIP]
> Built a great Integration for a popular self-hosted app? Export its Integration File and propose it as a built-in ready-made Integration through the **Ready-made Integration** issue template on Varanda's GitHub repository!
