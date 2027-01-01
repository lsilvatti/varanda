import { expect } from "@playwright/test";
import { password } from "./administrator.ts";
import { startGlances } from "./glances.ts";
import { test } from "./test.ts";

test("a Server shows its figures, and says when it stops answering", async ({ page }) => {
  // Two questions, five seconds apart, have to fail.
  test.setTimeout(40_000);
  const glances = await startGlances();
  await page.goto("/");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Edit page" }).click();
  await page.getByRole("button", { name: "Add Block" }).click();
  const catalog = page.getByRole("dialog");
  await catalog.getByRole("button", { name: /Server \(Glances\)/ }).click();
  await catalog.getByLabel("Name").fill("NAS");
  await catalog.getByLabel("Glances address").fill(glances.address);
  await catalog.getByRole("button", { name: "Test connection" }).click();
  await expect(catalog.getByRole("alert")).toHaveText("Glances refused the user or the password.");
  await catalog.getByText("Glances authentication").click();
  await catalog.getByLabel("Password", { exact: true }).fill("secret");
  await catalog.getByRole("button", { name: "Test connection" }).click();
  await expect(catalog.getByRole("status")).toHaveText(
    "Connected: Processor, Memory, 1 GPU, 2 disks, 1 network adapter.",
  );
  await catalog.getByRole("button", { name: "Add Server" }).click();

  const panel = page.locator(".varanda-editor-panel");
  const server = page.getByRole("region", { name: "NAS" });
  await panel.getByLabel("Link (optional)").fill("https://nas.example.com");
  await expect(server.getByRole("link", { name: "NAS" })).toHaveCount(0);
  await expect(server.getByText("23%")).toBeVisible();

  // Just added, so it is the last Block.
  await expect(panel.getByRole("button", { name: "Move earlier" })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Move later" })).toBeDisabled();
  await panel.getByRole("radio", { name: "History" }).check();
  await panel.getByRole("radio", { name: "List" }).check();
  await expect(server).toHaveAttribute("data-layout", "list");
  await panel.getByText("What to show").click();
  await expect(server.locator("[data-is-almost-full]")).toHaveCount(1);
  await panel.getByRole("slider", { name: "Mark from 90% in use" }).fill("50");
  await expect(server.locator("[data-is-almost-full]")).toHaveCount(2);
  await panel.getByRole("checkbox", { name: /^Mark memory/ }).uncheck();
  await expect(server.locator("[data-is-almost-full]")).toHaveCount(0);
  await panel.getByRole("checkbox", { name: /^Mark memory/ }).check();
  await panel.getByRole("slider", { name: "Mark from 90% in use" }).fill("93");
  await panel.getByRole("button", { name: "Options for Disks" }).click();
  await panel
    .getByRole("textbox", { name: "Display name", description: "/mnt/films" })
    .fill("Films");
  await panel.getByRole("checkbox", { name: "GPU" }).uncheck();
  await panel.getByRole("button", { name: "Options for Disks" }).click();
  await panel.getByRole("button", { name: "Options for Network" }).click();
  await panel.getByRole("textbox", { name: "Display name", description: "eth0" }).fill("Internet");
  await panel.getByRole("button", { name: "Options for Network" }).click();
  await panel.getByRole("button", { name: "Options for Memory" }).click();
  await panel.getByRole("textbox", { name: "Label" }).fill("RAM");
  await panel.getByRole("combobox", { name: "Style" }).selectOption("Ring");
  await panel.getByRole("button", { name: "Move Memory", exact: true }).press("ArrowUp");
  await expect(page.getByText("Memory is now at position 1.")).toBeAttached();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.reload();

  await expect(server).toHaveAttribute("data-layout", "list");
  await expect(server.getByRole("link", { name: "NAS" })).toHaveAttribute(
    "href",
    "https://nas.example.com",
  );
  await expect(server.locator("dt")).toHaveText([
    "RAM",
    "Processor",
    "System disk",
    "Films",
    "Received (RX)",
    "Sent (TX)",
  ]);
  await expect(server.locator(".varanda-figure-model")).toHaveText([
    "Intel Core i5-8500T",
    "Internet",
    "Internet",
  ]);
  await expect(server.locator("[data-is-almost-full]")).toContainText("Films");
  // Disks change too slowly for a chart.
  await expect(server.locator(".varanda-history")).toHaveCount(3);
  await expect(server.locator(".varanda-ring")).toHaveCount(1);
  await expect(server.locator(".varanda-meter")).toHaveCount(2);
  await expect(server.getByTitle(/: 23%$/)).toBeVisible();
  // Readable without pointing at a column.
  await expect(server.getByText("5 min · min 23% · max 23%")).toBeVisible();
  await expect(server.getByText("5 min · min 13 MB/s · max 13 MB/s")).toBeVisible();
  await expect(server.getByText("16 GB of 32 GB")).toBeVisible();
  await expect(server.getByText("On for 12 days")).toBeVisible();

  // The password is still there, but the browser cannot see it.
  const saved = await (await page.request.get("/api/page")).text();
  expect(saved).toContain('"password":{"kind":"stored"}');
  expect(saved).not.toContain("secret");

  // Sizes and speeds change together with the unit chosen in the Settings.
  const settings = await (await page.request.get("/api/settings")).json();
  const headers = { origin: new URL(page.url()).origin };
  const saveUnit = (sizeUnit: string) =>
    page.request.put("/api/settings", { headers, data: { ...settings, sizeUnit } });
  expect((await saveUnit("binary")).ok()).toBe(true);
  await page.reload();
  await expect(server.getByText("16 GiB of 32 GiB")).toBeVisible();
  await expect(server.getByText("12 MiB/s", { exact: true })).toBeVisible();
  await saveUnit("automatic");
  await page.reload();
  await expect(server.getByText("16 GB of 32 GB")).toBeVisible();

  glances.stop();
  await expect(server).toHaveAttribute("data-status", "offline", { timeout: 20_000 });
  await expect(server.getByText(/^No answer since/)).toBeVisible();
  await expect(server.locator("dt")).toHaveCount(0);
});

test("Server ring figures stay readable at 200% text on narrow screens", async ({ page }) => {
  const glances = await startGlances();
  try {
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Edit page" }).click();
    await page.getByRole("button", { name: "Add Block" }).click();
    const catalog = page.getByRole("dialog");
    await catalog.getByRole("button", { name: /Server \(Glances\)/ }).click();
    await catalog.getByLabel("Name").fill("Ring host");
    await catalog.getByLabel("Glances address").fill(glances.address);
    await catalog.getByText("Glances authentication").click();
    await catalog.getByLabel("Password", { exact: true }).fill("secret");
    await catalog.getByRole("button", { name: "Test connection" }).click();
    await catalog.getByRole("button", { name: "Add Server" }).click();

    const panel = page.locator(".varanda-editor-panel");
    const server = page.getByRole("region", { name: "Ring host" });
    await expect(server.getByText("23%")).toBeVisible();
    await panel.getByRole("radio", { name: "Ring" }).check();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("searchbox")).toBeVisible();

    const measureRings = () =>
      server.evaluate((section) => {
        const figures = section.querySelector(".varanda-figures");
        const figuresWidth = figures?.getBoundingClientRect().width ?? 0;
        const rectOf = (element: Element, selector: string) => {
          const { left, right, top, bottom, width } =
            element.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
          return { left, right, top, bottom, width };
        };
        const rows = [...section.querySelectorAll('.varanda-figure[data-shown-as="ring"]')].map(
          (figure) => {
            const ring = rectOf(figure, ".varanda-ring");
            const value = rectOf(figure, ".varanda-figure-value");
            const name = rectOf(figure, ".varanda-figure-name");
            const textWidths = [
              ".varanda-figure-name",
              ".varanda-figure-model",
              ".varanda-figure-details",
            ]
              .map((selector) => figure.querySelector(selector)?.getBoundingClientRect().width)
              .filter((width): width is number => typeof width === "number");
            return {
              ring,
              value,
              name,
              narrowestTextWidth: Math.min(...textWidths),
            };
          },
        );
        return {
          figuresWidth,
          serverOverflowX: section.scrollWidth - section.clientWidth,
          pageOverflowX:
            document.documentElement.scrollWidth - document.documentElement.clientWidth,
          rows,
        };
      });

    for (const [layoutLabel, layout] of [
      ["Grid", "grid"],
      ["List", "list"],
      ["Compact", "compact"],
    ] as const) {
      if (layout !== "grid") {
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.evaluate(() => {
          document.documentElement.style.fontSize = "";
        });
        await page.getByRole("button", { name: "Menu" }).click();
        await page.getByRole("link", { name: "Edit page" }).click();
        await server.getByRole("button", { name: "Edit Ring host" }).click();
        await panel.getByRole("radio", { name: layoutLabel }).check();
        await page.getByRole("button", { name: "Save" }).click();
        await expect(page.getByRole("searchbox")).toBeVisible();
      }
      await expect(server).toHaveAttribute("data-layout", layout);
      await expect(server.locator('.varanda-figure[data-shown-as="ring"]').first()).toBeVisible();

      // 200% text on narrow viewports (320px and 375px): ring stacks above full-width text.
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "32px";
      });
      for (const width of [320, 375]) {
        await page.setViewportSize({ width, height: 720 });
        const { figuresWidth, serverOverflowX, pageOverflowX, rows } = await measureRings();
        expect(
          serverOverflowX,
          `${layout} at ${width}px (200%) server overflow`,
        ).toBeLessThanOrEqual(0);
        expect(pageOverflowX, `${layout} at ${width}px (200%) page overflow`).toBeLessThanOrEqual(
          0,
        );
        expect(rows.length).toBeGreaterThanOrEqual(3);
        for (const row of rows) {
          expect(
            row.narrowestTextWidth,
            `${layout} at ${width}px (200%) text column width`,
          ).toBeGreaterThanOrEqual(figuresWidth - 1);
          expect(row.name.top, `${layout} at ${width}px (200%) stacked below ring`).toBeGreaterThan(
            row.ring.bottom,
          );
          expect(row.value.left).toBeGreaterThanOrEqual(row.ring.left - 1);
          expect(row.value.right).toBeLessThanOrEqual(row.ring.right + 1);
          expect(row.value.top).toBeGreaterThanOrEqual(row.ring.top - 1);
          expect(row.value.bottom).toBeLessThanOrEqual(row.ring.bottom + 1);
        }
      }

      // 200% text at 640px and 100% text at 320px stay side-by-side.
      for (const [label, viewportWidth, rootFontSize] of [
        ["640px (200%)", 640, "32px"],
        ["320px (100%)", 320, "16px"],
      ] as const) {
        await page.evaluate((size) => {
          document.documentElement.style.fontSize = size;
        }, rootFontSize);
        await page.setViewportSize({ width: viewportWidth, height: 720 });
        const { serverOverflowX, rows } = await measureRings();
        expect(serverOverflowX, `${layout} at ${label} server overflow`).toBeLessThanOrEqual(0);
        for (const row of rows) {
          expect(row.name.top, `${layout} at ${label} stays beside ring`).toBeLessThan(
            row.ring.bottom,
          );
          if (layout === "list") {
            expect(row.ring.left).toBeGreaterThanOrEqual(row.name.right - 1);
          } else {
            expect(row.name.left).toBeGreaterThanOrEqual(row.ring.right - 1);
          }
          expect(row.value.left).toBeGreaterThanOrEqual(row.ring.left - 1);
          expect(row.value.right).toBeLessThanOrEqual(row.ring.right + 1);
        }
      }
    }
  } finally {
    glances.stop();
  }
});

