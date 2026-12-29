import { test as base, type Page } from "@playwright/test";

const drawing = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="${color}"/></svg>`;

/**
 * Answers in place of the collection of icons, which is on the internet. Each icon is written as
 * the colors of its images, and what is chosen is really stored.
 */
export async function serveIcons(page: Page, collection: Record<string, string[]>) {
  await page.route(/\/api\/icons\b/, async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      const text = (new URL(request.url()).searchParams.get("search") ?? "").toLowerCase();
      const names = Object.keys(collection).filter((name) => name.includes(text));
      return route.fulfill({ json: { exact: names.find((name) => name === text) ?? null, names } });
    }
    const imageIds: string[] = [];
    for (const color of collection[request.postDataJSON().name] ?? []) {
      const response = await page.request.post("/api/images", {
        headers: { "Content-Type": "image/svg+xml" },
        data: drawing(color),
      });
      imageIds.push((await response.json()).id);
    }
    await route.fulfill({ status: 201, json: { imageIds } });
  });
}

/** Every test starts with an empty collection, so that none depends on the internet. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await serveIcons(page, {});
    await use(page);
  },
});
