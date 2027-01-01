import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect } from "@playwright/test";
import { password } from "./administrator.ts";
import { openSection } from "./settings.ts";
import { serveIcons, test } from "./test.ts";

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
          size: null,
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
    const testButton = panel.getByRole("button", { name: "Test connection" });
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

test("an Integration is written from pasted JSON, tried for real and saved without what was typed to test", async ({
  page,
}) => {
  const service = createServer((request, response) => {
    const isAllowed = request.headers["x-api-key"] === "typed-to-test";
    const isKnown = request.url === "/api/shelves/7";
    response
      .writeHead(isAllowed && isKnown ? 200 : 401, { "Content-Type": "application/json" })
      .end(JSON.stringify({ count: 1250, late: 3, items: [{ name: "Dune", read: 0.5 }] }));
  });
  await new Promise<void>((resolve) => service.listen(0, "127.0.0.1", resolve));
  const { port } = service.address() as AddressInfo;
  let savedId = "";
  try {
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
    await page.goto("/settings");
    await openSection(page, "Integrations");
    await page.getByRole("button", { name: "Create an Integration" }).click();

    const form = page.getByRole("dialog", { name: "Create an Integration" });
    const tester = form.getByRole("form", { name: "Test" });
    const tab = (name: string) => form.getByRole("tab", { name }).click();
    await expect(form.getByLabel("Integration name")).toBeFocused();
    await page.keyboard.type("Library");
    await form.getByText("Header", { exact: true }).click();
    await form.getByLabel("Header name").fill("X-Api-Key");
    await form.getByLabel("Header value").fill("{key}");
    await form.getByLabel("Route name").fill("shelf");
    await form.getByLabel("Path").fill("/api/shelves/{number}");
    await form.getByRole("button", { name: "Add extra field" }).click();
    await expect(form.getByLabel("Field name")).toBeFocused();
    await page.keyboard.type("number");
    await form.getByLabel("Label", { exact: true }).fill("Shelf number");

    // Without an address or a key.
    await tester.getByText("Pasted JSON").click();
    await tester.getByLabel("Answer of shelf").fill('{"count": 12, "late": 1, "items": []}');
    await tab("Figures");
    const first = form.getByRole("group", { name: "Figure 1" });
    await first.getByLabel("Expression").fill("shelf.count");
    await first.getByLabel("Description").fill("Books");
    await tester.getByRole("button", { name: "Test connection" }).click();
    const reading = tester.locator(".varanda-integration-reading");
    await expect(reading.getByText("12", { exact: true })).toBeVisible();

    // Chosen from the answer with the keyboard, instead of written.
    const books = form.getByRole("group", { name: "Books" });
    const fields = tester.getByRole("tree", { name: "Fields in the answer of shelf" });
    await books.getByLabel("Expression").focus();
    await fields.getByRole("treeitem", { name: /^shelf/ }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(fields.getByRole("treeitem", { name: "late 1" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(books.getByLabel("Expression")).toHaveValue("shelf.late");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    const choice = page.getByRole("dialog", { name: "What to do with shelf.items?" });
    await choice.getByRole("button", { name: "Count its items" }).press("Enter");
    await expect(books.getByLabel("Expression")).toHaveValue("length(shelf.items)");
    await expect(fields.getByRole("treeitem", { name: /^items/ })).toBeFocused();
    await page.screenshot({ path: "test-results/answer-tree.png" });
    await books.getByLabel("Expression").fill("shelf.count");

    await form.getByRole("button", { name: "Add figure" }).click();
    await page.keyboard.type("Late");
    await form.getByRole("group", { name: "Late" }).getByLabel("Expression").fill("shelf.missing");
    await tab("List");
    await form.getByLabel("Show a list").check();
    await form.getByLabel("Rows").fill("shelf.items");
    await form.getByLabel("Title").fill("name");
    await form.getByLabel("Progress (optional)").fill("read");

    // With a real Service.
    await tester.getByText("A Service").click();
    await tester.getByLabel("Test address").fill(`http://127.0.0.1:${port}`);
    await tester.getByLabel("Shelf number (test value)").fill("7");
    await tester.getByLabel("Test key").fill("wrong");
    await tester.getByLabel("Test key").press("Enter");
    await expect(tester.getByRole("alert")).toContainText("The key was refused");
    await tester.getByLabel("Test key").fill("typed-to-test");
    await tester.getByRole("button", { name: "Test connection" }).click();
    await expect(reading.getByText("1,250", { exact: true })).toBeVisible();
    await expect(tester.getByText("Dune", { exact: true })).toBeVisible();
    await expect(tester.getByRole("alert")).toContainText("There is no such value");

    await tab("Figures");
    const late = form.getByRole("group", { name: "Late" });
    await expect(late.locator(".varanda-expression-feedback")).toContainText(
      "There is no such value",
    );
    await late.getByLabel("Expression").fill("shelf.late");
    await expect(late.locator(".varanda-expression-feedback")).toContainText("3");
    await expect(reading.getByText("3", { exact: true })).toBeVisible();

    // Dragged by its handle above the first one, which is one step of Undo.
    const names = form.getByRole("list", { name: "Figures" }).locator("legend");
    const grip = form.getByRole("button", { name: "Move Late", exact: true });
    for (const name of ["Books", "Late"])
      await form.getByRole("button", { name: `Fields of ${name}` }).click();
    const target = form.getByRole("button", { name: "Move Books", exact: true });
    await grip.scrollIntoViewIfNeeded();
    const from = await grip.boundingBox();
    const to = await target.boundingBox();
    if (!from || !to) throw new Error("Both are in sight");
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
    await page.mouse.up();
    await expect(names).toHaveText(["Late", "Books"]);
    await page.keyboard.press("Control+z");
    await expect(names).toHaveText(["Books", "Late"]);
    await page.keyboard.press("Control+y");
    await expect(names).toHaveText(["Late", "Books"]);
    await form.getByRole("button", { name: "Move Late", exact: true }).press("ArrowDown");
    await expect(names).toHaveText(["Books", "Late"]);

    // Nothing sticks out on narrow or wide screens, also with the fields and syntax help open.
    await form.getByRole("button", { name: "Fields of Late" }).click();
    await form.locator(".varanda-syntax-help summary").first().click();
    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 720 });
      for (const name of ["Connection", "Figures", "List"]) {
        await tab(name);
        const body = form.locator(".varanda-dialog-body");
        expect(await body.evaluate((it) => it.scrollWidth - it.clientWidth)).toBeLessThanOrEqual(0);
      }
    }

    await page.keyboard.press("Escape");
    const question = page.getByRole("dialog", { name: "Discard the changes to this Integration?" });
    await question.getByRole("button", { name: "Keep editing" }).click();
    await form.getByRole("button", { name: "Save Integration" }).click();
    await expect(form).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Edit Library" })).toBeVisible();

    const answer = await (await page.request.get("/api/integrations")).text();
    expect(answer).not.toContain("typed-to-test");
    expect(answer).not.toContain(String(port));
    savedId = JSON.parse(answer).integrations.at(-1).id;

    await page.getByRole("button", { name: "Edit Library" }).click();
    const again = page.getByRole("dialog", { name: "Edit Library" });
    await expect(again.getByLabel("Path")).toHaveValue("/api/shelves/{number}");
    await expect(again.getByLabel("Test address")).toHaveValue("");
    await expect(again.getByLabel("Test key")).toHaveValue("");
    await page.keyboard.press("Escape");
    await expect(again).toHaveCount(0);
  } finally {
    if (savedId) await page.request.delete(`/api/integrations/${savedId}`);
    service.closeAllConnections();
    service.close();
  }
});

test("Integration import refusal, import success and duplicate messages stay in view", async ({
  page,
}) => {
  const createdIds: string[] = [];
  try {
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();

    const validFile = {
      integrationFormat: 1,
      name: "Shared Meter",
      key: { kind: "none" },
      extraFields: [],
      routes: [{ name: "status", path: "/api/status" }],
      figures: [{ id: "count", description: "Count", expression: "status.count", unit: "number" }],
    };

    const expectInViewport = async (
      locator: ReturnType<typeof page.locator>,
      viewportHeight: number,
    ) => {
      await expect(locator).toBeVisible();
      const [box, headerBox] = await Promise.all([
        locator.boundingBox(),
        page.locator(".varanda-header").boundingBox(),
      ]);
      if (!box) throw new Error("Expected message to have a bounding box");
      const headerBottom = headerBox ? Math.max(0, headerBox.y + headerBox.height) : 0;
      expect(box.y).toBeGreaterThanOrEqual(headerBottom - 1);
      expect(box.y + box.height).toBeLessThanOrEqual(viewportHeight + 1);
    };

    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 320, height: 640 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto("/settings");
      await openSection(page, "Integrations");

      const section = page.getByRole("region", { name: "Integrations" });
      const importButton = section.getByRole("button", { name: "Import Integration File" });
      const fileInput = section.locator('input[type="file"]');

      await importButton.scrollIntoViewIfNeeded();
      await fileInput.setInputFiles({
        name: "broken.json",
        mimeType: "application/json",
        buffer: Buffer.from("{"),
      });
      await expectInViewport(section.getByRole("alert"), viewport.height);

      const name = `Shared Meter ${viewport.width}`;
      await fileInput.setInputFiles({
        name: "shared-meter.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify({ ...validFile, name })),
      });
      const review = page.getByRole("dialog", { name: "Review Integration File" });
      await review.getByRole("button", { name: "Import Integration" }).click();
      await expect(review).toHaveCount(0);

      const importedStatus = section.getByRole("status");
      await expect(importedStatus).toHaveText(`${name} was imported.`);
      await expectInViewport(importedStatus, viewport.height);

      const listAfterImport = (await (await page.request.get("/api/integrations")).json()) as {
        integrations: { id: string; definition: { name: string } }[];
      };
      const imported = listAfterImport.integrations.find((item) => item.definition.name === name);
      if (imported) createdIds.push(imported.id);
    }

    // Duplicating a ready-made Integration from the top of the section brings its status into view.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const section = page.getByRole("region", { name: "Integrations" });
    await section.getByRole("button", { name: "Duplicate Jellyfin" }).click();
    const duplicatedStatus = section.getByRole("status");
    await expect(duplicatedStatus).toHaveText("Jellyfin copy was added.");
    await expectInViewport(duplicatedStatus, 800);

    const listAfterDuplicate = (await (await page.request.get("/api/integrations")).json()) as {
      integrations: { id: string; definition: { name: string } }[];
    };
    const duplicate = listAfterDuplicate.integrations.find(
      (item) => item.definition.name === "Jellyfin copy",
    );
    if (duplicate) createdIds.push(duplicate.id);
  } finally {
    for (const id of createdIds) {
      await page.request.delete(`/api/integrations/${id}`);
    }
  }
});

