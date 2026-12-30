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
  await page.getByRole("button", { name: "Server", exact: true }).click();

  const panel = page.locator(".varanda-editor-panel");
  const server = page.getByRole("region", { name: "NAS" });
  await expect(panel.getByLabel("Name")).toBeFocused();
  await page.keyboard.type("NAS");
  await panel.getByLabel("Link (optional)").fill("https://nas.example.com");
  await expect(server.getByRole("link", { name: "NAS" })).toHaveCount(0);
  await panel.getByLabel("Glances address").fill(glances.address);
  await panel.getByRole("button", { name: "Test the connection" }).click();
  await expect(panel.getByRole("alert")).toHaveText("Glances refused the user or the password.");
  await panel.getByText("Glances authentication").click();
  await panel.getByLabel("Password", { exact: true }).fill("secret");
  await panel.getByRole("button", { name: "Test the connection" }).click();
  await expect(panel.getByRole("status")).toHaveText(
    "Connected: Processor, Memory, 1 GPU, 2 disks.",
  );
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
  await expect(server.locator("dt")).toHaveText(["RAM", "Processor", "System disk", "Films"]);
  await expect(server.locator(".varanda-figure-model")).toHaveText(["Intel Core i5-8500T"]);
  await expect(server.locator("[data-is-almost-full]")).toContainText("Films");
  // Disks change too slowly for a chart.
  await expect(server.locator(".varanda-history")).toHaveCount(1);
  await expect(server.locator(".varanda-ring")).toHaveCount(1);
  await expect(server.locator(".varanda-meter")).toHaveCount(2);
  await expect(server.getByTitle(/: 23%$/)).toBeVisible();
  // Readable without pointing at a column.
  await expect(server.getByText("5 min · min 23% · max 23%")).toBeVisible();
  await expect(server.getByText("16 GB of 32 GB")).toBeVisible();
  await expect(server.getByText("On for 12 days")).toBeVisible();

  // The password is still there, but the browser cannot see it.
  const saved = await (await page.request.get("/api/page")).text();
  expect(saved).toContain('"password":{"kind":"stored"}');
  expect(saved).not.toContain("secret");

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
    await page.getByRole("button", { name: "Server", exact: true }).click();

    const panel = page.locator(".varanda-editor-panel");
    const server = page.getByRole("region", { name: "Ring host" });
    await page.keyboard.type("Ring host");
    await panel.getByLabel("Glances address").fill(glances.address);
    await panel.getByText("Glances authentication").click();
    await panel.getByLabel("Password", { exact: true }).fill("secret");
    await panel.getByRole("button", { name: "Test the connection" }).click();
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