test("long disk paths wrap inside the Server editor panel without widening it", async ({
  page,
}) => {
  const longPath = "/mnt/secret-private-mount/averylongdirectorynamewithoutbreaks";
  const glances = await startGlances({
    disks: [
      { device: "/dev/sda2", path: "/rootfs", usedPercent: 41 },
      { device: "/dev/sdb1", path: `/rootfs${longPath}`, usedPercent: 93 },
    ],
  });
  try {
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Edit page" }).click();
    await page.getByRole("button", { name: "Add Block" }).click();
    const catalog = page.getByRole("dialog");
    await catalog.getByRole("button", { name: /Server \(Glances\)/ }).click();
    await catalog.getByLabel("Name").fill("Long disk host");
    await catalog.getByLabel("Glances address").fill(glances.address);
    await catalog.getByText("Glances authentication").click();
    await catalog.getByLabel("Password", { exact: true }).fill("secret");
    await catalog.getByRole("button", { name: "Test connection" }).click();
    await expect(catalog.getByRole("status")).toContainText("2 disks");
    await catalog.getByRole("button", { name: "Add Server" }).click();

    const panel = page.locator(".varanda-editor-panel");

    await panel.getByText("What to show").click();
    await panel.getByRole("button", { name: "Options for Disks" }).click();
    const longCheckbox = panel.getByRole("checkbox", { name: new RegExp(longPath) });
    const longDisplayName = panel.getByRole("textbox", {
      name: "Display name",
      description: longPath,
    });
    await expect(longCheckbox).toBeVisible();
    await expect(longDisplayName).toBeVisible();

    for (const width of [1440, 375, 320]) {
      await page.setViewportSize({ width, height: 800 });
      const metrics = await panel.evaluate((form, path) => {
        const body = [...form.children].find(
          (child) => getComputedStyle(child).overflowY === "auto",
        ) as HTMLElement | undefined;
        const checkboxes = [...form.querySelectorAll<HTMLLabelElement>(".varanda-checkbox")];
        const longLabel = checkboxes.find((label) => label.textContent?.includes(path));
        const fieldset = longLabel?.closest("fieldset");
        const input =
          longLabel?.parentElement?.querySelector<HTMLInputElement>("input.varanda-input");
        const inputLabel =
          longLabel?.parentElement?.querySelector<HTMLLabelElement>(".varanda-label");
        const panelRect = form.getBoundingClientRect();
        const bodyRect = body?.getBoundingClientRect() ?? panelRect;
        return {
          bodyScrollWidth: body?.scrollWidth ?? 0,
          bodyClientWidth: body?.clientWidth ?? 0,
          panelOverflowX: form.scrollWidth - form.clientWidth,
          pageOverflowX:
            document.documentElement.scrollWidth - document.documentElement.clientWidth,
          fieldsetRight: fieldset?.getBoundingClientRect().right ?? 0,
          labelRight: longLabel?.getBoundingClientRect().right ?? 0,
          labelHeight: longLabel?.getBoundingClientRect().height ?? 0,
          labelBottom: longLabel?.getBoundingClientRect().bottom ?? 0,
          inputRight: input?.getBoundingClientRect().right ?? 0,
          inputLabelTop: inputLabel?.getBoundingClientRect().top ?? 0,
          bodyRight: bodyRect.right,
        };
      }, longPath);

      expect(
        metrics.bodyScrollWidth,
        `at ${width}px panel body must not scroll sideways`,
      ).toBeLessThanOrEqual(metrics.bodyClientWidth);
      expect(metrics.panelOverflowX, `at ${width}px panel overflow`).toBeLessThanOrEqual(0);
      expect(metrics.pageOverflowX, `at ${width}px page overflow`).toBeLessThanOrEqual(0);
      expect(
        metrics.fieldsetRight,
        `at ${width}px Disks fieldset stays inside panel`,
      ).toBeLessThanOrEqual(metrics.bodyRight + 1);
      expect(
        metrics.labelRight,
        `at ${width}px long disk label stays inside panel`,
      ).toBeLessThanOrEqual(metrics.bodyRight + 1);
      expect(
        metrics.inputRight,
        `at ${width}px Display name field stays inside panel`,
      ).toBeLessThanOrEqual(metrics.bodyRight + 1);
      expect(
        metrics.labelHeight,
        `at ${width}px long disk label wraps onto multiple lines`,
      ).toBeGreaterThan(44);
      expect(
        metrics.inputLabelTop,
        `at ${width}px Display name label sits below wrapped disk label`,
      ).toBeGreaterThanOrEqual(metrics.labelBottom - 1);
    }
  } finally {
    glances.stop();
  }
});