test("Import review dialog keeps a failed import error visible above the fold", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();

  // Matches Jellyfin's Integration File so the review dialog body overflows and scrolls.
  const jellyfinFile = {
    integrationFormat: 1,
    name: "Jellyfin",
    key: { kind: "header", name: "Authorization", pattern: 'MediaBrowser Token="{key}"' },
    extraFields: [],
    routes: [
      { name: "counts", path: "/Items/Counts" },
      { name: "sessions", path: "/Sessions" },
    ],
    figures: [
      {
        id: "movies",
        description: { en: "Movies", pt: "Filmes" },
        expression: "counts.MovieCount",
        unit: "number",
      },
      {
        id: "series",
        description: { en: "Series", pt: "Séries" },
        expression: "counts.SeriesCount",
        unit: "number",
      },
      {
        id: "episodes",
        description: { en: "Episodes", pt: "Episódios" },
        expression: "counts.EpisodeCount",
        unit: "number",
      },
      {
        id: "playing",
        description: { en: "Playing", pt: "Reproduzindo" },
        expression: "length(sessions[?NowPlayingItem != null])",
        unit: "number",
      },
    ],
    list: {
      rows: "sessions[?NowPlayingItem != null]",
      title:
        "NowPlayingItem.SeriesName && join(' — ', [NowPlayingItem.SeriesName, NowPlayingItem.Name]) || NowPlayingItem.Name",
      detail: "UserName",
      progress:
        "(NowPlayingItem.RunTimeTicks > `0` && PlayState.PositionTicks != null) && (PlayState.PositionTicks / NowPlayingItem.RunTimeTicks) || (TranscodingInfo.CompletionPercentage != null && TranscodingInfo.CompletionPercentage / `100`)",
      progressScale: "fraction",
    },
  };

  await page.route("**/api/integrations/import", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ code: "internal" }),
    }),
  );

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 320, height: 640 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/settings");
    await openSection(page, "Integrations");

    const section = page.getByRole("region", { name: "Integrations" });
    const fileInput = section.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "jellyfin.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(jellyfinFile)),
    });

    const review = page.getByRole("dialog", { name: "Review Integration File" });
    await expect(review).toBeVisible();

    const body = review.locator(".varanda-dialog-body");
    expect(await body.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(
      true,
    );

    await review.getByRole("button", { name: "Import Integration" }).click();

    const alert = review.getByRole("alert");
    await expect(alert).toBeVisible();

    const [alertBox, dialogBox] = await Promise.all([alert.boundingBox(), review.boundingBox()]);
    if (!alertBox || !dialogBox) throw new Error("Expected alert and dialog bounding boxes");
    expect(alertBox.y).toBeGreaterThanOrEqual(dialogBox.y);
    expect(alertBox.y + alertBox.height).toBeLessThanOrEqual(
      Math.min(dialogBox.y + dialogBox.height, viewport.height) + 1,
    );
    expect(
      await review.evaluate((element) => element.scrollWidth - element.clientWidth),
    ).toBeLessThanOrEqual(0);

    await review.getByRole("button", { name: "Cancel" }).click();
    await expect(review).toHaveCount(0);
  }
});

