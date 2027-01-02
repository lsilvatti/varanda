# Access, Editing Password and Reverse Proxies

Two questions are apart in Varanda: who can **see** the page, and who can **change** it.

- **Seeing** requires login, except on the private networks you list as **Open Networks**. Whatever comes from the internet always requires login.
- **Changing** anything, and opening the Settings, asks for the **Editing Password** everywhere, even if you have just logged in or are on an Open Network.

## Editing Password

A gear stands in the bottom right corner of the page. Press it, type the Editing Password, and it becomes the menu, with **Edit page**, **Settings** and **Log out**. Editing stays unlocked until you close that tab or press **Log out**, which brings the locked gear back and keeps the page in sight.

Under **Menu → Settings → Access and editing** (`/settings/access`):

- **Change editing password**: at first it is the password of the login. To choose another, type the current one and the new one twice. Changing it locks editing in every other browser. You can go back to the password of the login in the same window.
- **Hide the editing button**: the locked gear becomes invisible until the mouse is over it, or the keyboard reaches it. On touch screens it stays in sight. This only hides the button: the password is what protects.
- **End the login in this browser**: also asks for the password to see the page again. It does not appear on Open Networks, where there is no login to end.

If you forget the Editing Password, [reset the password](./getting-started.md#resetting-a-forgotten-password): the new one is used for both.

## What an Open Network allows

> [!WARNING]
> Everyone on an Open Network sees the whole page without a password. That includes, for those who know where to look, the addresses of your Servers and Services and your custom JavaScript. List only networks where you trust every person and every device, and leave guest Wi-Fi and smart-home networks out.

- Passwords and keys already stored for Servers and Integrations are never shown again, not even there.
- Changing anything still takes the Editing Password.
- Away from those networks, the login is still needed, so keep its password.

### Updating from a version with read-only visitors

Older versions hid those private details from people on an Open Network. Since they no longer do, **updating empties the list of networks**, and everyone has to log in until you add the networks again. Trusted proxies are kept. Files exported by those versions also bring no Open Networks.

## Enabling HTTPS

Varanda speaks plain HTTP on port `3000`. Whenever you access Varanda across a shared network or from the internet, place a reverse proxy (such as Nginx Proxy Manager, Caddy, or Traefik) in front of it to terminate HTTPS.

Make sure your reverse proxy forwards `X-Forwarded-Proto: https` (Nginx Proxy Manager, Caddy and Traefik do this automatically) so Varanda marks Administrator session cookies as `Secure`.

## Listing Open Networks

Open **Menu → Settings → Access and editing**. At the top of the section, a live status card tells you the exact address Varanda currently sees you at, explains whether login would be required from that connection, and offers a one-click button to allow your current network.

| Network                              | Typical CIDR range to add                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------ |
| **Home LAN**                         | Usually `192.168.1.0/24` (use the subnet your router assigns)                  |
| **Tailscale**                        | `100.64.0.0/10` for your whole tailnet, or individual device IPs (`100.x.y.z`) |
| **Router VPN (WireGuard / OpenVPN)** | The private client subnet configured on your VPN server                        |

Remember to press **Save** in the top bar after adding networks or proxies. Only private IPv4 and IPv6 ranges are accepted—Varanda refuses public internet ranges so an installation can never be opened to the whole internet by mistake.

### Local hostnames vs. public domains

When connecting **directly** to Varanda (without a listed reverse proxy), open it by its IP address, by a single-word hostname without dots (such as `http://varanda:3000`), or by a local domain ending in `.local`, `.lan`, `.home`, `.internal`, `.home.arpa`, or `.ts.net`.

Direct requests using any other public domain name always require login—preventing an external website from pointing a DNS record at your home LAN IP and reading your Varanda through your browser.

### Docker gateway NAT ("hidden by gateway")

If the status card reports that your address is **hidden by the gateway**, Docker is rewriting client IPs to the container network's gateway address:

- This is normal when you open `http://localhost:3000` on the very same machine that runs Docker. Test from another phone or computer on your LAN instead.
- If it also happens from other devices (common on Docker Desktop for macOS/Windows or rootless Docker), Docker hides who is connecting, so Varanda safely requires login for everyone.

## Cloudflare + Nginx Proxy Manager + local DNS

A common homelab setup exposes Varanda to the internet through **Cloudflare** and **Nginx Proxy Manager (NPM)** while still skipping the password at home under the same domain name:

1. **Internet access (works immediately)**: point a Cloudflare DNS record at Nginx Proxy Manager, and point an NPM Proxy Host at Varanda (`http://<varanda-host>:3000`). Traffic arriving through Cloudflare (or Tailscale Funnel) carries tunnel headers that Varanda always detects—so **visits through Cloudflare always require your password**, no matter what is in your Open Networks list.
2. **Skip login at home with the same domain**:
   - Configure **split DNS** on your local DNS server (such as Pi-hole, AdGuard Home, or Unbound) so your domain resolves directly to Nginx Proxy Manager's **internal LAN IP** while you are at home (bypassing Cloudflare locally).
   - In **Settings → Access and editing**, check **I use a reverse proxy** and add Nginx Proxy Manager's IP address (give its container a fixed IP if it shares a Docker network with Varanda) under **Trusted proxies**, alongside your home subnet under **Networks without login**.

> [!WARNING]
> - **Keep port `3000` closed on your router**: only your reverse proxy should ever be reachable from the internet.
> - **Every proxy inside an Open Network must forward `X-Forwarded-For`**: Nginx Proxy Manager, Caddy and Traefik send it by default. If you write a plain Nginx configuration by hand inside an allowed network without `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`, Varanda sees everyone as the Nginx machine itself, and everyone that Nginx instance serves gets in without login.

## Showing Varanda inside another site

Browsers refuse to show Varanda in a frame (`<iframe>`) of another site. Without a login to protect it, such a site could lead you to press buttons you do not see.

## Login rate limiting

To keep internet bots from locking you out at home, Varanda counts failed attempts separately, for the login and for the Editing Password:

- **Private networks**: 10 attempts per minute **per device**.
- **The internet**: 10 attempts per minute **shared by the whole internet**. If someone is guessing passwords through Cloudflare, internet logins may pause for a minute while existing sessions—and logins from your LAN or Tailscale—continue working normally.
