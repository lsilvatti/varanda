import { test as base, type Page } from "@playwright/test";
import { editingHeaders } from "./administrator.ts";

const drawing = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="${color}"/></svg>`;

/**
 * Answers in place of the collection of icons, which is on the internet. Each icon is written as
 * the colors of its images, and what is chosen is really stored.
 */
export async function serveIcons(page: Page, collection: Record<string, string[]>) {
  await page.route(/\/api\/icons(\/|\?|$)/, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === "GET" && url.pathname.startsWith("/api/icons/")) {
      const wanted = decodeURIComponent(url.pathname.slice("/api/icons/".length)).toLowerCase();
      const colors = collection[wanted];
      if (!colors?.[0]) return route.fulfill({ status: 404, json: { error: "not-found" } });
      return route.fulfill({
        status: 200,
        contentType: "image/svg+xml",
        body: drawing(colors[0]),
      });
    }
    if (request.method() === "GET") {
      const text = (url.searchParams.get("search") ?? "").toLowerCase();
      const names = Object.keys(collection).filter((name) => name.includes(text));
      return route.fulfill({ json: { exact: names.find((name) => name === text) ?? null, names } });
    }
    const imageIds: string[] = [];
    for (const color of collection[request.postDataJSON().name] ?? []) {
      const response = await page.request.post("/api/images", {
        headers: { "Content-Type": "image/svg+xml", ...(await editingHeaders(page)) },
        data: drawing(color),
      });
      imageIds.push((await response.json()).id);
    }
    await route.fulfill({ status: 201, json: { imageIds } });
  });
}

const santos = { name: "Santos", latitude: -23.96, longitude: -46.33 };

/** Answers in place of Open-Meteo. Without a forecast, it is as if there were no internet. */
export async function serveWeather(page: Page, temperature: number | null) {
  await page.route(/\/api\/cities\b/, (route) =>
    route.fulfill({
      json: {
        cities: [
          { ...santos, region: "São Paulo", country: "Brazil" },
          { ...santos, region: "Veracruz", country: "Mexico", latitude: 17.73 },
        ],
      },
    }),
  );
  await page.route(/\/api\/weather\b/, (route) => {
    const highest = (temperature ?? 0) + 4;
    const lowest = (temperature ?? 0) - 2;
    const conditions = ["rain", "partly-cloudy", "clear", "thunderstorm", "fog"];
    const forecast = temperature !== null && {
      now: { condition: "rain", isDay: true, temperature, apparentTemperature: temperature + 5 },
      days: conditions.map((condition, index) => ({
        date: `2030-01-0${index + 1}`,
        condition,
        highest,
        lowest,
        rainPercent: 80 - index * 20,
      })),
    };
    return route.fulfill({ json: { forecast: forecast || null } });
  });
}

/** Every test starts with an empty collection, so that none depends on the internet. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await serveIcons(page, {});
    await serveWeather(page, null);
    await use(page);
  },
});
