# Access Without Login and Reverse Proxies

By default, Varanda is completely private: every visit requires the Administrator password. When you list trusted private networks under **Menu → Settings → Access without login** (`/settings/access`), people on those **Open Networks** can view the Page immediately as read-only **Visitors**, while internet traffic and any edit everywhere still require your password.

## What Visitors can and cannot see

Someone opening Varanda from an Open Network without logging in is a **Visitor**:

- **Can do**: view the Page, click Service and Server links, use the Search box, check the Weather forecast of your chosen city, collapse Blocks locally in their own browser, and see live Service Status, Server Figures and Banner Integration figures.
- **Cannot do**: enter Edit mode, open Settings, or trigger arbitrary external lookups.
- **Never sent to a Visitor's browser**: internal **Check Addresses**, Glances URLs/usernames/passwords, Integration API keys/logins/extra fields, detailed Integration failure diagnostics, hidden Server Figures/disks/adapters, and your Custom JavaScript. In place of the Menu button, Visitors see a **Log in** link.

## Enabling HTTPS

Varanda speaks plain HTTP on port `3000`. Whenever you access Varanda across a shared network or from the internet, place a reverse proxy (such as Nginx Proxy Manager, Caddy, or Traefik) in front of it to terminate HTTPS.

Make sure your reverse proxy forwards `X-Forwarded-Proto: https` (Nginx Proxy Manager, Caddy and Traefik do this automatically) so Varanda marks Administrator session cookies as `Secure`.

## Listing Open Networks

Open **Menu → Settings → Access without login**. At the top of the section, a live status card tells you the exact address Varanda currently sees you at, explains whether login would be required from that connection, and offers a one-click button to allow your current network.

| Network                              | Typical CIDR range to add                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------ |
| **Home LAN**                         | Usually `192.168.1.0/24` (use the subnet your router assigns)                  |
| **Tailscale**                        | `100.64.0.0/10` for your whole tailnet, or individual device IPs (`100.x.y.z`) |
| **Router VPN (WireGuard / OpenVPN)** | The private client subnet configured on your VPN server                        |

Remember to press **Save** in the top bar after adding networks or proxies. Only private IPv4 and IPv6 ranges are accepted—Varanda refuses public internet ranges so an installation can never be opened to the whole internet by mistake.

### Local hostnames vs. public domains

When connecting **directly** to Varanda (without a listed reverse proxy), open it by its IP address, by a single-word hostname without dots (such as `http://varanda:3000`), or by a local domain ending in `.local`, `.lan`, `.home`, `.internal`, `.home.arpa`, or `.ts.net`.

Direct requests using any other public domain name always require login—preventing an external website from pointing a DNS record at your home LAN IP and reading your Page from your browser.

### Docker gateway NAT ("hidden by gateway")

If the status card reports that your address is **hidden by the gateway**, Docker is rewriting client IPs to the container network's gateway address:

- This is normal when you open `http://localhost:3000` on the very same machine that runs Docker. Test from another phone or computer on your LAN instead.
- If it also happens from other devices (common on Docker Desktop for macOS/Windows or rootless Docker), Docker hides who is connecting, so Varanda safely requires login for everyone.

## Cloudflare + Nginx Proxy Manager + local DNS

A common homelab setup exposes Varanda to the internet through **Cloudflare** and **Nginx Proxy Manager (NPM)** while still skipping the password at home under the same domain name:

1. **Internet access (works immediately)**: point a Cloudflare DNS record at Nginx Proxy Manager, and point an NPM Proxy Host at Varanda (`http://<varanda-host>:3000`). Traffic arriving through Cloudflare (or Tailscale Funnel) carries tunnel headers that Varanda always detects—so **visits through Cloudflare always require your password**, no matter what is in your Open Networks list.
2. **Skip login at home with the same domain**:
   - Configure **split DNS** on your local DNS server (such as Pi-hole, AdGuard Home, or Unbound) so your domain resolves directly to Nginx Proxy Manager's **internal LAN IP** while you are at home (bypassing Cloudflare locally).
   - In **Settings → Access without login**, check **I use a reverse proxy** and add Nginx Proxy Manager's IP address (give its container a fixed IP if it shares a Docker network with Varanda) under **Trusted proxies**, alongside your home subnet under **Networks without login**.

> [!WARNING]
> - **Keep port `3000` closed on your router**: only your reverse proxy should ever be reachable from the internet.
> - **Every proxy inside an Open Network must forward `X-Forwarded-For`**: Nginx Proxy Manager, Caddy and Traefik send it by default. If you write a plain Nginx configuration by hand inside an allowed network without `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`, Varanda sees every visitor's IP as the Nginx machine itself and opens the Page to everyone that Nginx instance serves.

## Login rate limiting

To keep internet bots from locking you out at home, Varanda counts failed login attempts separately:

- **Private networks**: 10 attempts per minute **per device**.
- **The internet**: 10 attempts per minute **shared across all internet visitors**. If someone is guessing passwords through Cloudflare, internet logins may pause for a minute while existing sessions—and logins from your LAN or Tailscale—continue working normally.
