import { expect, type Locator } from "@playwright/test";
import { password } from "./administrator.ts";
import { colorText } from "./colors.ts";
import { openSection } from "./settings.ts";
import { serveIcons, test } from "./test.ts";

test("the Administrator starts an empty page with a Server", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Add Groups with your Services, or Servers")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add the first Group" })).toBeVisible();
  const before = await (await page.request.get("/api/page")).json();

  await page.getByRole("button", { name: "Add a Server" }).click();
  const panel = page.locator(".varanda-editor-panel");
  await expect(panel.getByLabel("Name")).toBeFocused();
  await page.keyboard.type("NAS");
  await panel.getByLabel("Glances address").fill("http://localhost:9");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("region", { name: "NAS" })).toBeVisible();
  await expect(page.locator(".varanda-group-name")).toHaveCount(0);

  // The next test starts from an empty Page.
  const after = await (await page.request.get("/api/page")).json();
  const restored = await page.request.put("/api/page", { data: { before: after, after: before } });
  expect(restored.ok()).toBe(true);
});

test("the Administrator builds the page and opens Services from it", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/");

  await page.getByRole("button", { name: "Add the first Group" }).click();
  await expect(page.getByLabel("Group name")).toBeFocused();
  await page.keyboard.type("Media");
  await expect(page.getByRole("region", { name: "Media" })).toBeVisible();
  await page.getByRole("button", { name: "Add Block" }).click();
  const catalog = page.getByRole("dialog");
  await catalog.getByRole("button", { name: /Service Group/ }).click();
  await expect(catalog.getByLabel("Group name")).toBeFocused();
  await page.keyboard.type("Network");
  await catalog.getByRole("button", { name: "Add Group" }).click();
  await expect(catalog).toHaveCount(0);

  const panel = page.locator(".varanda-editor-panel");
  for (const name of ["Plex", "Jellyfin", "Router"]) {
    await page.getByRole("button", { name: "Add Service to Media" }).click();
    await catalog.getByRole("button", { name: /Plain Service/ }).click();
    await expect(catalog.getByLabel("Name")).toBeFocused();
    await page.keyboard.type(name);
    await catalog.getByLabel("Link").fill(`http://localhost:3100/api/health?${name}`);
    await catalog.getByRole("button", { name: "Add Service" }).click();
    await expect(panel).toBeVisible();
    await panel.getByRole("button", { name: "Done" }).click();
    await expect(panel).toHaveCount(0);
  }

  // By dragging: Jellyfin before Plex, Router to the empty Group, and that Group to the front.
  const services = (group: string) =>
    page.getByRole("region", { name: group }).locator(".varanda-service-name");
  const top = { targetPosition: { x: 60, y: 6 } };
  await page.getByRole("button", { name: "Move Jellyfin" }).dragTo(services("Media").first(), top);
  await expect(services("Media")).toHaveText(["Jellyfin", "Plex", "Router"]);
  await page
    .getByRole("button", { name: "Move Router" })
    .dragTo(page.getByRole("button", { name: "Add Service to Network" }));
  await expect(services("Network")).toHaveText(["Router"]);
  const groups = page.locator(".varanda-group-name");
  await page
    .getByRole("button", { name: "Move Network" })
    .dragTo(page.getByRole("region", { name: "Media" }), { targetPosition: { x: 20, y: 150 } });
  await expect(groups).toHaveText(["Network", "Media"]);

  // The same with the keyboard. The focus stays on what moves, also from one Group to the next.
  await page.getByRole("button", { name: "Move Router" }).press("ArrowRight");
  await expect(services("Media")).toHaveText(["Router", "Jellyfin", "Plex"]);
  await expect(page.getByRole("button", { name: "Move Router" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(services("Network")).toHaveText(["Router"]);

  // The same with the buttons of the panel, one undo step for each move.
  const earlier = panel.getByRole("button", { name: "Move earlier" });
  const later = panel.getByRole("button", { name: "Move later" });
  await page.getByRole("button", { name: "Edit Router" }).click();
  await expect(earlier).toBeDisabled();
  await later.click();
  await expect(services("Media")).toHaveText(["Router", "Jellyfin", "Plex"]);
  await expect(later).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(services("Media")).toHaveText(["Jellyfin", "Plex", "Router"]);
  await expect(later).toBeDisabled();
  await expect(earlier).toBeFocused();
  for (const names of [
    ["Jellyfin", "Router", "Plex"],
    ["Router", "Jellyfin", "Plex"],
    ["Jellyfin", "Plex"],
  ]) {
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(services("Media")).toHaveText(names);
  }
  await page.getByRole("button", { name: "Edit Network" }).click();
  await expect(earlier).toBeDisabled();
  await later.click();
  await expect(groups).toHaveText(["Media", "Network"]);
  await expect(earlier).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(groups).toHaveText(["Network", "Media"]);
  await page.keyboard.press("Escape");

  // Its right edge makes a Group wider, by hand and with the keyboard.
  const media = page.getByRole("region", { name: "Media" });
  const width = page.getByRole("slider", { name: "Width of Media" });
  const edge = await width.boundingBox();
  const grid = await page.locator(".varanda-groups").boundingBox();
  if (!edge || !grid) throw new Error("The editor is not in place");
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2 + grid.width / 6, edge.y + edge.height / 2);
  await page.mouse.up();
  await expect(media).toHaveAttribute("data-columns", "6");
  await width.press("ArrowRight");
  await expect(media).toHaveAttribute("data-columns", "7");

  // What changes in the panel changes on the page at once, and can be undone.
  await page.getByRole("button", { name: "Edit Media" }).click();
  await panel.getByRole("slider", { name: "Width" }).fill("12");
  await expect(media).toHaveAttribute("data-columns", "12");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(media).toHaveAttribute("data-columns", "7");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(media).toHaveAttribute("data-columns", "12");
  await page.keyboard.press("Control+z");
  await expect(media).toHaveAttribute("data-columns", "7");

  await page.getByRole("button", { name: "Edit Plex" }).click();
  await panel.getByRole("radio", { name: "Tile" }).check();
  await expect(page.locator('[data-name="Plex"]')).toHaveAttribute("data-shown-as", "tile");
  // The panel covers what is on its side of the page until it is closed.
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Edit Router" }).click();
  await panel.getByRole("button", { name: "Delete Service" }).click();
  await expect(services("Network")).toHaveCount(0);

  // It does not ask first: it says what went, with the way back one press away.
  const deleted = page.locator(".varanda-deleted");
  await expect(deleted.getByRole("status")).toHaveText("Deleted Router");
  await expect(deleted.getByRole("button", { name: "Undo" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(services("Network")).toHaveText(["Router"]);
  await page.getByRole("button", { name: "Edit Router" }).click();
  await panel.getByRole("button", { name: "Delete Service" }).click();

  // And it covers neither Save nor a panel, also on a phone.
  const computer = page.viewportSize() ?? { width: 1280, height: 720 };
  await page.getByRole("button", { name: "Edit Plex" }).click();
  for (const size of [computer, { width: 640, height: 720 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    for (const other of [panel, page.getByRole("button", { name: "Save" })]) {
      await expect.poll(async () => overlap(await deleted.boundingBox(), other)).toBe(false);
    }
  }
  await page.setViewportSize(computer);
  await page.keyboard.press("Escape");

  // Something unfinished is pointed out instead of saved.
  await page.getByRole("button", { name: "Edit Network" }).click();
  await panel.getByLabel("Group name").fill("");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByLabel("Group name")).toBeFocused();
  await expect(panel.getByLabel("Group name")).toHaveValue("");
  await panel.getByLabel("Group name").fill("Network");
  await panel.getByRole("button", { name: "Done" }).click();

  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.reload();
  // Network has no Services, so only the editor shows it.
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Media"]);
  await expect(page.getByRole("listitem").getByRole("link")).toHaveText(["Jellyfin", "Plex"]);
  await expect(page.getByRole("listitem").getByText(/^Online/)).toHaveCount(2);
  await expect(page.getByRole("region", { name: "Media" })).toHaveAttribute("data-columns", "7");
  await expect(page.locator('[data-name="Plex"]')).toHaveAttribute("data-shown-as", "tile");

  await page.getByRole("link", { name: "Plex" }).click();
  await expect(page).toHaveURL("/api/health?Plex");

  await page.goBack();
  await page.getByRole("searchbox").fill("jelly");
  await expect(page.getByRole("listitem").getByRole("link")).toHaveText(["Jellyfin"]);
  await page.getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL("/api/health?Jellyfin");
});

test("edits can be canceled, and the page can be made wider", async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 900 });
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  const names = page.getByRole("listitem").getByRole("link");
  await expect(names).toHaveText(["Jellyfin", "Plex"]);
  const edit = async () => {
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Edit page" }).click();
  };
  const content = page.locator(".varanda-groups");
  const widthOf = async () => (await content.boundingBox())?.width ?? 0;
  const normal = await widthOf();

  await edit();
  await page.getByRole("button", { name: "Page width" }).click();
  await page.getByRole("radio", { name: "Full" }).check();
  await expect.poll(widthOf).toBeGreaterThan(normal * 1.5);
  await page.getByRole("button", { name: "Edit Plex" }).click();
  await page.getByRole("button", { name: "Delete Service" }).click();

  await page.getByRole("link", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Leave without saving" }).click();
  await expect(names).toHaveText(["Jellyfin", "Plex"]);
  expect(await widthOf()).toBe(normal);

  await edit();
  await page.getByRole("button", { name: "Page width" }).click();
  await page.getByRole("radio", { name: "Wide" }).check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(names).toHaveText(["Jellyfin", "Plex"]);
  await page.reload();
  await expect.poll(widthOf).toBeGreaterThan(normal * 1.2);
});

test("Groups and Services can look different from the Theme", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  const panel = page.locator(".varanda-editor-panel");
  const plex = page.locator('[data-name="Plex"]');
  const jellyfin = page.locator('[data-name="Jellyfin"]');

  await page.getByRole("button", { name: "Edit Media" }).click();
  await panel.getByText("Group background").click();
  await panel.getByLabel("Background behind the whole Group").check();
  await expect(page.locator(".varanda-group-background")).toHaveCount(1);
  await expect(panel.getByLabel("Background behind the name")).toBeChecked();
  await panel.getByText("Group background").click();
  await panel.getByText("Look of its Services").click();
  await panel.getByRole("radio", { name: "Other" }).check();
  await colorText(panel, "Chosen color").fill("#102030");
  await expect(jellyfin).toHaveCSS("background-color", "color(srgb 0.0627451 0.12549 0.188235)");
  await expect(jellyfin).toHaveCSS("color", "rgb(255, 255, 255)");
  await page.keyboard.press("Escape");

  // A Service follows its Group, except in what it has of its own.
  await page.getByRole("button", { name: "Edit Plex" }).click();
  await panel.getByText("Look", { exact: true }).click();
  await panel.getByLabel("Opacity").fill("50");
  await panel.getByLabel("Blur").fill("25");
  await panel.getByLabel("Border").fill("2");
  await panel.getByLabel("Rounded corners").fill("0");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.reload();
  await expect(plex).toHaveCSS("background-color", /0\.188235 \/ 0\.5/);
  await expect(plex).toHaveCSS("backdrop-filter", "blur(10px)");
  await expect(plex).toHaveCSS("border-width", "2px");
  await expect(plex).toHaveCSS("border-radius", "0px");
  await expect(jellyfin).toHaveCSS("border-radius", "20px");
  await expect(jellyfin).toHaveCSS("backdrop-filter", "none");
});

test("Services open in a new tab when the Administrator prefers it", async ({ page }) => {
  await page.goto("/settings");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await openSection(page, "Page");
  await page.getByLabel("Open Services in a new tab").check();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.getByRole("link", { name: "Back to the page" }).click();

  const fromLink = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Plex" }).click();
  await expect(await fromLink).toHaveURL("/api/health?Plex");

  await page.getByRole("searchbox").fill("jelly");
  const fromSearch = page.waitForEvent("popup");
  await page.getByRole("searchbox").press("Enter");
  await expect(await fromSearch).toHaveURL("/api/health?Jellyfin");
  await expect(page).toHaveURL("/");
});

test("on a 320px phone, every editor toolbar action is visible and clickable in English and Portuguese", async ({
  browser,
}) => {
  for (const [locale, labels] of [
    [
      "en-US",
      {
        password: "Password",
        logIn: "Log in",
        menu: "Menu",
        editPage: "Edit page",
        editing: "Editing the page",
        undo: "Undo",
        redo: "Redo",
        header: "Header",
        pageWidth: "Page width",
        cancel: "Cancel",
        save: "Save",
        pagePanel: "Page",
        headerPanel: "Header",
      },
    ],
    [
      "pt-BR",
      {
        password: "Senha",
        logIn: "Entrar",
        menu: "Menu",
        editPage: "Editar página",
        editing: "Editando a página",
        undo: "Desfazer",
        redo: "Refazer",
        header: "Cabeçalho",
        pageWidth: "Largura da página",
        cancel: "Cancelar",
        save: "Salvar",
        pagePanel: "Página",
        headerPanel: "Cabeçalho",
      },
    ],
  ] as const) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    try {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto("/");
      await page.getByLabel(labels.password).fill(password);
      await page.getByRole("button", { name: labels.logIn }).click();
      await page.getByRole("button", { name: labels.menu }).click();
      await page.getByRole("link", { name: labels.editPage }).click();

      const bar = page.locator(".varanda-bar");
      const title = bar.getByRole("heading", { name: labels.editing });
      await expect(title).toBeInViewport({ ratio: 1 });
      const titleBox = await title.boundingBox();
      expect(titleBox?.width ?? 0).toBeGreaterThan(50);
      expect(titleBox?.height ?? 0).toBeGreaterThan(14);
      expect(await title.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);

      const undo = bar.getByRole("button", { name: labels.undo });
      const redo = bar.getByRole("button", { name: labels.redo });
      const header = bar.getByRole("button", { name: labels.header, exact: true });
      const pageWidth = bar.getByRole("button", { name: labels.pageWidth, exact: true });
      const cancel = bar.getByRole("link", { name: labels.cancel });
      const save = bar.getByRole("button", { name: labels.save });

      for (const control of [undo, redo, header, pageWidth, cancel, save]) {
        await expect(control).toBeInViewport({ ratio: 1 });
      }
      for (const [button, tooltip] of [
        [undo, labels.undo],
        [redo, labels.redo],
        [header, labels.header],
        [pageWidth, labels.pageWidth],
      ] as const) {
        await expect(button).toHaveAttribute("title", tooltip);
      }

      expect(await bar.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
      const pageOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(pageOverflow).toBeLessThanOrEqual(0);

      // Header and Page width are reachable and clickable on a small phone.
      await header.click();
      await expect(page.getByRole("form", { name: labels.headerPanel })).toBeVisible();
      await pageWidth.click();
      await expect(page.getByRole("form", { name: labels.pagePanel })).toBeVisible();

      // On a tablet too, edit mode stays visible and the panel clears the two-row bar.
      await page.setViewportSize({ width: 768, height: 900 });
      await expect(title).toBeInViewport({ ratio: 1 });
      expect(await bar.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
      const barBox = await bar.boundingBox();
      const panelBox = await page.locator(".varanda-editor-panel").boundingBox();
      expect(panelBox?.y ?? 0).toBeGreaterThanOrEqual((barBox?.y ?? 0) + (barBox?.height ?? 0));
    } finally {
      await context.close();
    }
  }
});

test("in the editor, the Tile grip stays clear of the icon and touch targets are 44px on phones", async ({
  page,
}) => {
  await serveIcons(page, { plex: ["#e5a00d"], "plex-alt": ["#282a2d"] });
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();

  // Outside the editor, the Tile keeps its normal padding and has no drag grip.
  const tile = page.locator('[data-name="Plex"]');
  await expect(tile).toHaveAttribute("data-shown-as", "tile");
  await expect(tile).toHaveCSS("padding-top", "12px");
  await expect(tile.locator(".varanda-grip")).toHaveCount(0);

  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await expect(page.getByRole("heading", { name: "Editing the page" })).toBeVisible();

  const grip = tile.locator(".varanda-grip");
  const icon = tile.locator(".varanda-service-icon");
  const name = tile.locator(".varanda-service-name");

  // At 320px and 375px, the grip sits above the icon and name and is at least 44px tall.
  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 667 });
    const [gripBox, iconBox, nameBox] = await Promise.all([
      grip.boundingBox(),
      icon.boundingBox(),
      name.boundingBox(),
    ]);
    if (!gripBox || !iconBox || !nameBox) throw new Error("The Tile is not in place");
    expect(gripBox.height).toBeGreaterThanOrEqual(44);
    expect(gripBox.y + gripBox.height).toBeLessThanOrEqual(iconBox.y);
    expect(gripBox.y + gripBox.height).toBeLessThanOrEqual(nameBox.y);
  }

  // On a phone, choice options, icon chips and city chips are at least 44px tall.
  await page.setViewportSize({ width: 375, height: 667 });
  const panel = page.locator(".varanda-editor-panel");
  await name.click();
  const choiceBox = await panel.locator(".varanda-choice-option").first().boundingBox();
  expect(choiceBox?.height ?? 0).toBeGreaterThanOrEqual(44);

  await panel.getByText("Icon", { exact: true }).click();
  const iconChip = panel.locator(".varanda-icon-names .varanda-button").first();
  await expect(iconChip).toBeVisible();
  expect((await iconChip.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);

  await page.getByRole("button", { name: "Header", exact: true }).click();
  await panel.getByRole("checkbox", { name: "Weather" }).click();
  await panel.getByRole("searchbox", { name: "City" }).fill("Santos");
  const cityChip = panel.locator(".varanda-city-names .varanda-button").first();
  await expect(cityChip).toBeVisible();
  expect((await cityChip.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await page.keyboard.press("Escape");

  // In a narrow 3-column Group on desktop, the grip still never overlaps the icon or name.
  await page.setViewportSize({ width: 1104, height: 800 });
  await page.getByRole("button", { name: "Edit Media" }).click();
  await panel.getByRole("slider", { name: "Width" }).fill("3");
  await page.keyboard.press("Escape");
  const [narrowGrip, narrowIcon, narrowName] = await Promise.all([
    grip.boundingBox(),
    icon.boundingBox(),
    name.boundingBox(),
  ]);
  if (!narrowGrip || !narrowIcon || !narrowName) throw new Error("The Tile is not in place");
  expect(narrowGrip.y + narrowGrip.height).toBeLessThanOrEqual(narrowIcon.y);
  expect(narrowGrip.y + narrowGrip.height).toBeLessThanOrEqual(narrowName.y);
});

type Box = { x: number; y: number; width: number; height: number } | null;

async function overlap(box: Box, other: Locator) {
  const otherBox = await other.boundingBox();
  if (!box || !otherBox) throw new Error("Both must be in sight.");
  return (
    box.x < otherBox.x + otherBox.width &&
    otherBox.x < box.x + box.width &&
    box.y < otherBox.y + otherBox.height &&
    otherBox.y < box.y + box.height
  );
}