test("keyboard focus returns to the trigger after closing Integration dialogs", async ({
  page,
}) => {
  const createdIds: string[] = [];
  const validFile = {
    integrationFormat: 1,
    name: "Keyboard Focus Check",
    key: { kind: "none" },
    extraFields: [],
    routes: [{ name: "status", path: "/api/status" }],
    figures: [{ id: "count", description: "Count", expression: "status.count", unit: "number" }],
  };

  try {
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
    await page.goto("/settings");
    await openSection(page, "Integrations");

    const section = page.getByRole("region", { name: "Integrations" });
    const importButton = section.getByRole("button", { name: "Import Integration File" });
    const pickFile = async (name: string) => {
      const chooser = page.waitForEvent("filechooser");
      await importButton.focus();
      await page.keyboard.press("Enter");
      await (await chooser).setFiles({
        name: "keyboard-focus.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify({ ...validFile, name })),
      });
    };
    const tabTo = async (target: ReturnType<typeof page.getByRole>) => {
      for (let step = 0; step < 30; step += 1) {
        if (await target.evaluate((element) => element === document.activeElement)) return;
        await page.keyboard.press("Tab");
      }
      throw new Error("Could not reach button with Tab");
    };

    // Review dialog: Cancel with keyboard returns focus to "Import Integration File".
    await pickFile("Keyboard Focus Cancel");
    const review = page.getByRole("dialog", { name: "Review Integration File" });
    await expect(review).toBeVisible();
    await tabTo(review.getByRole("button", { name: "Cancel" }));
    await page.keyboard.press("Enter");
    await expect(review).toHaveCount(0);
    await expect(importButton).toBeFocused();

    // Review dialog: Import Integration with keyboard returns focus to "Import Integration File".
    await pickFile("Keyboard Focus Import");
    await expect(review).toBeVisible();
    await tabTo(review.getByRole("button", { name: "Import Integration" }));
    await page.keyboard.press("Enter");
    await expect(review).toHaveCount(0);
    await expect(section.getByRole("status")).toHaveText("Keyboard Focus Import was imported.");
    await expect(importButton).toBeFocused();

    // View dialog: Close with keyboard returns focus to "View Jellyfin".
    const viewButton = section.getByRole("button", { name: "View Jellyfin" });
    await viewButton.focus();
    await page.keyboard.press("Enter");
    const viewDialog = page.getByRole("dialog", { name: "Jellyfin" });
    await expect(viewDialog).toBeVisible();
    await tabTo(viewDialog.getByRole("button", { name: "Close" }));
    await page.keyboard.press("Enter");
    await expect(viewDialog).toHaveCount(0);
    await expect(viewButton).toBeFocused();

    // View dialog: Duplicate with keyboard returns focus to "View Jellyfin".
    await page.keyboard.press("Enter");
    await expect(viewDialog).toBeVisible();
    await tabTo(viewDialog.getByRole("button", { name: "Duplicate" }));
    await page.keyboard.press("Enter");
    await expect(viewDialog).toHaveCount(0);
    await expect(section.getByRole("status")).toHaveText("Jellyfin copy was added.");
    await expect(viewButton).toBeFocused();

    const list = (await (await page.request.get("/api/integrations")).json()) as {
      integrations: { id: string; definition: { name: string } }[];
    };
    for (const name of ["Keyboard Focus Import", "Jellyfin copy"]) {
      const created = list.integrations.find((item) => item.definition.name === name);
      if (created) createdIds.push(created.id);
    }
  } finally {
    for (const id of createdIds) {
      await page.request.delete(`/api/integrations/${id}`);
    }
  }
});

