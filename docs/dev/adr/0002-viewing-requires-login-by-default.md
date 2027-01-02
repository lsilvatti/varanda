# Viewing requires login by default

Superseded by [ADR 0008](0008-open-networks-skip-the-login.md).

Varanda's page maps the services on a private network, and homelab owners often publish such pages through a reverse proxy. Viewing therefore requires the Administrator to be logged in unless they explicitly make the page public, which lets Visitors look but change nothing. There is one Administrator with a password; multiple users and SSO are out of scope for the first version.

## Considered Options

- **Open viewing to the LAN only**: rejected because behind a reverse proxy every request can appear to come from the LAN, so an IP check could expose the page while claiming to protect it. Network restrictions belong to the proxy or firewall.