test("figure row buttons stay inside the Server panel at 320px with 200% text", async ({
  page,
}) => {
  const glances = await startGlances();
  try {
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Edit page" }).click();
    await page.getByRole("button", { name: "Add Block" }).click();
    const catalog = page.getByRole("dialog");
    await catalog.getByRole("button", { name: /Server \(Glances\)/ }).click();
    await catalog.getByLabel("Name").fill("Zoom host");
    await catalog.getByLabel("Glances address").fill(glances.address);
    await catalog.getByRole("button", { name: "Add Server" }).click();

    const panel = page.locator(".varanda-editor-panel");
    await panel.getByText("What to show").click();

    const measure = () =>
      panel.evaluate((form) => {
        const body = [...form.children].find(
          (child) => getComputedStyle(child).overflowY === "auto",
        ) as HTMLElement | undefined;
        const bodyRect = body?.getBoundingClientRect() ?? form.getBoundingClientRect();
        const rows = [...form.querySelectorAll<HTMLElement>("[data-place]")].map((row) => {
          const checkbox = row.querySelector<HTMLLabelElement>(".varanda-checkbox");
          const checkboxRect = checkbox?.getBoundingClientRect();
          const buttons = [...row.querySelectorAll<HTMLButtonElement>("button")].map((button) => {
            const rect = button.getBoundingClientRect();
            return {
              label: button.getAttribute("aria-label") ?? "",
              left: rect.left,
              right: rect.right,
              top: rect.top,
              bottom: rect.bottom,
              width: rect.width,
              height: rect.height,
            };
          });
          return {
            name: checkbox?.textContent ?? "",
            checkboxLeft: checkboxRect?.left ?? 0,
            checkboxRight: checkboxRect?.right ?? 0,
            checkboxTop: checkboxRect?.top ?? 0,
            checkboxBottom: checkboxRect?.bottom ?? 0,
            checkboxWidth: checkboxRect?.width ?? 0,
            buttons,
          };
        });
        return {
          bodyScrollWidth: body?.scrollWidth ?? 0,
          bodyClientWidth: body?.clientWidth ?? 0,
          bodyLeft: bodyRect.left,
          bodyRight: bodyRect.right,
          panelOverflowX: form.scrollWidth - form.clientWidth,
          pageOverflowX:
            document.documentElement.scrollWidth - document.documentElement.clientWidth,
          rows,
        };
      });

    for (const [label, viewportWidth, rootFontSize, expectsSingleLine] of [
      ["320px (200%)", 320, "32px", false],
      ["375px (200%)", 375, "32px", false],
      ["1440px (200%)", 1440, "32px", true],
      ["320px (100%)", 320, "16px", true],
      ["1440px (100%)", 1440, "16px", true],
    ] as const) {
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, rootFontSize);
      await page.setViewportSize({ width: viewportWidth, height: 800 });

      const metrics = await measure();
      expect(
        metrics.bodyScrollWidth,
        `${label}: panel body must not scroll sideways`,
      ).toBeLessThanOrEqual(metrics.bodyClientWidth);
      expect(metrics.panelOverflowX, `${label}: panel overflow`).toBeLessThanOrEqual(0);
      expect(metrics.pageOverflowX, `${label}: page overflow`).toBeLessThanOrEqual(0);
      expect(metrics.rows).toHaveLength(6);

      for (const row of metrics.rows) {
        expect(
          row.checkboxWidth,
          `${label}: checkbox for ${row.name} stays wide enough to read`,
        ).toBeGreaterThan(60);
        expect(
          row.checkboxRight,
          `${label}: checkbox for ${row.name} stays inside panel`,
        ).toBeLessThanOrEqual(metrics.bodyRight + 1);
        for (const button of row.buttons) {
          expect(
            button.left,
            `${label}: ${button.label} stays inside panel left edge`,
          ).toBeGreaterThanOrEqual(metrics.bodyLeft - 1);
          expect(
            button.right,
            `${label}: ${button.label} stays inside panel right edge`,
          ).toBeLessThanOrEqual(metrics.bodyRight + 1);
        }
        if (expectsSingleLine) {
          const [grip, ...others] = row.buttons;
          expect(grip, `${label}: grip button exists for ${row.name}`).toBeDefined();
          if (grip) {
            for (const button of others) {
              expect(
                button.top,
                `${label}: ${button.label} stays on the same line as grip`,
              ).toBeLessThan(grip.bottom);
            }
          }
        }
      }
    }

    // At 320px and 200% text, the options button can still be reached and clicked without horizontal scroll.
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "32px";
    });
    await page.setViewportSize({ width: 320, height: 800 });
    const optionsButton = panel.getByRole("button", { name: "Options for Processor" });
    await optionsButton.click();
    await expect(optionsButton).toHaveAttribute("aria-expanded", "true");
    await expect(panel.getByRole("textbox", { name: "Label" })).toBeVisible();
  } finally {
    glances.stop();
  }
});