test("Add Block searches the Integration catalog, tests in step 2, and opens the summary panel", async ({
  page,
}) => {
  await serveIcons(page, { jellyfin: ["#00a4dc"] });
  const standIn = await startJellyfin();
  standIn.acceptKey();
  let before: unknown;
  try {
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
    before = await (await page.request.get("/api/page")).json();

    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Edit page" }).click();
    await page.getByRole("button", { name: "Add Block" }).click();

    const catalog = page.getByRole("dialog", { name: "Add Block" });
    const search = catalog.getByRole("searchbox", { name: "Search" });
    await expect(search).toBeFocused();
    const jellyfinOption = catalog.getByRole("button", { name: /Jellyfin/ });
    await expect(jellyfinOption.locator(".varanda-catalog-icon")).toHaveAttribute(
      "data-has-image",
      "true",
    );
    await expect(
      catalog.getByRole("button", { name: /Service Group/ }).locator(".varanda-catalog-icon"),
    ).not.toHaveAttribute("data-has-image");
    await search.fill("jelly");
    await expect(catalog.getByRole("button", { name: /Pi-hole/ })).toHaveCount(0);
    await jellyfinOption.click();

    const config = page.getByRole("dialog", { name: "Configure Jellyfin" });
    await expect(config.getByLabel("Name", { exact: true })).toHaveValue("Jellyfin");
    await config.getByLabel("Name", { exact: true }).fill("Catalog Jellyfin");
    await config.getByLabel("Group").selectOption("__new__");
    await config.getByLabel("New Group name").fill("Catalog Media");
    await config.getByLabel("Link").fill(standIn.address);
    await config.getByLabel("Key").fill("wrong");
    await config.getByRole("button", { name: "Test connection" }).click();
    await expect(config.getByText(/It answered/)).toBeVisible();
    await expect(config.getByText("142")).toBeVisible();

    await config.getByRole("button", { name: "Add to page" }).click();
    await expect(config).toHaveCount(0);

    const panel = page.locator(".varanda-editor-panel");
    await expect(panel).toBeVisible();
    await expect(panel.locator(".varanda-panel-summary")).toContainText("Jellyfin");
    await panel.getByRole("button", { name: "Done" }).click();
    await expect(panel).toHaveCount(0);

    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("searchbox")).toBeVisible();
    const banner = page.locator('.varanda-service[data-name="Catalog Jellyfin"]');
    await expect(banner.getByText("142")).toBeVisible();
  } finally {
    if (before) {
      const current = await (await page.request.get("/api/page")).json();
      await page.request.put("/api/page", { data: { before: current, after: before } });
    }
    standIn.stop();
  }
});
