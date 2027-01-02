import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { editingHeaders, logIn } from "./administrator.ts";
import { test } from "./test.ts";

const row = (title: string) => ({ title, detail: "downloading", progressPercent: 30 });
const figure = (id: string, value: number) => ({
  id,
  description: { en: id, pt: id },
  unit: "number",
  value,
});
const report = {
  figures: [
    figure("series", 37),
    figure("episodes", 758),
    figure("missing", 14),
    figure("queued", 8),
  ],
  list: { rows: ["One", "Two", "Three", "Four", "Five"].map(row), remainingCount: 3 },
  failure: null,
};

const integration = {
  integrationId: "sonarr",
  key: { kind: "typed", text: "secret" },
  credentials: {},
  extraFields: {},
  hiddenFigures: [],
  hidesList: false,
};
const service = (name: string, values: object = {}) => ({
  id: randomUUID(),
  name,
  url: "http://127.0.0.1:9",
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
  ...values,
});
type Service = ReturnType<typeof service>;

const readPage = async (page: Page) => (await page.request.get("/api/page")).json();

/** The Group of `withServices`, as the Page also has what other tests left in it. */
const matrix = (page: Page) => page.getByRole("region", { name: "Matrix" });

/**
 * Puts this Group first on the Page, until the test ends. The other Blocks stay, because taking
 * them away would delete their images, passwords and keys, and the Page could not be put back.
 */
async function withServices(
  page: Page,
  services: Service[],
  run: () => Promise<void>,
  values: object = {},
) {
  await page.route(/\/api\/services\/[^/]+\/figures/, (route) => route.fulfill({ json: report }));
  await page.goto("/");
  await logIn(page);
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
  const before = await readPage(page);
  const group = {
    kind: "group",
    id: randomUUID(),
    name: "Matrix",
    columns: 12,
    isCollapsible: false,
    background: null,
    hasNameBackground: true,
    serviceSurface: {},
    services,
    ...values,
  };
  const after = { ...before, width: "full", blocks: [group, ...before.blocks] };
  const saved = await page.request.put("/api/page", {
    headers: await editingHeaders(page),
    data: { before, after },
  });
  expect(saved.ok()).toBe(true);
  try {
    await page.reload();
    await expect(matrix(page).locator(".varanda-service")).toHaveCount(services.length);
    await run();
  } finally {
    const current = await readPage(page);
    const restored = await page.request.put("/api/page", {
      headers: await editingHeaders(page),
      data: { before: current, after: before },
    });
    expect(restored.ok()).toBe(true);
  }
}

const serviceIn = (page: Page, name: string) =>
  page.locator(`.varanda-service[data-name="${name}"]`);
const boxOf = async (page: Page, name: string) => {
  const box = await serviceIn(page, name).boundingBox();
  if (!box) throw new Error(`${name} is not shown`);
  return box;
};
const names = (page: Page) => matrix(page).locator(".varanda-service-name").allTextContents();

async function edit(page: Page) {
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await expect(page.getByRole("heading", { name: "Editing the page" })).toBeVisible();
}

/** What is over another Service, cut, or wider than the window. */
const problems = (page: Page) =>
  matrix(page).evaluate((group) => {
    const all = [...group.querySelectorAll<HTMLElement>(".varanda-service")].map((element) => ({
      element,
      name: element.dataset.name,
      box: element.getBoundingClientRect(),
    }));
    const found: string[] = [];
    for (const [index, { element, name, box }] of all.entries()) {
      if (element.scrollHeight > element.clientHeight + 1) found.push(`${name} is cut`);
      for (const other of all.slice(index + 1)) {
        const isApart =
          box.right <= other.box.left + 1 ||
          other.box.right <= box.left + 1 ||
          box.bottom <= other.box.top + 1 ||
          other.box.bottom <= box.top + 1;
        if (!isApart) found.push(`${name} is over ${other.name}`);
      }
    }
    const { scrollWidth, clientWidth } = document.documentElement;
    if (scrollWidth > clientWidth) found.push("the page scrolls sideways");
    return found;
  });

test("the size chosen for a Service is kept", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await withServices(page, [service("Sonarr", { integration }), service("Plain")], async () => {
    await expect(serviceIn(page, "Sonarr")).toHaveAttribute("data-size", "large");
    await edit(page);
    await page.getByRole("button", { name: "Edit Sonarr" }).click();
    await page.getByLabel("Size").selectOption({ label: "Wide" });
    await expect(serviceIn(page, "Sonarr")).toHaveAttribute("data-size", "wide");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("heading", { name: "Editing the page" })).toHaveCount(0);

    await page.reload();
    await expect(serviceIn(page, "Sonarr")).toHaveAttribute("data-size", "wide");
    await expect(page.getByText("+ 4 more")).toBeVisible();
    const [wide, small] = [await boxOf(page, "Sonarr"), await boxOf(page, "Plain")];
    expect(wide.width).toBeGreaterThan(small.width * 1.9);
  });
});

