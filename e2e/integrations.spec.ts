import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect } from "@playwright/test";
import { password } from "./administrator.ts";
import { test } from "./test.ts";

async function startJellyfin() {
  let acceptsKey = false;
  let delayInMs = 0;
  const server = createServer((request, response) => {
    const respond = () => {
      const auth = request.headers.authorization;
      if (!acceptsKey || auth !== 'MediaBrowser Token="wrong"') {
        return response.writeHead(401).end();
      }
      if (request.url === "/Items/Counts") {
        return response
          .writeHead(200, { "Content-Type": "application/json" })
          .end(JSON.stringify({ MovieCount: 142, SeriesCount: 28, EpisodeCount: 1250 }));
      }
      if (request.url === "/Sessions") {
        return response.writeHead(200, { "Content-Type": "application/json" }).end("[]");
      }
      return response.writeHead(404).end();
    };
    if (delayInMs > 0) setTimeout(respond, delayInMs);
    else respond();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    acceptKey() {
      acceptsKey = true;
    },
    delay(ms: number) {
      delayInMs = ms;
    },
    stop() {
      server.closeAllConnections();
      server.close();
    },
  };
}

test("Service panel explains a refused Integration key before Test is pressed", async ({
  page,
}) => {
  const standIn = await startJellyfin();
  let before: unknown;
  try {
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();

    before = await (await page.request.get("/api/page")).json();
    const group = {
      kind: "group",
      id: randomUUID(),
      name: "Integration failures",
      columns: 12,
      isCollapsible: false,
      background: null,
      hasNameBackground: true,
      serviceSurface: {},
      services: [
        {
          id: randomUUID(),
          name: "Refused Jellyfin",
          url: standIn.address,
          shownAs: "banner",
          surface: {},
          isChecked: false,
          isShortcut: false,
          icon: null,
          hasIconBackground: true,
          checkAddress: null,
          acceptsInvalidCertificate: false,
          integration: {
            integrationId: "jellyfin",
            key: { kind: "typed", text: "wrong" },
            credentials: {},
            extraFields: {},
            hiddenFigures: [],
            hidesList: false,
          },
        },
      ],
    };
    const saved = await page.request.put("/api/page", {
      data: {
        before,
        after: {
          ...(before as { blocks: unknown[] }),
          blocks: [...(before as { blocks: unknown[] }).blocks, group],
        },
      },
    });
    expect(saved.ok()).toBe(true);
    await page.reload();

    const banner = page.locator('.varanda-service[data-name="Refused Jellyfin"]');
    await expect(banner.locator(".varanda-service-figure-value").first()).toHaveText("–");

    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Edit page" }).click();
    await page.getByRole("button", { name: "Edit Refused Jellyfin" }).click();

    const panel = page.locator(".varanda-editor-panel");
    await expect(panel.getByRole("alert")).toContainText("The key was refused");

    // Once the key is accepted, pressing Test with the keyboard keeps focus while waiting and
    // clears the failure and updates the Banner at once.
    standIn.acceptKey();
    standIn.delay(300);
    const testButton = panel.getByRole("button", { name: "Test" });
    await testButton.focus();
    await testButton.press("Enter");
    const testingButton = panel.getByRole("button", { name: "Testing…" });
    await expect(testingButton).toBeVisible();
    await expect(testingButton).toBeFocused();
    await expect(panel.getByText(/It answered/)).toBeVisible();
    await expect(testButton).toBeFocused();
    await expect(panel.getByRole("alert")).toHaveCount(0);
    await expect(banner.getByText("142")).toBeVisible();

    // Removing the key takes its button away, so the focus goes to the field that stays.
    await panel.getByRole("button", { name: "Remove key" }).press("Enter");
    await expect(panel.getByRole("button", { name: "Remove key" })).toHaveCount(0);
    await expect(panel.getByLabel("Key", { exact: true })).toBeFocused();
  } finally {
    if (before) {
      const current = await (await page.request.get("/api/page")).json();
      await page.request.put("/api/page", { data: { before: current, after: before } });
    }
    standIn.stop();
  }
});
