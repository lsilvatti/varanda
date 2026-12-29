import type { City, Forecast, Language } from "@varanda/contract";
import type { Clock } from "../clock.ts";
import { RefusedError } from "../errors.ts";
import type { Place, WeatherSource } from "./ports.ts";

const minute = 60 * 1000;
/** The source has nothing newer before that. */
const freshFor = 15 * minute;
const retryAfter = minute;
/** An older one would pass for the weather of now. */
const usefulFor = 120 * minute;

type Dependencies = { weatherSource: WeatherSource; clock: Clock };

type Reading = {
  forecast: Forecast | null;
  readAt: number;
  askAgainAt: number;
  pending?: Promise<void> | undefined;
};

export type Weather = ReturnType<typeof createWeather>;

/** Asks for a forecast only when someone wants to see it, once for everybody, and keeps it in memory. */
export function createWeather({ weatherSource, clock }: Dependencies) {
  const readings = new Map<string, Reading>();
  const now = () => clock().getTime();
  const isUseful = ({ readAt }: Reading) => now() - readAt < usefulFor;

  function readingOf({ latitude, longitude }: Place) {
    const key = `${latitude},${longitude}`;
    const reading = readings.get(key) ?? { forecast: null, readAt: now(), askAgainAt: 0 };
    // Cities that were only tried out are forgotten.
    for (const [other, reading] of readings) if (!isUseful(reading)) readings.delete(other);
    readings.set(key, reading);
    return reading;
  }

  async function ask(reading: Reading, place: Place) {
    try {
      reading.forecast = await weatherSource.readForecast(place);
      reading.readAt = now();
      reading.askAgainAt = now() + freshFor;
    } catch {
      reading.askAgainAt = now() + retryAfter;
    }
  }

  return {
    async findCities(name: string, language: Language): Promise<City[]> {
      if (!name) return [];
      try {
        return await weatherSource.findCities(name, language);
      } catch {
        throw new RefusedError("weather-unreachable");
      }
    },

    /** Null when there is none recent enough to be true. */
    async getForecast(place: Place): Promise<Forecast | null> {
      const reading = readingOf(place);
      if (now() >= reading.askAgainAt) {
        reading.pending ??= ask(reading, place).finally(() => {
          reading.pending = undefined;
        });
      }
      await reading.pending;
      return isUseful(reading) ? reading.forecast : null;
    },
  };
}
