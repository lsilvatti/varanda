import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, type Page } from "@playwright/test";
import { password } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { test } from "./test.ts";

// Without a visible scrollbar, a screen that moves sideways because of one would go unnoticed.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const frame = (page: Page) =>
  page.evaluate(() => {
    const box = (selector: string) => {
      const { x, y, width, height } =
        document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
      return { x, y, width, height };
    };
    const firstVisible = [...document.querySelectorAll("main > *")].find((element) => {
      const { width, height } = element.getBoundingClientRect();
      return width > 1 && height > 1;
    });
    const { x, y, width } = firstVisible?.getBoundingClientRect() ?? new DOMRect();
    return {
      brand: box(".varanda-brand"),
      bar: box(".varanda-bar"),
      menu: box(".varanda-menu-button"),
      content: { x, y, width },
    };
  });

for (const [device, viewport] of [
  ["computer", { width: 1280, height: 720 }],
  ["phone", { width: 390, height: 780 }],
] as const) {
  test(`nothing jumps from one screen to the next on a ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.locator(".varanda-service").first()).toBeVisible();
    const onPage = await frame(page);
    expect(onPage.brand.height).toBe(onPage.menu.height);
    expect(onPage.bar.height).toBe(onPage.menu.height);

    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Edit page" }).click();
    await expect(page.getByRole("heading", { name: "Editing the page" })).toBeVisible();
    const onEditor = await frame(page);
    if (device === "computer") {
      expect(onEditor).toEqual(onPage);
    } else {
      // On a phone, the editor bar wraps its tools to a second row without shifting anything sideways.
      expect(onEditor.brand).toEqual(onPage.brand);
      expect(onEditor.menu).toEqual(onPage.menu);
      expect({ x: onEditor.bar.x, y: onEditor.bar.y, width: onEditor.bar.width }).toEqual({
        x: onPage.bar.x,
        y: onPage.bar.y,
        width: onPage.bar.width,
      });
      expect(onEditor.bar.height).toBeGreaterThan(onPage.bar.height);
      expect({ x: onEditor.content.x, width: onEditor.content.width }).toEqual({
        x: onPage.content.x,
        width: onPage.content.width,
      });
    }

    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
    expect(await frame(page)).toEqual(onPage);

    // The top stays in sight, and nothing is wider than the screen.
    await openSection(page, "Theme");
    await page.mouse.move(200, 400);
    await page.mouse.wheel(0, 600);
    await expect.poll(async () => (await frame(page)).content.y).toBeLessThan(onPage.content.y);
    const scrolled = await frame(page);
    if (device === "computer") {
      expect(scrolled.bar).toEqual(onPage.bar);
    } else {
      // On a phone, the name and menu scroll away while the title bar stays compact at the top.
      expect(scrolled.brand.y + scrolled.brand.height).toBeLessThanOrEqual(0);
      expect(scrolled.bar.y).toBeGreaterThanOrEqual(0);
      expect(scrolled.bar.y).toBeLessThan(onPage.bar.y);
      expect(scrolled.bar.width).toBe(onPage.bar.width);
    }
    const hiddenWidth = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(hiddenWidth).toBeLessThanOrEqual(0);
  });
}

async function startIntegrationServices() {
  const torrents = Array.from({ length: 9 }, (_, index) => ({
    hash: String(index + 1).padStart(40, "0"),
    name: `Distribution ${index + 1}.iso`,
    state: "downloading",
    category: "linux",
    progress: (index + 1) / 10,
    dlspeed: (9 - index) * 1_000_000,
    upspeed: 0,
    size: 1_000_000_000,
    eta: 120,
  }));
  const server = createServer((request, response) => {
    const auth = request.headers.authorization;
    if (request.url === "/api/v2/transfer/info" && auth === "Bearer secret") {
      return response
        .writeHead(200, { "Content-Type": "application/json" })
        .end(JSON.stringify({ dl_info_speed: 12_582_912, up_info_speed: 1_048_576 }));
    }
    if (request.url === "/api/v2/torrents/info" && auth === "Bearer secret") {
      return response
        .writeHead(200, { "Content-Type": "application/json" })
        .end(JSON.stringify(torrents));
    }
    if (request.url === "/Items/Counts" && auth === 'MediaBrowser Token="secret"') {
      return response
        .writeHead(200, { "Content-Type": "application/json" })
        .end(JSON.stringify({ MovieCount: 142, SeriesCount: 28, EpisodeCount: 1250 }));
    }
    if (request.url === "/Sessions" && auth === 'MediaBrowser Token="secret"') {
      return response.writeHead(200, { "Content-Type": "application/json" }).end("[]");
    }
    return response.writeHead(401).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    stop() {
      server.closeAllConnections();
      server.close();
    },
  };
}

test("Banners with an Integration keep icon, name and figures at the top beside a taller Banner", async ({
  page,
}) => {
  const standIn = await startIntegrationServices();
  let before: unknown;
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();

    before = await (await page.request.get("/api/page")).json();
    const baseService = {
      url: standIn.address,
      shownAs: "banner",
      size: null,
      surface: {},
      isChecked: false,
      isShortcut: false,
      icon: null,
      hasIconBackground: true,
      checkAddress: null,
      acceptsInvalidCertificate: false,
    };
    const rowGroup = {
      kind: "group",
      id: randomUUID(),
      name: "Mixed Banners",
      columns: 12,
      isCollapsible: false,
      background: null,
      hasNameBackground: true,
      serviceSurface: {},
      services: [
        {
          ...baseService,
          id: randomUUID(),
          name: "qBittorrent",
          integration: {
            integrationId: "qbittorrent",
            key: { kind: "typed", text: "secret" },
            credentials: {},
            extraFields: {},
            hiddenFigures: [],
            hidesList: false,
          },
        },
        {
          ...baseService,
          id: randomUUID(),
          name: "Jellyfin",
          // Chosen, as an Automatic one shrinks and piles up while its list is empty.
          size: "large",
          integration: {
            integrationId: "jellyfin",
            key: { kind: "typed", text: "secret" },
            credentials: {},
            extraFields: {},
            hiddenFigures: [],
            hidesList: false,
          },
        },
        {
          ...baseService,
          id: randomUUID(),
          name: "Refused",
          size: "large",
          integration: {
            integrationId: "jellyfin",
            key: { kind: "typed", text: "wrong" },
            credentials: {},
            extraFields: {},
            hiddenFigures: [],
            hidesList: false,
          },
        },
        {
          ...baseService,
          id: randomUUID(),
          name: "Plain",
          integration: null,
        },
      ],
    };
    const saved = await page.request.put("/api/page", {
      data: {
        before,
        after: {
          ...(before as { blocks: unknown[] }),
          blocks: [...(before as { blocks: unknown[] }).blocks, rowGroup],
        },
      },
    });
    expect(saved.ok()).toBe(true);
    await page.reload();

    const group = page.getByRole("region", { name: "Mixed Banners" });
    const qbittorrent = group.locator('.varanda-service[data-name="qBittorrent"]');
    const jellyfin = group.locator('.varanda-service[data-name="Jellyfin"]');
    const refused = group.locator('.varanda-service[data-name="Refused"]');
    const plain = group.locator('.varanda-service[data-name="Plain"]');

    // Four of the nine, as its four figures take two lines at this width.
    await expect(qbittorrent.getByText("+ 5 more")).toBeVisible();
    await expect(jellyfin.getByText("142")).toBeVisible();
    await expect(refused.locator(".varanda-service-figure-value").first()).toHaveText("–");
    await expect(plain.getByRole("link", { name: "Plain" })).toBeVisible();

    const measure = async (banner: ReturnType<typeof group.locator>, hasFigures: boolean) => {
      const box = await banner.boundingBox();
      const icon = await banner.locator(".varanda-service-icon").boundingBox();
      const name = await banner.locator(".varanda-service-name").boundingBox();
      const figures = hasFigures
        ? await banner.locator(".varanda-service-figures").boundingBox()
        : null;
      if (!box || !icon || !name) throw new Error("Banner geometry missing");
      return {
        y: box.y,
        height: box.height,
        iconTop: icon.y - box.y,
        nameTop: name.y - box.y,
        iconCenterOffset: icon.y + icon.height / 2 - (box.y + box.height / 2),
        nameCenterOffset: name.y + name.height / 2 - (box.y + box.height / 2),
        nameToFigures: figures ? figures.y - (name.y + name.height) : null,
      };
    };

    const tall = await measure(qbittorrent, true);
    const short = await measure(jellyfin, true);
    const dashes = await measure(refused, true);
    const withoutIntegration = await measure(plain, false);

    // They start together, and a Banner without an Integration does not stretch to the others.
    expect(tall.height).toBeGreaterThan(200);
    for (const neighbour of [short, dashes, withoutIntegration]) {
      expect(Math.abs(neighbour.y - tall.y)).toBeLessThanOrEqual(1);
    }
    expect(withoutIntegration.height).toBeLessThan(tall.height / 2);

    // Shorter Banners with an Integration keep icon, name and figures packed at the top.
    for (const neighbour of [short, dashes]) {
      expect(Math.abs(neighbour.iconTop - tall.iconTop)).toBeLessThanOrEqual(1);
      expect(Math.abs(neighbour.nameTop - tall.nameTop)).toBeLessThanOrEqual(1);
      expect(neighbour.nameToFigures).not.toBeNull();
      expect(tall.nameToFigures).not.toBeNull();
      expect(
        Math.abs((neighbour.nameToFigures ?? 0) - (tall.nameToFigures ?? 0)),
      ).toBeLessThanOrEqual(1);
    }

    // A Banner without an Integration stays vertically centred.
    expect(Math.abs(withoutIntegration.iconCenterOffset)).toBeLessThanOrEqual(1);
    expect(Math.abs(withoutIntegration.nameCenterOffset)).toBeLessThanOrEqual(1);
  } finally {
    if (before) {
      const current = await (await page.request.get("/api/page")).json();
      await page.request.put("/api/page", { data: { before: current, after: before } });
    }
    standIn.stop();
  }
});

test("in the editor, Banner names stay readable at 200% text on narrow screens", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();

  const before = await (await page.request.get("/api/page")).json();
  const group = {
    kind: "group",
    id: randomUUID(),
    name: "Narrow Banners",
    columns: 12,
    isCollapsible: false,
    background: null,
    hasNameBackground: true,
    serviceSurface: {},
    services: [
      {
        id: randomUUID(),
        name: "Vaultwarden",
        url: "http://vaultwarden.home.arpa",
        shownAs: "banner",
        size: null,
        surface: {},
        isChecked: false,
        isShortcut: false,
        icon: null,
        hasIconBackground: true,
        checkAddress: null,
        acceptsInvalidCertificate: false,
        integration: null,
      },
    ],
  };
  const saved = await page.request.put("/api/page", {
    data: { before, after: { ...before, blocks: [...before.blocks, group] } },
  });
  expect(saved.ok()).toBe(true);
  try {
    await page.reload();
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Edit page" }).click();
    const banner = page.locator('.varanda-service[data-name="Vaultwarden"]');
    await expect(banner.locator(".varanda-grip")).toBeVisible();

    const measure = () =>
      banner.evaluate((element) => {
        const rectOf = (selector: string) => {
          const { left, right, top, bottom, height } =
            element.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
          return { left, right, top, bottom, height };
        };
        const name = element.querySelector(".varanda-service-name") ?? element;
        return {
          banner: element.getBoundingClientRect().toJSON() as DOMRect,
          icon: rectOf(".varanda-service-icon"),
          name: rectOf(".varanda-service-name"),
          grip: rectOf(".varanda-grip"),
          lines: Math.round(
            name.getBoundingClientRect().height /
              Number.parseFloat(getComputedStyle(name).lineHeight),
          ),
        };
      });

    for (const [width, fontSize, isNarrow] of [
      [320, "32px", true],
      [375, "32px", true],
      [640, "32px", true],
      [800, "32px", false],
      [320, "16px", false],
    ] as const) {
      const label = `${width}px, ${fontSize} text`;
      await page.setViewportSize({ width, height: 720 });
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, fontSize);
      const { banner: box, icon, name, grip, lines } = await measure();

      expect(lines, `${label}: lines of the name`).toBeLessThanOrEqual(2);
      expect(name.right, `${label}: name inside the Banner`).toBeLessThanOrEqual(box.right);
      expect(icon.right, `${label}: icon clear of the grip`).toBeLessThanOrEqual(grip.left);
      expect(grip.right, `${label}: grip inside the Banner`).toBeLessThanOrEqual(box.right);
      expect(grip.height, `${label}: grip height`).toBeGreaterThanOrEqual(44);
      if (isNarrow) {
        // The name has a line of its own, under the icon and the grip.
        expect(name.top, label).toBeGreaterThanOrEqual(Math.max(icon.bottom, grip.bottom));
      } else {
        expect(name.left, label).toBeGreaterThanOrEqual(icon.right);
        expect(name.right, label).toBeLessThanOrEqual(grip.left);
      }
    }
  } finally {
    const current = await (await page.request.get("/api/page")).json();
    await page.request.put("/api/page", { data: { before: current, after: before } });
  }
});

test("the editor's title bar stays readable and in sight at 200% text", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await expect(page.getByRole("heading", { name: "Editing the page" })).toBeVisible();

  for (const [width, fontSize] of [
    [320, "32px"],
    [375, "32px"],
    [640, "32px"],
    [768, "32px"],
    [1024, "32px"],
    [320, "16px"],
    [640, "16px"],
  ] as const) {
    await page.setViewportSize({ width, height: 720 });
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size;
    }, fontSize);
    const { bar, texts, actions } = await page.locator(".varanda-bar").evaluate((element) => {
      const linesOf = (text: Element) => {
        const range = document.createRange();
        range.selectNodeContents(text);
        return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size;
      };
      return {
        bar: element.getBoundingClientRect().toJSON() as DOMRect,
        // The title, Cancel and Save. The tools show only their icons here.
        texts: [
          ...element.querySelectorAll(":scope > .varanda-title, :scope > .varanda-button"),
        ].map((text) => ({ name: text.textContent, lines: linesOf(text) })),
        actions: [...element.querySelectorAll(".varanda-button")].map((button) => ({
          name: button.getAttribute("aria-label") ?? button.textContent,
          box: button.getBoundingClientRect().toJSON() as DOMRect,
        })),
      };
    });

    expect.soft(texts, `${width}px, ${fontSize} text: lines`).toEqual([
      { name: "Editing the page", lines: 1 },
      { name: "Cancel", lines: 1 },
      { name: "Save", lines: 1 },
    ]);

    expect(actions.map(({ name }) => name)).toEqual([
      "Undo",
      "Redo",
      "Header",
      "Page width",
      "Cancel",
      "Save",
    ]);
    for (const { name, box } of actions) {
      const label = `${width}px, ${fontSize} text: ${name}`;
      expect.soft(box.left, `${label}, left`).toBeGreaterThanOrEqual(bar.left);
      expect.soft(box.right, `${label}, right`).toBeLessThanOrEqual(bar.right);
      expect.soft(box.width, `${label}, width`).toBeGreaterThanOrEqual(44);
      expect.soft(box.height, `${label}, height`).toBeGreaterThanOrEqual(44);
    }
  }
});

test("the name and the menu scroll away where large text gives the title bar its own line", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await expect(page.getByRole("heading", { name: "Editing the page" })).toBeVisible();

  for (const [width, fontSize, scrollsAway] of [
    [640, "32px", true],
    [1024, "32px", true],
    [640, "16px", false],
    [1440, "32px", false],
  ] as const) {
    const label = `${width}px, ${fontSize} text`;
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size;
      // Enough to scroll, whatever the Page holds.
      document
        .querySelector<HTMLElement>(".varanda-screen")
        ?.style.setProperty("min-height", "300vh");
      window.scrollTo(0, 600);
    }, fontSize);
    const brand = page.locator(".varanda-brand");
    if (scrollsAway) await expect(brand, label).not.toBeInViewport();
    else await expect(brand, label).toBeInViewport();
    await expect(page.locator(".varanda-bar"), label).toBeInViewport({ ratio: 1 });
  }
});

test("the editor's tools stay inside the screen at 200% text on tablets", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await expect(page.getByRole("heading", { name: "Editing the page" })).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "32px";
    // As long as a name gets, which leaves the title bar the least room beside it.
    const name = document.querySelector(".varanda-brand-name");
    if (name) name.textContent = "The home lab of the whole family";
  });

  // The title bar has a line of its own up to 900px, and shares one with the name at 1240px.
  for (const width of [640, 700, 768, 900, 1240]) {
    await page.setViewportSize({ width, height: 800 });
    const { bar, tools } = await page.locator(".varanda-header").evaluate((element) => {
      const box = (part: Element | null) => part?.getBoundingClientRect().toJSON() as DOMRect;
      return {
        bar: box(element.querySelector(".varanda-bar")),
        tools: [...element.querySelectorAll(".varanda-bar-tools > .varanda-button")].map(
          (button) => ({ name: button.getAttribute("aria-label"), box: box(button) }),
        ),
      };
    });

    expect.soft(bar.right, `${width}px: bar, right`).toBeLessThanOrEqual(width);
    expect(tools.map(({ name }) => name)).toEqual(["Undo", "Redo", "Header", "Page width"]);
    for (const { name, box } of tools) {
      expect.soft(box.left, `${width}px: ${name}, left`).toBeGreaterThanOrEqual(bar.left);
      expect.soft(box.right, `${width}px: ${name}, right`).toBeLessThanOrEqual(bar.right);
      expect.soft(box.width, `${width}px: ${name}, width`).toBeGreaterThanOrEqual(44);
      expect.soft(box.height, `${width}px: ${name}, height`).toBeGreaterThanOrEqual(44);
    }
  }
});

test("the Header of the Page stays inside the screen at 200% text on tablets", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();

  const before = await (await page.request.get("/api/page")).json();
  const partKinds = ["brand", "search", "clock", "menu"];
  const withClock = structuredClone(before);
  for (const part of withClock.header.parts) part.isShown = partKinds.includes(part.kind);

  const expectInside = async (kinds: string[], header: string) => {
    for (const [width, fontSize, searchHasOwnLine] of [
      [640, "32px", true],
      [660, "32px", true],
      [768, "32px", true],
      [1024, "32px", true],
      [640, "16px", false],
    ] as const) {
      await page.setViewportSize({ width, height: 800 });
      const { room, parts } = await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
        return {
          room: document.documentElement.clientWidth,
          parts: [...document.querySelectorAll("[data-part]")].map((part) => ({
            kind: part.getAttribute("data-part"),
            box: part.getBoundingClientRect().toJSON() as DOMRect,
          })),
        };
      }, fontSize);

      const label = `${header}, ${width}px, ${fontSize} text`;
      expect(parts.map(({ kind }) => kind).sort(), label).toEqual([...kinds].sort());
      for (const { kind, box } of parts) {
        expect.soft(box.left, `${label}: ${kind}, left`).toBeGreaterThanOrEqual(0);
        expect.soft(box.right, `${label}: ${kind}, right`).toBeLessThanOrEqual(room);
        expect.soft(box.width, `${label}: ${kind}, width`).toBeGreaterThanOrEqual(44);
      }
      const top = (wanted: string) => parts.find(({ kind }) => kind === wanted)?.box.top ?? 0;
      expect.soft(top("search") > top("brand"), `${label}: search below`).toBe(searchHasOwnLine);
    }
  };

  await expectInside(["brand", "search", "menu"], "usual Header");
  await page.evaluate(() => {
    const name = document.querySelector(".varanda-brand-name");
    if (name) name.textContent = "The home lab of the whole family";
  });
  await expectInside(["brand", "search", "menu"], "long name");

  const saved = await page.request.put("/api/page", { data: { before, after: withClock } });
  expect(saved.ok()).toBe(true);
  try {
    await page.reload();
    await expect(page.locator(".varanda-clock")).toBeVisible();
    await expectInside(partKinds, "with the clock");
  } finally {
    const current = await (await page.request.get("/api/page")).json();
    await page.request.put("/api/page", { data: { before: current, after: before } });
  }
});
