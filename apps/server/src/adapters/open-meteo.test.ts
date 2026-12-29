import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { WeatherSource } from "../weather/ports.ts";
import { createOpenMeteo } from "./open-meteo.ts";

let answer: { status: number; body: unknown };
let asked: URL;
let server: Server;
let source: WeatherSource;

beforeEach(async () => {
  server = createServer((request, response) => {
    asked = new URL(request.url ?? "", "http://localhost");
    response.writeHead(answer.status).end(JSON.stringify(answer.body));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  source = createOpenMeteo({ addresses: { cities: address, forecast: address } });
});

afterEach(() => new Promise((resolve) => server.close(resolve)));

test("finds cities with what tells them apart", async () => {
  const santos = { name: "Santos", latitude: -23.96, longitude: -46.33 };
  answer = {
    status: 200,
    body: { results: [{ ...santos, id: 1, admin1: "São Paulo", country: "Brasil" }, santos] },
  };
  expect(await source.findCities("Santos", "pt")).toEqual([
    { ...santos, region: "São Paulo", country: "Brasil" },
    { ...santos, region: null, country: null },
  ]);
  expect(asked.searchParams.get("language")).toBe("pt");

  answer = { status: 200, body: { generationtime_ms: 1 } };
  expect(await source.findCities("Nowhere", "en")).toEqual([]);
});

test("reads the weather of now and of the next days", async () => {
  answer = {
    status: 200,
    body: {
      current: { temperature_2m: 26.8, apparent_temperature: 33.2, weather_code: 51, is_day: 0 },
      daily: {
        time: ["2030-01-01", "2030-01-02", "2030-01-03"],
        weather_code: [95, 2, null],
        temperature_2m_max: [30.8, 31.8, null],
        temperature_2m_min: [25.4, 26.3, null],
        precipitation_probability_max: [80, null, null],
      },
    },
  };
  expect(await source.readForecast({ latitude: -23.96, longitude: -46.33 })).toEqual({
    now: { condition: "drizzle", isDay: false, temperature: 26.8, apparentTemperature: 33.2 },
    days: [
      {
        date: "2030-01-01",
        condition: "thunderstorm",
        highest: 30.8,
        lowest: 25.4,
        rainPercent: 80,
      },
      {
        date: "2030-01-02",
        condition: "partly-cloudy",
        highest: 31.8,
        lowest: 26.3,
        rainPercent: null,
      },
    ],
  });
  expect(asked.searchParams.get("latitude")).toBe("-23.96");
});

test("rejects an answer that is not a forecast", async () => {
  answer = { status: 200, body: { error: true } };
  await expect(source.readForecast({ latitude: 0, longitude: 0 })).rejects.toThrow();
  answer = { status: 429, body: {} };
  await expect(source.findCities("Santos", "pt")).rejects.toThrow("429");
});