for (const width of [1200, 1280]) {
  test(`a Wide Service has its list beside the figures in a ${width}px window`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const isSideBySide = async () => {
      const sonarr = serviceIn(page, "Sonarr");
      await expect(sonarr.getByText("+ 4 more")).toBeVisible();
      const figures = await sonarr.locator(".varanda-service-figures").boundingBox();
      const list = await sonarr.locator(".varanda-service-list").boundingBox();
      expect(list?.x).toBeGreaterThan((figures?.x ?? 0) + (figures?.width ?? 0));
      expect(await problems(page)).toEqual([]);
    };
    await withServices(
      page,
      [service("Sonarr", { integration, size: "wide" })],
      async () => {
        await isSideBySide();
        await edit(page);
        await isSideBySide();
      },
      // The least room that two columns have.
      { columns: 6, background: { opacityInPercent: 55 } },
    );
  });
}

test("Small Services pile beside a Large one, and change order by dragging up and down", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const services = [service("First"), service("Second"), service("Sonarr", { integration })];
  await withServices(page, services, async () => {
    const [first, second, large] = [
      await boxOf(page, "First"),
      await boxOf(page, "Second"),
      await boxOf(page, "Sonarr"),
    ];
    expect(second.x).toBe(first.x);
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
    expect(large.y).toBe(first.y);
    expect(large.x).toBeGreaterThan(first.x);

    await edit(page);
    const target = await boxOf(page, "Second");
    await page.getByRole("button", { name: "Move First" }).dragTo(serviceIn(page, "Second"), {
      // On the left, where only the height can say that it goes after.
      targetPosition: { x: 20, y: target.height - 8 },
    });
    await expect.poll(() => names(page)).toEqual(["Second", "First", "Sonarr"]);
  });
});

test("adding a Service stays below every Service of its Group", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  const services = [service("Sonarr", { integration }), service("Plain")];
  await withServices(page, services, async () => {
    await edit(page);
    const add = await page.getByRole("button", { name: "Add Service to Matrix" }).boundingBox();
    const large = await boxOf(page, "Sonarr");
    expect(add?.y).toBeGreaterThanOrEqual(large.y + large.height);
  });
});

for (const [room, width, textSize] of [
  ["a computer", 1600, "100%"],
  ["a tablet", 800, "100%"],
  ["a 320px phone", 320, "100%"],
  ["640px with text at 200%", 640, "200%"],
] as const) {
  test(`nothing is cut, covered or out of the window on ${room}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const long = "A Service whose name takes more than one line ".repeat(3).slice(0, 100).trim();
    const services = [
      service(long),
      service("Sonarr", { integration }),
      service("Wide", { integration, size: "wide" }),
      service(`${long.slice(0, 90)} too`, { integration, size: "medium" }),
      service("Plain"),
      service("Router with a name", { shownAs: "tile" }),
    ];
    await withServices(page, services, async () => {
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, textSize);
      await expect(serviceIn(page, "Sonarr").getByText("758")).toBeVisible();
      await expect.poll(() => problems(page)).toEqual([]);
    });
  });
}

for (const [width, room] of [
  [1700, "one line of figures"],
  [1280, "two lines of figures"],
] as const) {
  test(`two Small Banners are as tall as one with ${room}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const figures = { integration: { ...integration, hidesList: true } };
    const bottomOf = async (name: string) => {
      const { y, height } = await boxOf(page, name);
      return y + height;
    };
    const services = [
      service("Figures", figures),
      service("More figures", figures),
      service("Others", figures),
      service("First"),
      service("Second"),
    ];
    await withServices(page, services, async () => {
      await expect(serviceIn(page, "Others").getByText("758")).toBeVisible();
      for (const name of ["Figures", "More figures", "Others"]) {
        expect(Math.abs((await bottomOf(name)) - (await bottomOf("Second")))).toBeLessThan(2);
      }
    });
  });
}

test("a Banner with figures and two Small ones are as tall as a Large one", async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 900 });
  const services = [
    service("Queue", { integration }),
    service("Figures", { integration: { ...integration, hidesList: true } }),
    service("First"),
    service("Second"),
  ];
  await withServices(page, services, async () => {
    await expect(serviceIn(page, "Queue")).toHaveAttribute("data-size", "large");
    await expect(serviceIn(page, "Queue").getByText("+ 5 more")).toBeVisible();
    const [queue, second] = [await boxOf(page, "Queue"), await boxOf(page, "Second")];
    expect(second.x).toBe((await boxOf(page, "Figures")).x);
    expect(Math.abs(queue.y + queue.height - second.y - second.height)).toBeLessThan(2);
  });
});

