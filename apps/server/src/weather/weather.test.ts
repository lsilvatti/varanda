import type { Forecast } from "@varanda/contract";
import { beforeEach, expect, test } from "vitest";
import { createWeather } from "./weather.ts";

const santos = { latitude: -23.96, longitude: -46.33 };
const forecast = (temperature: number): Forecast => ({
  now: { condition: "clear", isDay: true, temperature, apparentTemperature: temperature },
  days: [],
});

let minutes: number;
let requests: number;
let isUp: boolean;
let weather: ReturnType<typeof createWeather>;

beforeEach(() => {
  minutes = 0;
  requests = 0;
  isUp = true;
  const answer = <Value>(value: Value) => {
    requests += 1;
    return isUp ? Promise.resolve(value) : Promise.reject(new Error("no internet"));
  };
  weather = createWeather({
    weatherSource: {
      findCities: () => answer([]),
      readForecast: () => answer(forecast(requests + 1)),
    },
    clock: () => new Date(Date.parse("2030-01-01T00:00:00Z") + minutes * 60_000),
  });
});

const forecastAt = (minute: number, place = santos) => {
  minutes = minute;
  return weather.getForecast(place);
};

test("everyone shares one forecast, for a while", async () => {
  expect(await Promise.all([forecastAt(0), forecastAt(0)])).toEqual([forecast(1), forecast(1)]);
  expect(await forecastAt(14)).toEqual(forecast(1));
  expect(await forecastAt(15)).toEqual(forecast(2));
  expect(await forecastAt(15, { latitude: 1, longitude: 1 })).toEqual(forecast(3));
});

test("without internet, the last forecast serves for two hours", async () => {
  await forecastAt(0);
  isUp = false;
  expect(await forecastAt(119)).toEqual(forecast(1));
  expect(await forecastAt(120)).toBeNull();
  // Asking on every visit would be of no use.
  await forecastAt(120.5);
  expect(requests).toBe(3);
  isUp = true;
  expect(await forecastAt(122)).toEqual(forecast(4));
});

test("tells an unknown city from a search that failed", async () => {
  expect(await weather.findCities("Nowhere", "en")).toEqual([]);
  isUp = false;
  await expect(weather.findCities("Santos", "en")).rejects.toThrow("weather-unreachable");
  expect(await weather.findCities("", "en")).toEqual([]);
});
