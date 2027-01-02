# Varanda has no read-only access

Partly superseded by [ADR 0011](0011-editing-asks-for-a-password-everywhere.md): an Open Network spares the login, but editing asks for a password there too.

Until now whoever came from an Open Network was a Visitor, who saw the Page and changed nothing ([ADR 0008](0008-open-networks-skip-the-login.md)). The maintainer wants only two ways of using Varanda: with login, or without it where the Administrator decides that none is needed. Opening the Page for others to look at is not something Varanda should offer. Everyone on an Open Network is therefore the Administrator.

How an address is judged does not change. In doubt the login is required, and visits from the internet always require it.

## Considered Options

- **One switch for the whole installation**: simpler, but turning the login off would also let in whoever reaches Varanda from the internet.
- **Keeping the networks that were already listed**: rejected, because the Administrator agreed that they could look, not that they could change everything. Updating empties the list, and so does importing an Export older than format 10.

## Consequences

- Any person or device on an Open Network can change everything, including that list. The Settings and the documentation say so.
- There is no cookie on an Open Network, so `SameSite` protects nothing there. Changes still need a body type that other sites cannot send, a direct visit still needs a local name, and Varanda refuses to be shown inside another site.
- Nothing private is filtered per reader any more. Passwords and keys already stored are still never sent to any browser.
