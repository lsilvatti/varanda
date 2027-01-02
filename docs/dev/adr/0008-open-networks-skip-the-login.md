# Open Networks skip the login

Partly superseded by [ADR 0010](0010-no-read-only-access.md): nobody is a read-only Visitor any more, and [ADR 0011](0011-editing-asks-for-a-password-everywhere.md) says what changing something takes. How an address is judged still holds.

The Administrator wants the Page to open at home and on Tailscale without a password, while Varanda is also reachable from the internet through Cloudflare and Nginx Proxy Manager. Viewing therefore requires login, except from the networks the Administrator lists. Changing anything requires login everywhere. There is still one Administrator with a password, and multiple users and SSO stay out of scope.

[ADR 0002](0002-viewing-requires-login-by-default.md) rejected deciding by address, because behind a proxy every request can appear to come from inside. That danger is real, so an address only opens the Page when nothing contradicts it, and any doubt leads to the login.

## Considered Options

- **A public Page**: built first and dropped. The Administrator does not want strangers to see it at all.
- **Treating every private address as home**: rejected, because Docker and tunnels present visits from the internet with private addresses. A list, with the network of the current visit as a suggestion, leaves those out.
- **Believing the headers of any proxy**: rejected, because anyone can send them. Only listed proxies are believed, and never about visits that Cloudflare marked.
- **Leaving it to the proxy or firewall**: they can restrict who reaches Varanda, but not let some people in without the password.

## Consequences

- A proxy inside an Open Network that hides that it is one opens the Page to whoever it serves. Varanda cannot detect it, so the Settings and the documentation warn about it.
- Another tunnel that brings visits from the internet needs its mark added in `adapters/http/origin.ts`, in case the proxy behind it can be told a false address.