test("the figures of a Server line up, with a model or without one", async ({ page }) => {
  const glances = await startGlances();
  try {
    await page.goto("/");
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Log in" }).click();
    await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("link", { name: "Edit page" }).click();
    await page.getByRole("button", { name: "Add Block" }).click();
    const catalog = page.getByRole("dialog");
    await catalog.getByRole("button", { name: /Server \(Glances\)/ }).click();
    await catalog.getByLabel("Name").fill("Level host");
    await catalog.getByLabel("Glances address").fill(glances.address);
    await catalog.getByText("Glances authentication").click();
    await catalog.getByLabel("Password", { exact: true }).fill("secret");
    await catalog.getByRole("button", { name: "Test connection" }).click();
    await catalog.getByRole("button", { name: "Add Server" }).click();

    const panel = page.locator(".varanda-editor-panel");
    const server = page.getByRole("region", { name: "Level host" });
    await expect(server.locator(".varanda-figure-model").first()).toBeVisible();

    for (const layout of ["Grid", "Compact"]) {
      await panel.getByRole("radio", { name: layout }).check();
      for (const [style, shownAs, drawing] of [
        ["Bar", "meter", ".varanda-meter"],
        ["Ring", "ring", ".varanda-ring"],
        ["History", "history", ".varanda-history"],
        ["Number", "number", ".varanda-figure-value"],
      ] as const) {
        await panel.getByRole("radio", { name: style }).check();
        await expect(server).toHaveAttribute("data-shown-as", shownAs);
        const [processor, memory] = await server.evaluate((section, drawing) => {
          // From the top of each figure, as the panel may leave room for only one in a line.
          const tops = (kind: string) => {
            const figure = section.querySelector(`[data-kind="${kind}"]`) as Element;
            const top = (element: Element | null) =>
              element?.getBoundingClientRect().top ?? Number.NaN;
            return ["dt", drawing, ":is(.varanda-figure-model, .varanda-figure-details)"].map(
              (part) => Math.round(top(figure.querySelector(part)) - top(figure)),
            );
          };
          return [tops("processor"), tops("memory")];
        }, drawing);
        expect.soft(processor, `${layout}, ${style}`).toEqual(memory);
        expect(processor).not.toContain(Number.NaN);
      }
    }
  } finally {
    glances.stop();
  }
});
