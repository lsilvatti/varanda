import type { Forecast, WeatherCondition } from "@varanda/contract";
import { z } from "zod";
import type { WeatherSource } from "../weather/ports.ts";

const defaultAddresses = {
  cities: "https://geocoding-api.open-meteo.com/v1/search",
  forecast: "https://api.open-meteo.com/v1/forecast",
};
const dayCount = 5;

/** https://open-meteo.com, which needs no key and is free for non-commercial use. */
export function createOpenMeteo({
  addresses = defaultAddresses,
  timeoutInMilliseconds = 10_000,
} = {}): WeatherSource {
  async function get(address: string, values: Record<string, string>): Promise<unknown> {
    const response = await fetch(`${address}?${new URLSearchParams(values)}`, {
      headers: { "User-Agent": "Varanda" },
      signal: AbortSignal.timeout(timeoutInMilliseconds),
    });
    if (!response.ok) throw new Error(`Open-Meteo answered with ${response.status}`);
    return response.json();
  }

  return {
    async findCities(name, language) {
      const answer = await get(addresses.cities, { name, language, count: "8" });
      // Without a match there is no list at all.
      const { results } = citiesSchema.parse(answer);
      return results.map(({ admin1, country, ...city }) => ({ ...city, region: admin1, country }));
    },
    async readForecast({ latitude, longitude }) {
      const answer = await get(addresses.forecast, {
        latitude: String(latitude),
        longitude: String(longitude),
        current: "temperature_2m,apparent_temperature,weather_code,is_day",
        daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        timezone: "auto",
        forecast_days: String(dayCount),
      });
      return toForecast(answerSchema.parse(answer));
    },
  };
}

const optionalText = z
  .string()
  .nullish()
  .transform((text) => text ?? null);
const citiesSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        admin1: optionalText,
        country: optionalText,
        latitude: z.number(),
        longitude: z.number(),
      }),
    )
    .default([]),
});

const answerSchema = z.object({
  current: z.object({
    temperature_2m: z.number(),
    apparent_temperature: z.number(),
    weather_code: z.number(),
    is_day: z.number(),
  }),
  daily: z.object({
    time: z.array(z.iso.date()),
    weather_code: z.array(z.number().nullable()),
    temperature_2m_max: z.array(z.number().nullable()),
    temperature_2m_min: z.array(z.number().nullable()),
    precipitation_probability_max: z.array(z.number().nullable()),
  }),
});

function toForecast({ current, daily }: z.infer<typeof answerSchema>): Forecast {
  const days = daily.time.flatMap((date, index) => {
    const code = daily.weather_code[index];
    const highest = daily.temperature_2m_max[index];
    const lowest = daily.temperature_2m_min[index];
    // The last days are sometimes not calculated yet.
    if (code == null || highest == null || lowest == null) return [];
    const rainPercent = daily.precipitation_probability_max[index] ?? null;
    return [{ date, condition: conditionOf(code), highest, lowest, rainPercent }];
  });
  if (days.length === 0) throw new Error("Open-Meteo answered without a forecast");
  return {
    now: {
      condition: conditionOf(current.weather_code),
      isDay: current.is_day === 1,
      temperature: current.temperature_2m,
      apparentTemperature: current.apparent_temperature,
    },
    days,
  };
}

/** The codes are those of the World Meteorological Organization, as Open-Meteo lists them. */
function conditionOf(code: number): WeatherCondition {
  if (code <= 1) return "clear";
  if (code === 2) return "partly-cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "thunderstorm";
  return "cloudy";
}