test("a Banner is only as tall as its figures while its list is empty", async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 900 });
  const withoutList = { ...integration, hidesList: true };
  const services = [
    service("Queue", { integration }),
    service("Figures", { integration: withoutList }),
    service("Plain"),
  ];
  await withServices(page, services, async () => {
    await expect(serviceIn(page, "Queue")).toHaveAttribute("data-size", "large");

    await page.route(/\/api\/services\/[^/]+\/figures/, (route) =>
      route.fulfill({ json: { ...report, list: { rows: [], remainingCount: 0 } } }),
    );
    await page.reload();
    await expect(serviceIn(page, "Queue")).toHaveAttribute("data-size", "medium");
    for (const name of ["Queue", "Figures"]) {
      const box = await boxOf(page, name);
      const figures = await serviceIn(page, name).locator(".varanda-service-figures").boundingBox();
      const top = await serviceIn(page, name).locator(".varanda-service-icon").boundingBox();
      const spaceBelow = box.y + box.height - (figures?.y ?? 0) - (figures?.height ?? 0);
      // These have no Status, whose line would fill part of it.
      expect(Math.abs(spaceBelow - ((top?.y ?? 0) - box.y)), name).toBeLessThanOrEqual(8);
    }
    expect(await problems(page)).toEqual([]);

    // A Service that stops answering moves nothing.
    await page.route(/\/api\/services\/[^/]+\/figures/, (route) =>
      route.fulfill({ json: { ...report, list: null, failure: "unreachable" } }),
    );
    await page.reload();
    await expect(serviceIn(page, "Queue").getByText("758")).toBeVisible();
    await expect(serviceIn(page, "Queue")).toHaveAttribute("data-size", "medium");
  });
});

test("the Status as a dot is by the icon of a Tile, and across from it on a Banner", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1700, height: 900 });
  const services = [
    service("Banner", { isChecked: true }),
    service("Figures", { isChecked: true, integration }),
    service("Wide", { isChecked: true, integration, size: "wide" }),
    service("Tile", { isChecked: true, shownAs: "tile" }),
    service("Broken", { isChecked: true, shownAs: "tile" }),
  ];
  const statuses = services.map(({ id, name }) => ({
    serviceId: id,
    state: name === "Broken" ? "offline" : "online",
    since: null,
    latencyInMilliseconds: name === "Broken" ? null : 7,
  }));
  await page.route("**/api/statuses", (route) => route.fulfill({ json: { statuses } }));

  await withServices(page, services, async () => {
    await expect(serviceIn(page, "Banner").getByText("Online, 7 ms")).toBeVisible();
    await expect(matrix(page).locator(".varanda-service-dot")).toHaveCount(0);

    await page.goto("/settings/page");
    await page.getByRole("radio", { name: "Dot" }).check({ force: true });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
    try {
      await page.goto("/");
      const partOf = async (name: string, part: string) => {
        const box = await serviceIn(page, name).locator(`.varanda-service-${part}`).boundingBox();
        if (!box) throw new Error(`${name} has no ${part}`);
        return { ...box, right: box.x + box.width, middle: box.y + box.height / 2 };
      };
      for (const name of ["Banner", "Figures", "Wide"]) {
        await expect(serviceIn(page, name).getByText("7 ms", { exact: true })).toBeVisible();
        const [icon, dot, title] = await Promise.all(
          ["icon", "dot", "name"].map((part) => partOf(name, part)),
        );
        if (!icon || !dot || !title) throw new Error("unreachable");
        expect(Math.abs(icon.middle - dot.middle), name).toBeLessThan(1.5);
        expect(dot.x, name).toBeGreaterThan(title.right);
      }
      const banner = await boxOf(page, "Banner");
      const atTheEnd = await partOf("Banner", "dot");
      expect(banner.x + banner.width - atTheEnd.right).toBeLessThan(20);

      await expect(serviceIn(page, "Tile").getByText("7 ms", { exact: true })).toBeVisible();
      await expect(serviceIn(page, "Broken").getByText("Offline")).toBeVisible();
      for (const name of ["Tile", "Broken"]) {
        const [icon, dot] = [await partOf(name, "icon"), await partOf(name, "dot")];
        // Over the corner at the bottom right.
        expect(Math.abs(dot.x + dot.width / 2 - icon.right), name).toBeLessThan(5);
        expect(Math.abs(dot.middle - icon.y - icon.height), name).toBeLessThan(5);
      }
      expect(await problems(page)).toEqual([]);
      // Without room for the list beside the rest, a Wide one looks as the others do.
      await page.setViewportSize({ width: 390, height: 900 });
      const ends = [await partOf("Banner", "dot"), await partOf("Wide", "dot")];
      expect(ends[1]?.right).toBe(ends[0]?.right);
      await page.setViewportSize({ width: 1700, height: 900 });
      await edit(page);
      await expect(matrix(page).locator(".varanda-service-dot")).toHaveCount(services.length);
      expect(await problems(page)).toEqual([]);
    } finally {
      const settings = await (await page.request.get("/api/settings")).json();
      await page.request.put("/api/settings", {
        headers: await editingHeaders(page),
        data: { ...settings, statusShownAs: "text" },
      });
    }
  });
});
